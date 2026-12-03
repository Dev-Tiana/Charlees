import { NextRequest, NextResponse } from 'next/server';
import {
  clearSessionCookieHeader,
  getCurrentStaffSession,
  isHttpsRequest,
} from '@/lib/auth/session';
import { recordAuthAuditEvent } from '@/lib/db/store';

export async function POST(req: NextRequest) {
  const session = await getCurrentStaffSession(req);
  if (session && session.userId !== 'preview-owner') {
    await recordAuthAuditEvent({
      actorUserId: session.userId,
      actorEmail: session.email,
      actorRole: session.role,
      action: 'auth.logout',
      entityId: session.staffId,
      details: {},
    });
  }
  const res = NextResponse.json({ ok: true });
  res.headers.set('Set-Cookie', clearSessionCookieHeader(isHttpsRequest(req)));
  return res;
}
