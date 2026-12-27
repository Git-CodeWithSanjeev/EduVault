import { verifyAuthToken } from '@/lib/security';
import { connectToDatabase, User, isUserUnverified } from '@/lib/mongodb';

export const SESSION_COOKIE = 'eduvault_session';
export const SESSION_MAX_AGE = 86400 * 7;

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_MAX_AGE,
  };
}

export function attachSessionCookie(response, token) {
  response.cookies.set(SESSION_COOKIE, token, sessionCookieOptions());
  return response;
}

export function clearSessionCookie(response) {
  response.cookies.set(SESSION_COOKIE, '', { ...sessionCookieOptions(), maxAge: 0 });
  return response;
}

export function getBearerToken(request) {
  const authHeader = request.headers.get('authorization') || '';
  return authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
}

export function getCookieToken(request) {
  try {
    return String(request.cookies?.get?.(SESSION_COOKIE)?.value || '').trim();
  } catch {
    return '';
  }
}

function isMutatingMethod(method) {
  return !['GET', 'HEAD', 'OPTIONS'].includes(String(method || 'GET').toUpperCase());
}

export function isSameOriginRequest(request) {
  const origin = request.headers.get('origin');
  if (!origin) return true;
  try {
    const originHost = new URL(origin).host;
    const host = String(request.headers.get('x-forwarded-host') || request.headers.get('host') || '')
      .split(',')[0]
      .trim();
    return Boolean(host) && originHost === host;
  } catch {
    return false;
  }
}

export function getAuthToken(request) {
  const cookieToken = getCookieToken(request);
  if (cookieToken) return { token: cookieToken, fromCookie: true };
  const bearer = getBearerToken(request);
  if (bearer) return { token: bearer, fromCookie: false };
  return { token: '', fromCookie: false };
}

export async function getAuthSession(request) {
  const { token, fromCookie } = getAuthToken(request);
  if (!token) return null;
  if (fromCookie && isMutatingMethod(request.method) && !isSameOriginRequest(request)) {
    return null;
  }

  const payload = verifyAuthToken(token);
  if (!payload?.email) return null;

  await connectToDatabase();
  const user = await User.findOne({ email: String(payload.email).toLowerCase().trim() });
  if (!user) return null;

  const claimed = Number(payload.tokenVersion || 0);
  const current = Number(user.tokenVersion || 0);
  if (claimed !== current) return null;
  if (isUserUnverified(user)) return null;

  return { ...payload, user };
}

export function publicUserPayload(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    avatar: user.avatar || '🎓',
    bio: user.bio || '',
    grade: user.grade || 'Student',
    provider: user.provider || 'email',
    isVerified: !isUserUnverified(user),
    savedBooks: user.savedBooks || [],
    joinedDate: user.createdAt
      ? new Date(user.createdAt).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })
      : 'Recently',
  };
}
