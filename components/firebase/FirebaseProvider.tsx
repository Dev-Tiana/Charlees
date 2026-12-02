'use client';

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  auth,
  isFirebaseConfigured,
  sendStaffPasswordReset,
  signInWithEmailPassword,
  signInWithGooglePopup,
  signOutFirebase,
  testConnection,
} from '@/lib/firebase/client';

interface FirebaseContextValue {
  user: User | null;
  authReady: boolean;
  isConfigured: boolean;
  offlineError: string | null;
  signInWithGoogle: () => Promise<User | null>;
  signInWithEmail: (email: string, password: string) => Promise<User | null>;
  sendPasswordReset: (email: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const FirebaseContext = createContext<FirebaseContextValue>({
  user: null,
  authReady: false,
  isConfigured: isFirebaseConfigured,
  offlineError: null,
  signInWithGoogle: async () => null,
  signInWithEmail: async () => null,
  sendPasswordReset: async () => undefined,
  signOut: async () => undefined,
});

export function FirebaseProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [offlineError, setOfflineError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    testConnection().then((res) => {
      if (active && !res.ok && res.offlineError) {
        setOfflineError(res.offlineError);
      }
    });

    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      if (!active) return;
      setUser(firebaseUser);
      setAuthReady(true);
    });

    return () => {
      active = false;
      unsub();
    };
  }, []);

  const handleGoogleSignIn = async () => {
    const cred = await signInWithGooglePopup();
    return cred.user ?? null;
  };

  const handleEmailSignIn = async (email: string, password: string) => {
    const cred = await signInWithEmailPassword(email, password);
    return cred.user ?? null;
  };

  const handlePasswordReset = async (email: string) => {
    await sendStaffPasswordReset(email);
  };

  const handleSignOut = async () => {
    await signOutFirebase();
  };

  return (
    <FirebaseContext.Provider
      value={{
        user,
        authReady,
        isConfigured: isFirebaseConfigured,
        offlineError,
        signInWithGoogle: handleGoogleSignIn,
        signInWithEmail: handleEmailSignIn,
        sendPasswordReset: handlePasswordReset,
        signOut: handleSignOut,
      }}
    >
      {children}
    </FirebaseContext.Provider>
  );
}

export function useFirebase() {
  return useContext(FirebaseContext);
}
