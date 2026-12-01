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
  isBootstrappedOwnerEmail,
  isFirebaseConfigured,
  signInWithGooglePopup,
  signOutFirebase,
  testConnection,
} from '@/lib/firebase/client';

interface FirebaseContextValue {
  user: User | null;
  authReady: boolean;
  isConfigured: boolean;
  isBootstrappedOwner: boolean;
  offlineError: string | null;
  signInWithGoogle: () => Promise<User | null>;
  signOut: () => Promise<void>;
}

const FirebaseContext = createContext<FirebaseContextValue>({
  user: null,
  authReady: false,
  isConfigured: isFirebaseConfigured,
  isBootstrappedOwner: false,
  offlineError: null,
  signInWithGoogle: async () => null,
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

  const isBootstrappedOwner = Boolean(
    user?.emailVerified && isBootstrappedOwnerEmail(user.email)
  );

  const handleGoogleSignIn = async () => {
    const cred = await signInWithGooglePopup();
    return cred.user ?? null;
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
        isBootstrappedOwner,
        offlineError,
        signInWithGoogle: handleGoogleSignIn,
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
