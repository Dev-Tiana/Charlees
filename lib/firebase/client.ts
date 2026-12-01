import { initializeApp, getApps } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import firebaseConfig from '../../firebase-applet-config.json';

export const BOOTSTRAPPED_OWNER_EMAIL = 't42631074@gmail.com';
export const BOOTSTRAPPED_OWNER_EMAILS = [
  't42631074@gmail.com',
  'eviokpako.c@gmail.com',
] as const;

export function isBootstrappedOwnerEmail(email?: string | null): boolean {
  if (!email) return false;
  const normalized = email.toLowerCase().trim();
  return BOOTSTRAPPED_OWNER_EMAILS.some((e) => e === normalized);
}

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

export async function signOutFirebase() {
  return signOut(auth);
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
