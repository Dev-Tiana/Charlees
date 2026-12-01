import { ReactNode } from 'react';
import { FirebaseErrorBoundary } from '@/components/firebase/FirebaseErrorBoundary';
import { FirebaseProvider } from '@/components/firebase/FirebaseProvider';

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <FirebaseErrorBoundary>
      <FirebaseProvider>{children}</FirebaseProvider>
    </FirebaseErrorBoundary>
  );
}
