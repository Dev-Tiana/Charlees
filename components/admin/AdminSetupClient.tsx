'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Loader2, ShieldCheck } from 'lucide-react';
import type { StaffAuthMode } from '@/lib/auth/mode';
import {
  registerOwnerWithEmailPassword,
  signOutFirebase,
  writeOwnerBootstrapToFirestore,
} from '@/lib/firebase/client';

function mapFirebaseSetupError(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  if (code === 'auth/email-already-in-use') {
    return 'This email already exists in Firebase Authentication. Sign in at Staff Sign In instead.';
  }
  if (code === 'auth/weak-password') {
    return 'Choose a stronger password (minimum 8 characters with letters and numbers).';
  }
  if (code === 'auth/invalid-email') {
    return 'Enter a valid email address.';
  }
  if (code === 'auth/operation-not-allowed') {
    return 'Email/Password sign-in is not enabled yet in Firebase Console Authentication > Sign-in method.';
  }
  if (code === 'permission-denied') {
    return 'Owner setup is already locked in Firestore or permission was denied.';
  }
  return err instanceof Error ? err.message : 'Initial Owner setup failed.';
}

export function AdminSetupClient({
  hasOwner,
  requiresServerPasscode,
  authMode = 'temporary_password',
  tempOwnerConfigured = false,
}: {
  hasOwner: boolean;
  requiresServerPasscode: boolean;
  authMode?: StaffAuthMode;
  tempOwnerConfigured?: boolean;
}) {
  const router = useRouter();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passcode, setPasscode] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (authMode === 'temporary_password') {
    return (
      <div className="min-h-screen bg-[#F2EFE9] flex items-center justify-center px-4 py-12 font-sans">
        <div className="w-full max-w-md bg-white border border-[#E6E1D8] p-8 sm:p-10 space-y-5">
          <p className="text-[11px] uppercase tracking-[0.2em] text-[#8C6822] font-semibold">
            Charlees Operations
          </p>
          <h1 className="font-display text-3xl text-[#171614]">
            Environment-Configured Owner Login Active
          </h1>
          <p className="text-sm text-[#5C574F] leading-relaxed">
            {tempOwnerConfigured
              ? 'Firebase Owner registration is temporarily paused. Sign in directly at Staff Sign In using your server-configured Owner email and password.'
              : 'Firebase Owner registration is temporarily paused. Set TEMP_OWNER_EMAIL, TEMP_OWNER_PASSWORD, and AUTH_SESSION_SECRET in your Vercel environment variables, redeploy, and sign in at Staff Sign In.'}
          </p>
          <Link
            href="/admin"
            className="w-full h-11 inline-flex items-center justify-center bg-[#0D0D0E] text-[#FAF9F6] text-xs font-medium uppercase tracking-[0.18em] hover:bg-[#26231F]"
          >
            Go to Staff Sign In
          </Link>
        </div>
      </div>
    );
  }

  if (hasOwner) {
    return (
      <div className="min-h-screen bg-[#F2EFE9] flex items-center justify-center px-4 py-12 font-sans">
        <div className="w-full max-w-md bg-white border border-[#E6E1D8] p-8 sm:p-10 space-y-5">
          <p className="text-[11px] uppercase tracking-[0.2em] text-[#8C6822] font-semibold">
            Charlees Operations
          </p>
          <h1 className="font-display text-3xl text-[#171614]">
            Owner Already Configured
          </h1>
          <p className="text-sm text-[#5C574F] leading-relaxed">
            The primary Hotel Owner account has already been initialized. Please proceed to the standard staff sign in portal.
          </p>
          <Link
            href="/admin"
            className="w-full h-11 inline-flex items-center justify-center bg-[#0D0D0E] text-[#FAF9F6] text-xs font-medium uppercase tracking-[0.18em] hover:bg-[#26231F]"
          >
            Go to Staff Sign In
          </Link>
        </div>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');

    try {
      const preflightRes = await fetch('/api/auth/bootstrap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'preflight',
          passcode: passcode || undefined,
        }),
      });
      const preflightJson = await preflightRes.json().catch(() => ({}));
      if (!preflightRes.ok) {
        setError(preflightJson.error || 'Initial Owner setup is locked or setup key failed.');
        return;
      }

      const cred = await registerOwnerWithEmailPassword(email, password, fullName);
      try {
        await writeOwnerBootstrapToFirestore({
          uid: cred.user.uid,
          email: cred.user.email || email.trim().toLowerCase(),
          fullName: fullName.trim(),
        });
      } catch (fsErr) {
        await cred.user.delete().catch(() => signOutFirebase().catch(() => undefined));
        throw fsErr;
      }

      const idToken = await cred.user.getIdToken(true);
      const completeRes = await fetch('/api/auth/bootstrap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'complete',
          idToken,
          fullName: fullName.trim(),
          passcode: passcode || undefined,
        }),
      });
      const completeJson = await completeRes.json().catch(() => ({}));
      if (!completeRes.ok) {
        await signOutFirebase().catch(() => undefined);
        setError(completeJson.error || 'Unable to finalize Owner session.');
        return;
      }

      router.push('/admin');
      router.refresh();
    } catch (err) {
      setError(mapFirebaseSetupError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F2EFE9] flex items-center justify-center px-4 py-12 font-sans">
      <div className="w-full max-w-md bg-white border border-[#E6E1D8] p-8 sm:p-10 space-y-6">
        <div className="space-y-2 border-b border-[#EFEAE0] pb-5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#8C6822]">
              Initial Setup
            </span>
            <Link href="/admin" className="text-xs text-[#5C574F] hover:text-[#171614]">
              Staff Sign In
            </Link>
          </div>
          <h1 className="font-display text-3xl text-[#171614]">
            Register Hotel Owner
          </h1>
          <p className="text-xs text-[#5C574F] leading-relaxed">
            One-time Firebase Authentication setup for the primary Hotel Owner account. This page permanently locks once configured.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="setup-name"
              className="block text-[11px] font-medium uppercase tracking-[0.16em] text-[#8C6822] mb-1.5"
            >
              Full Name
            </label>
            <input
              id="setup-name"
              type="text"
              required
              minLength={2}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Chief Charles Okafor"
              className="w-full h-11 px-3 text-sm border border-[#D8D1C5] bg-[#FAF9F6] focus:outline-none focus:border-[#0D0D0E]"
            />
          </div>

          <div>
            <label
              htmlFor="setup-email"
              className="block text-[11px] font-medium uppercase tracking-[0.16em] text-[#8C6822] mb-1.5"
            >
              Owner Email
            </label>
            <input
              id="setup-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="owner@charleeshotel.com"
              className="w-full h-11 px-3 text-sm border border-[#D8D1C5] bg-[#FAF9F6] focus:outline-none focus:border-[#0D0D0E]"
            />
          </div>

          <div>
            <label
              htmlFor="setup-password"
              className="block text-[11px] font-medium uppercase tracking-[0.16em] text-[#8C6822] mb-1.5"
            >
              Password (Minimum 8 characters)
            </label>
            <input
              id="setup-password"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full h-11 px-3 text-sm border border-[#D8D1C5] bg-[#FAF9F6] focus:outline-none focus:border-[#0D0D0E]"
            />
          </div>

          {requiresServerPasscode ? (
            <div>
              <label
                htmlFor="setup-passcode"
                className="block text-[11px] font-medium uppercase tracking-[0.16em] text-[#8C6822] mb-1.5"
              >
                Environment Setup Key
              </label>
              <input
                id="setup-passcode"
                type="password"
                required
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                className="w-full h-11 px-3 text-sm border border-[#D8D1C5] bg-[#FAF9F6] focus:outline-none focus:border-[#0D0D0E]"
              />
            </div>
          ) : null}

          {error ? (
            <p role="alert" className="text-xs text-red-700 bg-red-50 border border-red-200 p-3">
              {error}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={submitting}
            className="w-full h-11 inline-flex items-center justify-center gap-2 bg-[#0D0D0E] text-[#FAF9F6] text-xs font-medium uppercase tracking-[0.18em] hover:bg-[#26231F] disabled:opacity-60"
          >
            {submitting ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            )}
            <span>{submitting ? 'Creating Owner Account...' : 'Create Owner Account'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
