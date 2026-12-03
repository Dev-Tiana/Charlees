import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getStaffAuthMode } from '@/lib/auth/mode';
import {
  checkInMemoryLoginRateLimit,
  extractClientIp,
  recordFailedLoginRateLimit,
  clearAccountLoginRateLimit,
} from '@/lib/auth/rate-limit';
import { sanitizePermissionsForRole } from '@/lib/auth/permissions';
import {
  assertSameOriginRequest,
  buildSessionCookieHeader,
  clearSessionCookieHeader,
  isHttpsRequest,
  sanitizeSessionForClient,
  signSessionToken,
} from '@/lib/auth/session';
import {
  authenticateStaffWithPassword,
  isDistributedLoginRateLimited,
} from '@/lib/db/store';

const loginSchema = z.object({
  email: z.string().trim().email().max(160),
  password: z.string().min(1).max(256),
});

export async function POST(req: NextRequest) {
  try {
    if (getStaffAuthMode() !== 'temporary_password') {
      return NextResponse.json(
        { error: 'Temporary password authentication is not active.' },
        { status: 403 }
      );
    }

    assertSameOriginRequest(req);

    const body = await req.json().catch(() => null);
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Enter a valid staff email address and password.' },
        { status: 400 }
      );
    }

    const email = parsed.data.email.trim().toLowerCase();
    const password = parsed.data.password;
    const ip = extractClientIp(req);

    const localLimit = checkInMemoryLoginRateLimit({ ip, email });
    if (!localLimit.allowed) {
      const res = NextResponse.json(
        {
          error: `Too many failed sign-in attempts. Please wait ${localLimit.retryAfterSeconds} seconds before trying again.`,
        },
        { status: 429 }
      );
      res.headers.set('Retry-After', String(localLimit.retryAfterSeconds));
      return res;
    }

    const distributedLimited = await isDistributedLoginRateLimited(email);
    if (distributedLimited) {
      const res = NextResponse.json(
        {
          error: 'Too many failed sign-in attempts for this account. Please wait 15 minutes and try again.',
        },
        { status: 429 }
      );
      res.headers.set('Retry-After', '900');
      return res;
    }

    const result = await authenticateStaffWithPassword({ email, password, ip });
    if (!result.ok) {
      recordFailedLoginRateLimit({ ip, email });
      const status =
        result.code === 'NOT_CONFIGURED'
          ? 503
          : result.code === 'ACCOUNT_INACTIVE'
            ? 403
            : 401;
      const res = NextResponse.json({ error: result.message }, { status });
      res.headers.set('Set-Cookie', clearSessionCookieHeader(isHttpsRequest(req)));
      return res;
    }

    clearAccountLoginRateLimit(email);

    const sessionPayload = {
      userId: result.staff.user_id,
      staffId: result.staff.id,
      email: result.staff.email,
      fullName: result.staff.full_name,
      role: result.staff.role_slug,
      permissions: sanitizePermissionsForRole(result.staff.role_slug, result.staff.permissions),
      credHash: result.credHash,
    };

    const token = signSessionToken(sessionPayload);
    const clientSession = sanitizeSessionForClient({
      ...sessionPayload,
      exp: Date.now(),
    });

    const res = NextResponse.json({
      ok: true,
      session: clientSession,
    });
    res.headers.set(
      'Set-Cookie',
      buildSessionCookieHeader(token, undefined, isHttpsRequest(req))
    );
    return res;
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to process sign-in request.';
    const status = msg === 'Invalid request origin.' ? 403 : 400;
    return NextResponse.json({ error: msg }, { status });
  }
}
