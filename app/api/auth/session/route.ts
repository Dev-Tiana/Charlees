import { NextRequest, NextResponse } from 'next/server';
import { getStaffAuthMode, isTempOwnerConfigured } from '@/lib/auth/mode';
import {
  SESSION_COOKIE_NAME,
  clearSessionCookieHeader,
  getCurrentStaffSession,
  hasOwnerAccount,
  isHttpsRequest,
  sanitizeSessionForClient,
} from '@/lib/auth/session';
import { getStorageMode } from '@/lib/db/store';

export async function GET(req: NextRequest) {
  const session = await getCurrentStaffSession(req);
  const ownerExists = await hasOwnerAccount();
  const hasStaleCookie = Boolean(req.cookies.get(SESSION_COOKIE_NAME)?.value) && !session;

  const res = NextResponse.json({
    authenticated: Boolean(session),
    session: sanitizeSessionForClient(session),
    needsBootstrap: !ownerExists,
    storageMode: getStorageMode(),
    authMode: getStaffAuthMode(),
    tempOwnerConfigured: isTempOwnerConfigured(),
  });

  if (hasStaleCookie) {
    res.headers.set('Set-Cookie', clearSessionCookieHeader(isHttpsRequest(req)));
  }

  return res;
}
