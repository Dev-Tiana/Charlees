import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { buildSessionCookieHeader, signSessionToken } from '@/lib/auth/session';
import {
  ensureBootstrappedOwnerStaffInStore,
  getStaffUserByEmail,
} from '@/lib/db/store';
import firebaseConfig from '@/firebase-applet-config.json';
import { isBootstrappedOwnerEmail } from '@/lib/firebase/client';

const schema = z.object({
  idToken: z.string().min(20),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Valid Firebase ID token is required.' }, { status: 400 });
    }

    const lookupRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseConfig.apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: parsed.data.idToken }),
      }
    );

    if (!lookupRes.ok) {
      return NextResponse.json({ error: 'Invalid or expired Firebase authentication token.' }, { status: 401 });
    }

    const lookupJson = (await lookupRes.json()) as {
      users?: Array<{
        localId: string;
        email?: string;
        emailVerified?: boolean;
        displayName?: string;
      }>;
    };

    const fbUser = lookupJson.users?.[0];
    if (!fbUser?.email || !fbUser.emailVerified) {
      return NextResponse.json(
        { error: 'A verified Google account email is required to access Charlees Management.' },
        { status: 403 }
      );
    }

    const normalizedEmail = fbUser.email.toLowerCase().trim();
    let staffMatch = await getStaffUserByEmail(normalizedEmail);
    const isBootstrappedOwner = isBootstrappedOwnerEmail(normalizedEmail);

    if (isBootstrappedOwner && !staffMatch) {
      staffMatch = await ensureBootstrappedOwnerStaffInStore({
        email: normalizedEmail,
        fullName: fbUser.displayName || 'Charlees Hotel Owner',
      });
    }

    if (!isBootstrappedOwner && (!staffMatch || staffMatch.employment_status !== 'active')) {
      return NextResponse.json(
        { error: `Account ${normalizedEmail} is not authorized as active Charlees Hotel staff.` },
        { status: 403 }
      );
    }

    const sessionData = {
      userId: staffMatch?.user_id || fbUser.localId,
      staffId: staffMatch?.id || `owner-${fbUser.localId}`,
      email: normalizedEmail,
      fullName: staffMatch?.full_name || fbUser.displayName || 'Charlees Hotel Owner',
      role: (isBootstrappedOwner ? 'owner' : staffMatch!.role_slug) as
        | 'owner'
        | 'administrator'
        | 'manager'
        | 'receptionist'
        | 'accountant'
        | 'housekeeping',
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
