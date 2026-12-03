import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getStaffAuthMode } from '@/lib/auth/mode';
import {
  buildSessionCookieHeader,
  clearSessionCookieHeader,
  signSessionToken,
} from '@/lib/auth/session';
import { sanitizePermissionsForRole } from '@/lib/auth/permissions';
import {
  getStaffUserByEmail,
  getStaffUserByUid,
  syncFirebaseStaffToOperationalStore,
} from '@/lib/db/store';
import {
  fetchStaffProfileFromFirestoreServer,
  verifyFirebaseIdToken,
} from '@/lib/firebase/server-auth';

const schema = z.object({
  idToken: z.string().min(20),
});

export async function POST(req: NextRequest) {
  if (getStaffAuthMode() !== 'firebase') {
    const res = NextResponse.json(
      { error: 'Firebase staff login is temporarily deactivated. Use staff email and password sign-in.' },
      { status: 403 }
    );
    res.headers.set('Set-Cookie', clearSessionCookieHeader());
    return res;
  }
  try {
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Valid Firebase ID token is required.' },
        { status: 400 }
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

    // Google Sign-In requires a verified email address
    if (identity.providers.includes('google.com') && !identity.emailVerified) {
      return NextResponse.json(
        { error: 'A verified Google account email is required to access Charlees Management.' },
        { status: 403 }
      );
    }

    // Authoritative staff identity, role & employment status come from Firestore /staff_users/{uid}
    let firestoreStaff = null;
    try {
      firestoreStaff = await fetchStaffProfileFromFirestoreServer(
        identity.uid,
        parsed.data.idToken
      );
    } catch (err) {
      if (err instanceof Error && err.message === 'FIRESTORE_ACCESS_DENIED') {
        const res = NextResponse.json(
          { error: `Account ${identity.email} is not authorized or has been suspended.` },
          { status: 403 }
        );
        res.headers.set('Set-Cookie', clearSessionCookieHeader());
        return res;
      }
      throw err;
    }

    if (!firestoreStaff) {
      const res = NextResponse.json(
        {
          error: `Account ${identity.email} does not have an assigned Charlees Hotel staff profile. Please contact the Owner.`,
        },
        { status: 403 }
      );
      res.headers.set('Set-Cookie', clearSessionCookieHeader());
      return res;
    }

    if (firestoreStaff.employment_status !== 'active') {
      const res = NextResponse.json(
        {
          error: `Staff account ${identity.email} is currently ${firestoreStaff.employment_status}. Contact the Hotel Owner to restore access.`,
        },
        { status: 403 }
      );
      res.headers.set('Set-Cookie', clearSessionCookieHeader());
      return res;
    }

    if (firestoreStaff.email && firestoreStaff.email !== identity.email) {
      return NextResponse.json(
        { error: 'Authenticated email does not match staff profile.' },
        { status: 403 }
      );
    }

    // Enforce operational store status if already synced and suspended there
    const existingStore =
      (await getStaffUserByUid(identity.uid)) ||
      (await getStaffUserByEmail(identity.email));

    const effectivePermissions = sanitizePermissionsForRole(
      firestoreStaff.role_slug,
      firestoreStaff.permissions
    );

    const synced = await syncFirebaseStaffToOperationalStore({
      uid: identity.uid,
      email: identity.email,
      fullName: firestoreStaff.full_name || identity.displayName || 'Charlees Staff',
      phone: firestoreStaff.phone ?? existingStore?.phone ?? null,
      roleSlug: firestoreStaff.role_slug,
      department: firestoreStaff.department,
      employmentStatus: 'active',
      permissions: effectivePermissions,
      actor: {
        userId: identity.uid,
        email: identity.email,
        role: firestoreStaff.role_slug,
      },
    });

    const sessionData = {
      userId: identity.uid,
      staffId: synced.id,
      email: identity.email,
      fullName: synced.full_name,
      role: synced.role_slug,
      permissions: sanitizePermissionsForRole(synced.role_slug, synced.permissions),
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
      { error: err instanceof Error ? err.message : 'Firebase session verification failed.' },
      { status: 400 }
    );
  }
}
