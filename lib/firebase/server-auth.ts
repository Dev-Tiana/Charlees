import firebaseConfig from '@/firebase-applet-config.json';
import { getRoleLabel, sanitizePermissionsForRole } from '@/lib/auth/permissions';
import type { RoleSlug, StaffUser } from '@/lib/types';

export interface VerifiedFirebaseIdentity {
  uid: string;
  email: string;
  emailVerified: boolean;
  displayName: string | null;
  providers: string[];
}

const FIRESTORE_BASE_URL = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
  firebaseConfig.projectId
)}/databases/${encodeURIComponent(firebaseConfig.firestoreDatabaseId)}/documents`;

interface FirestoreFieldValue {
  stringValue?: string;
  booleanValue?: boolean;
  nullValue?: null;
  integerValue?: string;
  doubleValue?: number;
  arrayValue?: { values?: FirestoreFieldValue[] };
  mapValue?: { fields?: Record<string, FirestoreFieldValue> };
}

function decodeFirestoreValue(val?: FirestoreFieldValue): unknown {
  if (!val) return undefined;
  if ('stringValue' in val) return val.stringValue ?? '';
  if ('booleanValue' in val) return Boolean(val.booleanValue);
  if ('nullValue' in val) return null;
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('arrayValue' in val) {
    return (val.arrayValue?.values || []).map((v) => decodeFirestoreValue(v));
  }
  if ('mapValue' in val) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val.mapValue?.fields || {})) {
      out[k] = decodeFirestoreValue(v);
    }
    return out;
  }
  return undefined;
}

function decodeFirestoreFields(
  fields?: Record<string, FirestoreFieldValue>
): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  if (!fields) return result;
  for (const [k, v] of Object.entries(fields)) {
    result[k] = decodeFirestoreValue(v);
  }
  return result;
}

export async function verifyFirebaseIdToken(idToken: string): Promise<VerifiedFirebaseIdentity> {
  if (!idToken || idToken.length < 20) {
    throw new Error('INVALID_TOKEN');
  }

  const res = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(
      firebaseConfig.apiKey
    )}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
      cache: 'no-store',
    }
  );

  if (!res.ok) {
    throw new Error('INVALID_OR_EXPIRED_TOKEN');
  }

  const json = (await res.json()) as {
    users?: Array<{
      localId?: string;
      email?: string;
      emailVerified?: boolean;
      displayName?: string;
      disabled?: boolean;
      providerUserInfo?: Array<{ providerId?: string }>;
    }>;
  };

  const fbUser = json.users?.[0];
  if (!fbUser?.localId || !fbUser.email) {
    throw new Error('INVALID_OR_EXPIRED_TOKEN');
  }
  if (fbUser.disabled) {
    throw new Error('ACCOUNT_DISABLED');
  }

  return {
    uid: fbUser.localId,
    email: fbUser.email.toLowerCase().trim(),
    emailVerified: Boolean(fbUser.emailVerified),
    displayName: fbUser.displayName ?? null,
    providers: (fbUser.providerUserInfo || [])
      .map((p) => p.providerId)
      .filter((p): p is string => Boolean(p)),
  };
}

export async function fetchBootstrapMetaFromFirestore(): Promise<{
  ownerInitialized: boolean;
  ownerUid: string | null;
}> {
  const res = await fetch(`${FIRESTORE_BASE_URL}/system_meta/auth_bootstrap`, {
    method: 'GET',
    cache: 'no-store',
  });

  if (res.status === 404) {
    return { ownerInitialized: false, ownerUid: null };
  }
  if (!res.ok) {
    throw new Error(`Unable to verify Firestore bootstrap state (${res.status}).`);
  }

  const docJson = (await res.json()) as { fields?: Record<string, FirestoreFieldValue> };
  const decoded = decodeFirestoreFields(docJson.fields);
  return {
    ownerInitialized: decoded.owner_initialized === true,
    ownerUid: typeof decoded.owner_uid === 'string' ? decoded.owner_uid : null,
  };
}

const VALID_ROLES = new Set<RoleSlug>([
  'owner',
  'administrator',
  'manager',
  'receptionist',
  'accountant',
  'housekeeping',
]);

export async function fetchStaffProfileFromFirestoreServer(
  uid: string,
  idToken: string
): Promise<StaffUser | null> {
  const safeUid = uid.replace(/[^a-zA-Z0-9_\-]/g, '');
  if (!safeUid) return null;

  const res = await fetch(
    `${FIRESTORE_BASE_URL}/staff_users/${encodeURIComponent(safeUid)}`,
    {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${idToken}`,
      },
      cache: 'no-store',
    }
  );

  if (res.status === 404) {
    return null;
  }
  if (res.status === 401 || res.status === 403) {
    throw new Error('FIRESTORE_ACCESS_DENIED');
  }
  if (!res.ok) {
    throw new Error(`Firestore staff lookup failed (${res.status}).`);
  }

  const docJson = (await res.json()) as { fields?: Record<string, FirestoreFieldValue> };
  const data = decodeFirestoreFields(docJson.fields);

  const roleSlug = VALID_ROLES.has(data.role_slug as RoleSlug)
    ? (data.role_slug as RoleSlug)
    : 'receptionist';
  const employmentStatus =
    data.employment_status === 'active' ||
    data.employment_status === 'suspended' ||
    data.employment_status === 'inactive'
      ? data.employment_status
      : 'inactive';

  const rawPerms = Array.isArray(data.permissions)
    ? (data.permissions as unknown[]).filter((p): p is string => typeof p === 'string')
    : null;

  return {
    id: typeof data.id === 'string' && data.id ? data.id : safeUid,
    user_id: typeof data.user_id === 'string' && data.user_id ? data.user_id : safeUid,
    email: typeof data.email === 'string' ? data.email.toLowerCase().trim() : '',
    full_name: typeof data.full_name === 'string' ? data.full_name : '',
    phone: typeof data.phone === 'string' && data.phone ? data.phone : null,
    role_slug: roleSlug,
    role_name: typeof data.role_name === 'string' && data.role_name ? data.role_name : getRoleLabel(roleSlug),
    department: typeof data.department === 'string' && data.department ? data.department : 'Operations',
    employment_status: employmentStatus,
    permissions: sanitizePermissionsForRole(roleSlug, rawPerms),
    created_at: typeof data.created_at === 'string' ? data.created_at : new Date().toISOString(),
    updated_at: typeof data.updated_at === 'string' ? data.updated_at : null,
  };
}
