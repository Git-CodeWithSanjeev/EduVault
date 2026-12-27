import { NextResponse } from 'next/server';
import { clearAdminSessionCookie, getAdminTokenFromRequest } from '@/lib/admin-auth';
import { verifyAdminToken, revokeAdminSession } from '@/lib/security';
import { isSameOriginRequest } from '@/lib/session';

export async function POST(request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ success: false, error: 'Invalid request origin.' }, { status: 403 });
  }

  const payload = verifyAdminToken(getAdminTokenFromRequest(request));
  if (payload && !(await revokeAdminSession(payload.jti))) {
    return clearAdminSessionCookie(
      NextResponse.json(
        { success: false, error: 'Could not revoke the admin session. Please try again shortly.' },
        { status: 503 }
      )
    );
  }

  return clearAdminSessionCookie(NextResponse.json({ success: true }));
}
