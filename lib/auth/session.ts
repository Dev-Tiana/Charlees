import crypto from 'crypto';
import { cookies, headers } from 'next/headers';
import { NextRequest } from 'next/server';
import { RoleSlug } from '@/lib/types';
import {
  getStaffAuthMetadataByEmail,
  getStaffUserByEmail,
  getStaffUserByUid,
  hasActiveOwnerAccount,
} from '@/lib/db/store';
import {
  ALL_PERMISSION_CODES,
  PermissionCode,
  roleHasPermission,
  sanitizePermissionsForRole,
} from '@/lib/auth/permissions';
import {
  PREVIEW_TEMP_OWNER_PASSWORD,
  getCredentialFingerprint,
  getStaffAuthMode,
  getTempOwnerEnvConfig,
} from '@/lib/auth/mode';
import {
  fetchStaffProfileFromFirestoreServer,
  verifyFirebaseIdToken,
} from '@/lib/firebase/server-auth';

export const SESSION_COOKIE_NAME = 'charlees_staff_session';
export const SESSION_TTL_MS = 1000 * 60 * 60 * 8; // 8 hours
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 8;

function getSessionSecret(): string {
  const configured = process.env.AUTH_SESSION_SECRET?.trim();
  if (configured) {
    return configured;
  }
  // TEMPORARY PREVIEW-ONLY FALLBACK: Deterministic signing secret so the
  // temporary Owner preview session works across serverless workers without
  // requiring AUTH_SESSION_SECRET in Vercel. Replace before live launch.
  return crypto
    .createHash('sha256')
    .update(`charlees-preview-only-session:${PREVIEW_TEMP_OWNER_PASSWORD}`, 'utf-8')
    .digest('hex');
}

export interface SessionPayload {
  userId: string;
  staffId: string;
  email: string;
  fullName: string;
  role: RoleSlug;
  permissions?: PermissionCode[];
  credHash?: string;
  exp: number;
}

export function signSessionToken(payload: Omit<SessionPayload, 'exp'>): string {
  const full: SessionPayload = {
    ...payload,
    permissions: sanitizePermissionsForRole(payload.role, payload.permissions),
    exp: Date.now() + SESSION_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(full), 'utf-8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export interface ClientSafeSession {
  userId: string;
  staffId: string;
  email: string;
  fullName: string;
  role: RoleSlug;
  permissions?: PermissionCode[];
}

export function sanitizeSessionForClient(
  session: SessionPayload | null
): ClientSafeSession | null {
  if (!session) return null;
  return {
    userId: session.userId,
    staffId: session.staffId,
    email: session.email,
    fullName: session.fullName,
    role: session.role,
    permissions: sanitizePermissionsForRole(session.role, session.permissions),
  };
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
    const authMode = getStaffAuthMode();
    const normalizedEmail = payload.email?.trim().toLowerCase() || '';

    if (authMode === 'temporary_password' && payload.role === 'owner') {
      const tempOwner = getTempOwnerEnvConfig();
      if (tempOwner && tempOwner.email === normalizedEmail) {
        const expectedCredHash = getCredentialFingerprint(tempOwner.password);
        if (!payload.credHash || payload.credHash !== expectedCredHash) {
          return null;
        }
        if (tempOwner.isPreviewFallback) {
          return {
            userId: payload.userId || 'preview-owner',
            staffId: payload.staffId || 'preview-owner',
            email: tempOwner.email,
            fullName: tempOwner.fullName,
            role: 'owner',
            permissions: [...ALL_PERMISSION_CODES],
            exp: payload.exp,
          };
        }
        const liveOwner =
          (await getStaffUserByUid(payload.userId)) ||
          (await getStaffUserByEmail(normalizedEmail));
        if (liveOwner && liveOwner.employment_status !== 'active') {
          return null;
        }
        return {
          userId: liveOwner?.user_id || payload.userId,
          staffId: liveOwner?.id || payload.staffId,
          email: tempOwner.email,
          fullName: liveOwner?.full_name || tempOwner.fullName,
          role: 'owner',
          permissions: [...ALL_PERMISSION_CODES],
          exp: payload.exp,
        };
      }
    }

    if (authMode === 'temporary_password') {
      const authRecord = await getStaffAuthMetadataByEmail(normalizedEmail);
      if (!authRecord || authRecord.staff.employment_status !== 'active' || !authRecord.isUserActive) {
        return null;
      }
      const currentHashFingerprint = getCredentialFingerprint(authRecord.passwordHash);
      if (!currentHashFingerprint || !payload.credHash || currentHashFingerprint !== payload.credHash) {
        return null;
      }
      return {
        userId: authRecord.staff.user_id,
        staffId: authRecord.staff.id,
        email: authRecord.staff.email,
        fullName: authRecord.staff.full_name,
        role: authRecord.staff.role_slug,
        permissions: sanitizePermissionsForRole(
          authRecord.staff.role_slug,
          authRecord.staff.permissions
        ),
        exp: payload.exp,
      };
    }

    const liveStaff =
      (await getStaffUserByUid(payload.userId)) ||
      (await getStaffUserByEmail(normalizedEmail));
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
  if (getStaffAuthMode() !== 'firebase') {
    return null;
  }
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

export function assertSameOriginRequest(req: NextRequest): void {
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
  assertSameOriginRequest(req);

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

export function isHttpsRequest(req?: NextRequest): boolean {
  if (!req) return true;
  const forwardedProto = req.headers.get('x-forwarded-proto')?.split(',')[0]?.trim().toLowerCase();
  if (forwardedProto) {
    return forwardedProto === 'https';
  }
  return req.nextUrl.protocol === 'https:';
}

export function buildSessionCookieHeader(
  token: string,
  maxAgeSeconds = SESSION_MAX_AGE_SECONDS,
  isHttps = true
): string {
  if (!isHttps) {
    return `${SESSION_COOKIE_NAME}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSeconds}`;
  }
  return `${SESSION_COOKIE_NAME}=${token}; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=${maxAgeSeconds}`;
}

export function clearSessionCookieHeader(isHttps = true): string {
  if (!isHttps) {
    return `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
  }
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

