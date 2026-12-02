'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Loader2, Lock, MailCheck, ShieldCheck } from 'lucide-react';
import { PermissionCode, RoleSlug } from '@/lib/types';
import { AdminWorkspace } from '@/components/admin/AdminWorkspace';
import { AdminSnapshotData } from '@/components/admin/admin-types';
import { useFirebase } from '@/components/firebase/FirebaseProvider';
import { firebaseConfig } from '@/lib/firebase/client';

export interface StaffSessionClient {
  userId: string;
  staffId: string;
  email: string;
  fullName: string;
  role: RoleSlug;
  permissions?: PermissionCode[];
}

interface AdminAuthGateProps {
  initialSession: StaffSessionClient | null;
  initialHasOwner: boolean;
  initialStorageMode: 'supabase_live' | 'preview_runtime';
  initialSnapshot: AdminSnapshotData | null;
  isDevelopmentMode?: boolean;
}

function mapFirebaseLoginError(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  if (
    code === 'auth/invalid-credential' ||
    code === 'auth/wrong-password' ||
    code === 'auth/user-not-found'
  ) {
    return 'Invalid email address or password.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Too many failed sign-in attempts. Please wait a few minutes or reset your password.';
  }
  if (code === 'auth/user-disabled') {
    return 'This Firebase account has been disabled. Contact the Hotel Owner.';
  }
  if (code === 'auth/popup-closed-by-user') {
    return 'Google sign-in popup was closed before completing authentication.';
  }
  if (code === 'auth/operation-not-allowed') {
    return 'This sign-in method is not enabled in Firebase Authentication Console.';
  }
  return err instanceof Error ? err.message : 'Unable to sign in. Please try again.';
}

export function AdminAuthGate({
  initialSession,
  initialHasOwner,
  initialStorageMode,
  initialSnapshot,
  isDevelopmentMode = false,
}: AdminAuthGateProps) {
  const {
    isConfigured: firebaseConfigured,
    signInWithGoogle,
    signInWithEmail,
    sendPasswordReset,
    signOut: signOutFirebase,
  } = useFirebase();

  const [session, setSession] = useState<StaffSessionClient | null>(initialSession);
  const [snapshot, setSnapshot] = useState<AdminSnapshotData | null>(initialSnapshot);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [resetMode, setResetMode] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);

  const exchangeFirebaseTokenForSession = async (idToken: string) => {
    const res = await fetch('/api/auth/firebase-session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
    });
    const json = await res.json();
    if (!res.ok) {
      await signOutFirebase().catch(() => undefined);
      setError(json.error || 'Account is not authorized for Charlees Management.');
      return;
    }
    setSnapshot(null);
    setSession(json.session as StaffSessionClient);
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError('Enter both your staff email address and password.');
      return;
    }

    setSubmitting(true);
    setError('');
    setNotice('');
    try {
      const fbUser = await signInWithEmail(email.trim(), password);
      if (!fbUser) {
        setError('Unable to complete Firebase Email/Password authentication.');
        return;
      }
      const idToken = await fbUser.getIdToken(true);
      await exchangeFirebaseTokenForSession(idToken);
    } catch (err) {
      await signOutFirebase().catch(() => undefined);
      setError(mapFirebaseLoginError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) {
      setError('Enter your staff email address to receive a password reset link.');
      return;
    }
    setSubmitting(true);
    setError('');
    setNotice('');
    try {
      await sendPasswordReset(email.trim());
      setNotice(
        `If a Firebase staff account exists for ${email.trim()}, a password reset email has been sent.`
      );
      setResetMode(false);
    } catch (err) {
      setError(mapFirebaseLoginError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleFirebaseLogin = async () => {
    setGoogleBusy(true);
    setError('');
    setNotice('');
    try {
      const fbUser = await signInWithGoogle();
      if (!fbUser) {
        setError('Google sign-in was cancelled.');
        return;
      }
      const idToken = await fbUser.getIdToken(true);
      await exchangeFirebaseTokenForSession(idToken);
    } catch (err) {
      await signOutFirebase().catch(() => undefined);
      setError(mapFirebaseLoginError(err));
    } finally {
      setGoogleBusy(false);
    }
  };

  const handleLogout = async () => {
    await Promise.all([
      fetch('/api/auth/logout', { method: 'POST' }),
      signOutFirebase().catch(() => undefined),
    ]);
    setSnapshot(null);
    setSession(null);
    setPassword('');
    setError('');
    setNotice('');
  };

  if (session) {
    return (
      <AdminWorkspace
        session={session}
        storageMode={initialStorageMode}
        initialSnapshot={snapshot}
        isDevelopmentMode={isDevelopmentMode}
        onLogout={handleLogout}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#F2EFE9] flex flex-col items-center justify-center px-4 py-12 font-sans">
      <div className="w-full max-w-md mx-auto">
        <div className="bg-white border border-[#E6E1D8] p-8 space-y-6 shadow-[0_14px_40px_rgba(23,22,20,0.06)]">
          <div className="space-y-2 border-b border-[#EFEAE0] pb-5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#8C6822]">
                Charlees Operations
              </span>
              <Link href="/" className="text-xs text-[#5C574F] hover:text-[#171614] transition-colors">
                Public Website
              </Link>
            </div>
            <h1 className="font-display text-3xl font-normal text-[#171614]">
              {resetMode ? 'Reset Staff Password' : 'Staff Sign In'}
            </h1>
            <p className="text-xs leading-relaxed text-[#5C574F]">
              {resetMode
                ? 'Enter your authorized staff email address to receive a Firebase password reset link.'
                : 'Sign in with your authorized Charlees Hotel staff email and password or pre-registered Google account.'}
            </p>
          </div>

          {!resetMode && firebaseConfigured ? (
            <div className="space-y-3 border-b border-[#EFEAE0] pb-5">
              <button
                type="button"
                disabled={googleBusy}
                onClick={handleGoogleFirebaseLogin}
                className="w-full h-11 inline-flex items-center justify-center gap-2 border border-[#0D0D0E] bg-[#FAF9F6] text-[#0D0D0E] text-xs font-semibold uppercase tracking-[0.16em] hover:bg-[#0D0D0E] hover:text-[#FAF9F6] disabled:opacity-60 transition-colors"
              >
                {googleBusy ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <ShieldCheck className="w-4 h-4 text-[#8C6822]" aria-hidden="true" />
                )}
                <span>{googleBusy ? 'Signing In with Google...' : 'Continue with Google'}</span>
              </button>
              <p className="text-[11px] text-[#6B6459] text-center">
                Available for pre-registered active Charlees Hotel staff
              </p>
            </div>
          ) : null}

          <form onSubmit={resetMode ? handlePasswordReset : handleEmailLogin} className="space-y-4">
            <div>
              <label
                htmlFor="auth-email"
                className="block text-[11px] font-medium uppercase tracking-[0.16em] text-[#8C6822] mb-1.5"
              >
                Staff Email Address
              </label>
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="staff@charleeshotel.com"
                className="w-full h-11 px-3 text-sm border border-[#D8D1C5] bg-[#FAF9F6] text-[#171614] focus:outline-none focus:border-[#0D0D0E]"
              />
            </div>

            {!resetMode ? (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="auth-pass"
                    className="block text-[11px] font-medium uppercase tracking-[0.16em] text-[#8C6822]"
                  >
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setResetMode(true);
                      setError('');
                      setNotice('');
                    }}
                    className="text-[11px] text-[#8C6822] hover:text-[#171614] underline"
                  >
                    Forgot password?
                  </button>
                </div>
                <input
                  id="auth-pass"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full h-11 px-3 text-sm border border-[#D8D1C5] bg-[#FAF9F6] text-[#171614] focus:outline-none focus:border-[#0D0D0E]"
                />
              </div>
            ) : null}

            {error ? (
              <p
                role="alert"
                className="text-xs text-red-700 bg-red-50 border border-red-200 p-3"
              >
                {error}
              </p>
            ) : null}

            {notice ? (
              <p className="text-xs text-emerald-900 bg-emerald-50 border border-emerald-200 p-3">
                {notice}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={submitting || !firebaseConfigured}
              className="w-full h-11 inline-flex items-center justify-center gap-2 bg-[#0D0D0E] text-[#FAF9F6] text-xs font-medium uppercase tracking-[0.18em] hover:bg-[#26231F] disabled:opacity-60 transition-colors"
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : resetMode ? (
                <MailCheck className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Lock className="w-4 h-4" aria-hidden="true" />
              )}
              <span>
                {submitting
                  ? resetMode
                    ? 'Sending Reset Link...'
                    : 'Signing In...'
                  : resetMode
                    ? 'Send Reset Link'
                    : 'Sign In'}
              </span>
            </button>

            {resetMode ? (
              <button
                type="button"
                onClick={() => {
                  setResetMode(false);
                  setError('');
                  setNotice('');
                }}
                className="w-full text-center text-xs text-[#5C574F] hover:text-[#171614]"
              >
                Back to Staff Sign In
              </button>
            ) : null}
          </form>

          <div className="border-t border-[#EFEAE0] pt-4 flex items-center justify-between text-[11px] text-[#6B6459]">
            <span>
              {firebaseConfigured
                ? `Firebase Auth · ${firebaseConfig.projectId}`
                : 'Firebase Configuration Unavailable'}
            </span>
            {!initialHasOwner ? (
              <Link
                href="/admin/setup"
                className="text-[#8C6822] hover:text-[#171614] underline"
              >
                Initial Owner Setup
              </Link>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
