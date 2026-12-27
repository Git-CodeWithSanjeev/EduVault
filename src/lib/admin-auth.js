import { NextResponse } from 'next/server';
import { verifyAdminToken, checkAdminSession } from '@/lib/security';
import { isSameOriginRequest } from '@/lib/session';

export const ADMIN_SESSION_COOKIE = 'eduvault_admin_session';

function isMutatingMethod(method) {
  return !['GET', 'HEAD', 'OPTIONS'].includes(String(method || 'GET').toUpperCase());
}

// No maxAge: the cookie ends with the browser session. The token itself still expires.
export function adminSessionCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/api/admin',
  };
}

export function attachAdminSessionCookie(response, token) {
  response.cookies.set(ADMIN_SESSION_COOKIE, token, adminSessionCookieOptions());
  return response;
}

export function clearAdminSessionCookie(response) {
  response.cookies.set(ADMIN_SESSION_COOKIE, '', { ...adminSessionCookieOptions(), maxAge: 0 });
  return response;
}

export function getAdminTokenFromRequest(request) {
  try {
    return String(request.cookies?.get?.(ADMIN_SESSION_COOKIE)?.value || '').trim();
  } catch {
    return '';
  }
}

function unauthorized() {
  return NextResponse.json(
    { success: false, error: 'Unauthorized: Admin authentication token is required or has expired.' },
    { status: 401 }
  );
}

export async function requireAdmin(request) {
  const token = getAdminTokenFromRequest(request);
  if (!token) return unauthorized();

  if (isMutatingMethod(request.method) && !isSameOriginRequest(request)) {
    return NextResponse.json({ success: false, error: 'Invalid request origin.' }, { status: 403 });
  }

  const payload = verifyAdminToken(token);
  if (!payload) return unauthorized();

  const session = await checkAdminSession(payload.jti);
  if (session.unavailable) {
    return NextResponse.json(
      { success: false, error: 'Authentication is temporarily unavailable. Please try again shortly.' },
      { status: 503 }
    );
  }
  if (!session.active) return unauthorized();

  return null;
}
