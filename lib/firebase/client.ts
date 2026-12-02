import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import firebaseConfig from '../../firebase-applet-config.json';
import { getPermissionsForRole, getRoleLabel, sanitizePermissionsForRole } from '@/lib/auth/permissions';
import type { PermissionCode, RoleSlug, StaffUser } from '@/lib/types';
import { handleFirestoreError, OperationType, sanitizeId, truncateString } from '@/lib/firebase/errors';

export const FIREBASE_CONSOLE_STORAGE_URL = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/storage`;
export const FIREBASE_CONSOLE_FIRESTORE_URL = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/firestore/databases/${firebaseConfig.firestoreDatabaseId}/data`;

export const isFirebaseConfigured = Boolean(
  firebaseConfig?.projectId &&
    firebaseConfig.projectId !== 'remixed-project-id' &&
    firebaseConfig?.apiKey &&
    firebaseConfig?.firestoreDatabaseId
);

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];

export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const storage = getStorage(app);

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export async function signInWithGooglePopup() {
  return signInWithPopup(auth, googleProvider);
}

export async function signInWithEmailPassword(email: string, password: string) {
  return signInWithEmailAndPassword(auth, email.trim(), password);
}

export async function registerOwnerWithEmailPassword(
  email: string,
  password: string,
  fullName: string
) {
  const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
  if (fullName.trim()) {
    await updateProfile(cred.user, { displayName: fullName.trim() }).catch(() => undefined);
  }
  return cred;
}

export async function sendStaffPasswordReset(email: string) {
  return sendPasswordResetEmail(auth, email.trim());
}

export async function signOutFirebase() {
  return signOut(auth);
}

/**
 * Provision a new staff Firebase Auth account on an isolated secondary Firebase app
 * instance so the currently signed-in Owner session in the primary app is preserved.
 */
export async function createStaffFirebaseAuthAccount(params: {
  email: string;
  password: string;
  fullName: string;
}): Promise<{ uid: string; email: string }> {
  const secondaryAppName = 'charlees-staff-provisioner';
  const secondaryApp = getApps().some((a) => a.name === secondaryAppName)
    ? getApp(secondaryAppName)
    : initializeApp(firebaseConfig, secondaryAppName);
  const secondaryAuth = getAuth(secondaryApp);

  try {
    const cred = await createUserWithEmailAndPassword(
      secondaryAuth,
      params.email.trim(),
      params.password
    );
    if (params.fullName.trim()) {
      await updateProfile(cred.user, { displayName: params.fullName.trim() }).catch(
        () => undefined
      );
    }
    const uid = cred.user.uid;
    const email = (cred.user.email || params.email).trim().toLowerCase();
    return { uid, email };
  } finally {
    await signOut(secondaryAuth).catch(() => undefined);
  }
}

export function buildFirestoreStaffPayload(params: {
  uid: string;
  email: string;
  fullName: string;
  phone?: string | null;
  roleSlug: RoleSlug;
  department: string;
  employmentStatus: StaffUser['employment_status'];
  permissions?: PermissionCode[] | null;
  createdAt?: string;
  updatedAt?: string;
}): Record<string, unknown> {
  const nowIso = new Date().toISOString();
  const safeUid = sanitizeId(params.uid);
  const resolvedPermissions = sanitizePermissionsForRole(params.roleSlug, params.permissions);
  return {
    id: safeUid,
    user_id: safeUid,
    uid: safeUid,
    email: truncateString(params.email.trim().toLowerCase(), 254),
    full_name: truncateString(params.fullName.trim(), 150),
    phone: params.phone ? truncateString(params.phone.trim(), 50) : null,
    role_slug: params.roleSlug,
    role_name: getRoleLabel(params.roleSlug),
    department: truncateString(params.department.trim() || 'Operations', 100),
    employment_status: params.employmentStatus,
    permissions: resolvedPermissions,
    created_at: params.createdAt || nowIso,
    updated_at: params.updatedAt || nowIso,
  };
}

export async function writeOwnerBootstrapToFirestore(params: {
  uid: string;
  email: string;
  fullName: string;
}): Promise<void> {
  const nowIso = new Date().toISOString();
  const safeUid = sanitizeId(params.uid);
  const batch = writeBatch(db);

  batch.set(doc(db, 'system_meta', 'auth_bootstrap'), {
    owner_initialized: true,
    owner_uid: safeUid,
    initialized_at: nowIso,
  });

  batch.set(
    doc(db, 'staff_users', safeUid),
    buildFirestoreStaffPayload({
      uid: safeUid,
      email: params.email,
      fullName: params.fullName,
      roleSlug: 'owner',
      department: 'Executive Management',
      employmentStatus: 'active',
      permissions: getPermissionsForRole('owner'),
      createdAt: nowIso,
      updatedAt: nowIso,
    })
  );

  batch.set(doc(db, 'admins', safeUid), {
    uid: safeUid,
    email: truncateString(params.email.trim().toLowerCase(), 254),
    role_slug: 'owner',
    created_at: nowIso,
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `staff_users/${safeUid}`);
  }
}

export async function createStaffProfileInFirestore(params: {
  uid: string;
  email: string;
  fullName: string;
  phone?: string | null;
  roleSlug: Exclude<RoleSlug, 'owner'>;
  department: string;
  permissions?: PermissionCode[] | null;
}): Promise<void> {
  const nowIso = new Date().toISOString();
  const safeUid = sanitizeId(params.uid);
  const batch = writeBatch(db);

  batch.set(
    doc(db, 'staff_users', safeUid),
    buildFirestoreStaffPayload({
      uid: safeUid,
      email: params.email,
      fullName: params.fullName,
      phone: params.phone,
      roleSlug: params.roleSlug,
      department: params.department,
      employmentStatus: 'active',
      permissions: params.permissions,
      createdAt: nowIso,
      updatedAt: nowIso,
    })
  );

  if (params.roleSlug === 'administrator') {
    batch.set(doc(db, 'admins', safeUid), {
      uid: safeUid,
      email: truncateString(params.email.trim().toLowerCase(), 254),
      role_slug: 'administrator',
      created_at: nowIso,
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `staff_users/${safeUid}`);
  }
}

export async function updateStaffProfileInFirestore(params: {
  uid: string;
  email: string;
  fullName: string;
  phone?: string | null;
  roleSlug: RoleSlug;
  department: string;
  employmentStatus: StaffUser['employment_status'];
  permissions?: PermissionCode[] | null;
}): Promise<void> {
  const safeUid = sanitizeId(params.uid);
  const nowIso = new Date().toISOString();
  const resolvedPermissions = sanitizePermissionsForRole(params.roleSlug, params.permissions);
  const staffRef = doc(db, 'staff_users', safeUid);

  try {
    await updateDoc(staffRef, {
      email: truncateString(params.email.trim().toLowerCase(), 254),
      full_name: truncateString(params.fullName.trim(), 150),
      phone: params.phone ? truncateString(params.phone.trim(), 50) : null,
      role_slug: params.roleSlug,
      role_name: getRoleLabel(params.roleSlug),
      department: truncateString(params.department.trim() || 'Operations', 100),
      employment_status: params.employmentStatus,
      permissions: resolvedPermissions,
      updated_at: nowIso,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `staff_users/${safeUid}`);
  }

  if (params.roleSlug !== 'owner') {
    const adminRef = doc(db, 'admins', safeUid);
    if (params.roleSlug === 'administrator' && params.employmentStatus === 'active') {
      await setDoc(adminRef, {
        uid: safeUid,
        email: truncateString(params.email.trim().toLowerCase(), 254),
        role_slug: 'administrator',
        created_at: nowIso,
      }).catch(() => undefined);
    } else {
      await deleteDoc(adminRef).catch(() => undefined);
    }
  }
}

export async function fetchStaffProfileFromFirestoreClient(uid: string): Promise<StaffUser | null> {
  const safeUid = sanitizeId(uid);
  try {
    const snap = await getDoc(doc(db, 'staff_users', safeUid));
    if (!snap.exists()) return null;
    return snap.data() as StaffUser;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `staff_users/${safeUid}`);
  }
}

export async function listStaffProfilesFromFirestoreClient(): Promise<StaffUser[]> {
  try {
    const snap = await getDocs(collection(db, 'staff_users'));
    return snap.docs.map((d) => d.data() as StaffUser);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'staff_users');
  }
}

let connectionTested = false;

export async function testConnection(): Promise<{ ok: boolean; offlineError?: string }> {
  if (typeof window === 'undefined') return { ok: true };
  if (connectionTested) return { ok: true };
  connectionTested = true;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return { ok: true };
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      const msg =
        'Firestore client is offline. Please verify your Firebase configuration in firebase-applet-config.json.';
      console.error(msg);
      return { ok: false, offlineError: msg };
    }
    return { ok: true };
  }
}

export { firebaseConfig };
export default app;
