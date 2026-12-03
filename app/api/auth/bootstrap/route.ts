import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getStaffAuthMode } from '@/lib/auth/mode';
import {
  buildSessionCookieHeader,
  clearSessionCookieHeader,
  hasOwnerAccount,
  signSessionToken,
} from '@/lib/auth/session';
import { getPermissionsForRole, normalizeRoleSlug } from '@/lib/auth/permissions';
import {
  ensureOwnerSetupReady,
  getStaffUsers,
  syncFirebaseStaffToOperationalStore,
} from '@/lib/db/store';
import {
  fetchBootstrapMetaFromFirestore,
  fetchStaffProfileFromFirestoreServer,
  verifyFirebaseIdToken,
} from '@/lib/firebase/server-auth';

const preflightSchema = z.object({
  action: z.literal('preflight'),
  passcode: z.string().optional(),
});

const completeSchema = z.object({
  action: z.literal('complete'),
  idToken: z.string().min(20),
  fullName: z.string().trim().min(2).max(120),
  passcode: z.string().optional(),
});

export async function POST(req: NextRequest) {
  if (getStaffAuthMode() !== 'firebase') {
    return NextResponse.json(
      {
        error:
          'Firebase Owner registration is temporarily deactivated. Configure TEMP_OWNER_EMAIL and TEMP_OWNER_PASSWORD on the server and sign in at Staff Sign In.',
      },
      { status: 403 }
    );
  }
  try {
    const body = await req.json();
    const requiredPasscode = process.env.ADMIN_BOOTSTRAP_PASSCODE?.trim();

    if (body?.action === 'preflight') {
      const parsed = preflightSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: 'Invalid preflight request.' }, { status: 400 });
      }
      const ownerExists = await hasOwnerAccount();
      if (ownerExists) {
        return NextResponse.json(
          { error: 'Owner account has already been configured. Please sign in.' },
          { status: 403 }
        );
      }
      if (requiredPasscode && parsed.data.passcode !== requiredPasscode) {
        return NextResponse.json(
          { error: 'Setup key does not match server configuration.' },
          { status: 403 }
        );
      }
      await ensureOwnerSetupReady();
      return NextResponse.json({ ok: true });
    }

    const parsed = completeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Valid Firebase Owner session token and full name are required.' },
        { status: 400 }
      );
    }

    if (requiredPasscode && parsed.data.passcode !== requiredPasscode) {
      return NextResponse.json(
        { error: 'Setup key does not match server configuration.' },
        { status: 403 }
      );
    }

    let identity;
    try {
      identity = await verifyFirebaseIdToken(parsed.data.idToken);
    } catch {
      const res = NextResponse.json(
        { error: 'Invalid or expired Firebase authentication token.' },
        { status: 401 }
      );
      res.headers.set('Set-Cookie', clearSessionCookieHeader());
      return res;
    }

    const meta = await fetchBootstrapMetaFromFirestore();
    if (!meta.ownerInitialized || meta.ownerUid !== identity.uid) {
      return NextResponse.json(
        {
          error:
            'Initial Owner lock is already held by another account or has not been finalized in Firestore.',
        },
        { status: 403 }
      );
    }

    const firestoreOwner = await fetchStaffProfileFromFirestoreServer(
      identity.uid,
      parsed.data.idToken
    );
    const normalizedOwnerRole = normalizeRoleSlug(firestoreOwner?.role_slug);
    if (
      !firestoreOwner ||
      normalizedOwnerRole !== 'owner' ||
      firestoreOwner.employment_status !== 'active' ||
      (firestoreOwner.email && firestoreOwner.email !== identity.email)
    ) {
      return NextResponse.json(
        { error: 'Firestore Owner profile verification failed.' },
        { status: 403 }
      );
    }

    const existingStaff = await getStaffUsers();
    const conflictingOwner = existingStaff.find(
      (s) =>
        s.role_slug === 'owner' &&
        s.employment_status === 'active' &&
        s.user_id !== identity.uid
    );
    if (conflictingOwner) {
      return NextResponse.json(
        { error: 'An active Owner account already exists.' },
        { status: 403 }
      );
    }

    const ownerPermissions = getPermissionsForRole('owner');
    const synced = await syncFirebaseStaffToOperationalStore({
      uid: identity.uid,
      email: identity.email,
      fullName: parsed.data.fullName,
      roleSlug: 'owner',
      department: 'Executive Management',
      employmentStatus: 'active',
      permissions: ownerPermissions,
      actor: {
        userId: identity.uid,
        email: identity.email,
        role: 'owner',
      },
      action: 'staff.owner_bootstrapped',
    });

    const sessionData = {
      userId: identity.uid,
      staffId: synced.id,
      email: synced.email,
      fullName: synced.full_name,
      role: 'owner' as const,
      permissions: ownerPermissions,
    };

    const token = signSessionToken(sessionData);
    const res = NextResponse.json({
      ok: true,
      session: sessionData,
      token,
    });
    res.headers.set('Set-Cookie', buildSessionCookieHeader(token));
    return res;
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unable to initialize owner account.' },
      { status: 400 }
    );
  }
}
