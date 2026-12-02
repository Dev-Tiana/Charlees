import crypto from 'crypto';
import { cookies, headers } from 'next/headers';
import { NextRequest } from 'next/server';
import { RoleSlug } from '@/lib/types';
import {
  getStaffUserByEmail,
  getStaffUserByUid,
  hasActiveOwnerAccount,
} from '@/lib/db/store';
import {
  PermissionCode,
  roleHasPermission,
  sanitizePermissionsForRole,
} from '@/lib/auth/permissions';
import {
  fetchStaffProfileFromFirestoreServer,
  verifyFirebaseIdToken,
} from '@/lib/firebase/server-auth';

export const SESSION_COOKIE_NAME = 'charlees_staff_session';

// Process-wide fallback signing key if AUTH_SESSION_SECRET is not provided in env
const globalForAuth = globalThis as typeof globalThis & {
  __charleesSessionSecret?: string;
};

function getSessionSecret(): string {
  const configured = process.env.AUTH_SESSION_SECRET?.trim();
  if (configured) {
    return configured;
  }
  if (!globalForAuth.__charleesSessionSecret) {
    globalForAuth.__charleesSessionSecret = crypto.randomBytes(32).toString('hex');
  }
  return globalForAuth.__charleesSessionSecret;
}

export interface SessionPayload {
  userId: string;
  staffId: string;
  email: string;
  fullName: string;
  role: RoleSlug;
  permissions?: PermissionCode[];
  exp: number;
}

export function signSessionToken(payload: Omit<SessionPayload, 'exp'>): string {
  const full: SessionPayload = {
    ...payload,
    permissions: sanitizePermissionsForRole(payload.role, payload.permissions),
    exp: Date.now() + 1000 * 60 * 60 * 12, // 12 hours
  };
  const encoded = Buffer.from(JSON.stringify(full), 'utf-8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string): SessionPayload | null {
  try {
    const [encoded, sig] = token.split('.');
    if (!encoded || !sig) return null;
    const expectedSig = crypto
      .createHmac('sha256', getSessionSecret())
      .update(encoded)
      .digest('base64url');
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }
    const payload = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf-8')
    ) as SessionPayload;
    if (!payload.exp || payload.exp < Date.now()) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

async function resolveLiveStaffSession(payload: SessionPayload): Promise<SessionPayload | null> {
  try {
    const liveStaff =
      (await getStaffUserByUid(payload.userId)) ||
      (await getStaffUserByEmail(payload.email));
    if (!liveStaff || liveStaff.employment_status !== 'active') {
      return null;
    }
    return {
      userId: liveStaff.user_id,
      staffId: liveStaff.id,
      email: liveStaff.email,
      fullName: liveStaff.full_name,
      role: liveStaff.role_slug,
      permissions: sanitizePermissionsForRole(liveStaff.role_slug, liveStaff.permissions),
      exp: payload.exp,
    };
  } catch {
    return null;
  }
}

async function resolveFirebaseBearerSession(idToken: string): Promise<SessionPayload | null> {
  try {
    const identity = await verifyFirebaseIdToken(idToken);
    if (identity.providers.includes('google.com') && !identity.emailVerified) {
      return null;
    }

    const fbProfile = await fetchStaffProfileFromFirestoreServer(identity.uid, idToken);
    if (!fbProfile || fbProfile.employment_status !== 'active') {
      return null;
    }
    if (fbProfile.email && fbProfile.email !== identity.email) {
      return null;
    }

    const storeMatch =
      (await getStaffUserByUid(identity.uid)) ||
      (await getStaffUserByEmail(identity.email));
    if (storeMatch && storeMatch.employment_status !== 'active') {
      return null;
    }

    return {
      userId: identity.uid,
      staffId: storeMatch?.id || fbProfile.id || identity.uid,
      email: identity.email,
      fullName: fbProfile.full_name || storeMatch?.full_name || identity.displayName || 'Hotel Staff',
      role: fbProfile.role_slug,
      permissions: sanitizePermissionsForRole(fbProfile.role_slug, fbProfile.permissions),
      exp: Date.now() + 1000 * 60 * 60,
    };
  } catch {
    return null;
  }
}

export async function getCurrentStaffSession(
  req?: NextRequest
): Promise<SessionPayload | null> {
  if (req) {
    const authHeader = req.headers.get('authorization');
    if (authHeader?.startsWith('Bearer ')) {
      const token = authHeader.slice(7).trim();
      const verified = verifySessionToken(token);
      if (verified) return resolveLiveStaffSession(verified);
      return resolveFirebaseBearerSession(token);
    }
    const cookieToken = req.cookies.get(SESSION_COOKIE_NAME)?.value;
    if (cookieToken) {
      const verified = verifySessionToken(cookieToken);
      if (!verified) return null;
      return resolveLiveStaffSession(verified);
    }
    return null;
  }

  const hdrs = await headers();
  const authHeader = hdrs.get('authorization');
  if (authHeader?.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    const verified = verifySessionToken(token);
    if (verified) return resolveLiveStaffSession(verified);
    return resolveFirebaseBearerSession(token);
  }

  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  const verified = verifySessionToken(token);
  if (!verified) return null;
  return resolveLiveStaffSession(verified);
}

export async function requireStaffPermission(
  req: NextRequest,
  permission: PermissionCode
): Promise<SessionPayload> {
  // Verify same-origin for cookie-authenticated mutations
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    const origin = req.headers.get('origin');
    const host = req.headers.get('x-forwarded-host') || req.headers.get('host');
    if (origin && host) {
      try {
        const originHost = new URL(origin).host;
        if (originHost !== host) {
          throw new Error('Invalid request origin.');
        }
      } catch {
        throw new Error('Invalid request origin.');
      }
    }
  }

  const session = await getCurrentStaffSession(req);
  if (!session) {
    throw new Error('UNAUTHORIZED');
  }
  if (!roleHasPermission(session.role, permission, session.permissions)) {
    throw new Error('FORBIDDEN');
  }
  return session;
}

export async function hasOwnerAccount(): Promise<boolean> {
  return hasActiveOwnerAccount();
}

export function buildSessionCookieHeader(token: string, maxAgeSeconds = 43200): string {
  return `${SESSION_COOKIE_NAME}=${token}; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=${maxAgeSeconds}`;
}

export function clearSessionCookieHeader(): string {
  return `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=0`;
}

export function scopeAdminSnapshotForSession<
  T extends {
    guests: unknown[];
    reservations: unknown[];
    payments: unknown[];
    cancellations: unknown[];
    refunds: unknown[];
    housekeeping: unknown[];
    maintenance: unknown[];
    media: unknown[];
    auditLogs: unknown[];
    chatConversations: unknown[];
    chatMessages: unknown[];
    staff: unknown[];
  },
>(session: SessionPayload, snapshot: T): T {
  const hasAny = (perms: PermissionCode[]) =>
    perms.some((perm) => roleHasPermission(session.role, perm, session.permissions));

  const canReservationsOrGuests = hasAny([
    'reservations:view',
    'reservations:manage',
    'availability:view',
    'payments:view',
    'payments:verify',
    'cancellations:view',
    'cancellations:review',
    'refunds:view',
    'reports:view',
  ]);
  const canPayments = hasAny(['payments:view', 'payments:verify', 'reports:view']);
  const canCancellations = hasAny([
    'cancellations:view',
    'cancellations:review',
    'reports:view',
  ]);
  const canRefunds = hasAny([
    'refunds:view',
    'refunds:approve',
    'refunds:process',
    'reports:view',
  ]);
  const canHousekeeping = hasAny(['housekeeping:view', 'housekeeping:manage']);
  const canMaintenance = hasAny(['maintenance:view', 'maintenance:manage']);
  const canMedia = hasAny(['media:manage']);
  const canAudit = hasAny(['audit:view']);
  const canChat = hasAny(['chat:view', 'chat:reply']);
  const canManageStaff =
    session.role === 'owner' &&
    roleHasPermission(session.role, 'staff:manage', session.permissions);

  return {
    ...snapshot,
    guests: canReservationsOrGuests ? snapshot.guests : [],
    reservations: canReservationsOrGuests ? snapshot.reservations : [],
    payments: canPayments ? snapshot.payments : [],
    cancellations: canCancellations ? snapshot.cancellations : [],
    refunds: canRefunds ? snapshot.refunds : [],
    housekeeping: canHousekeeping ? snapshot.housekeeping : [],
    maintenance: canMaintenance ? snapshot.maintenance : [],
    media: canMedia ? snapshot.media : [],
    auditLogs: canAudit ? snapshot.auditLogs : [],
    chatConversations: canChat ? snapshot.chatConversations : [],
    chatMessages: canChat ? snapshot.chatMessages : [],
    staff: canManageStaff ? snapshot.staff : [],
  };
}

