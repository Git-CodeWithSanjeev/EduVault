import { NextResponse } from 'next/server';
import { connectToDatabase, User } from '@/lib/mongodb';
import { signAuthToken, isAuthConfigured, enforceAuthRateLimit } from '@/lib/security';
import { readJsonBody } from '@/lib/read-json';

const GOOGLE_CLIENT_ID = String(
  process.env.GOOGLE_CLIENT_ID || process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || ''
).trim();

function audienceMatches(payload) {
  const audiences = [payload?.aud, payload?.azp].filter(Boolean).map(String);
  return audiences.includes(GOOGLE_CLIENT_ID);
}

function emailVerified(payload) {
  return payload?.email_verified === true || payload?.email_verified === 'true';
}

async function profileFromAccessToken(accessToken) {
  const res = await fetch(`https://oauth2.googleapis.com/tokeninfo?access_token=${encodeURIComponent(accessToken)}`, {
    cache: 'no-store',
  });
  if (!res.ok) return null;
  const payload = await res.json();
  if (!payload?.email || !audienceMatches(payload) || !emailVerified(payload)) return null;
  return {
    email: payload.email,
    name: payload.name || payload.given_name || payload.email.split('@')[0],
    avatar: payload.picture || '🎓',
    googleId: payload.sub || payload.user_id || '',
  };
}

async function profileFromIdToken(credential) {
  const res = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`, {
    cache: 'no-store',
  });
  if (!res.ok) return null;
  const payload = await res.json();
  if (!payload?.email || !audienceMatches(payload) || !emailVerified(payload)) return null;
  return {
    email: payload.email,
    name: payload.name || payload.given_name || payload.email.split('@')[0],
    avatar: payload.picture || '🎓',
    googleId: payload.sub || '',
  };
}

export async function POST(request) {
  try {
    if (!isAuthConfigured()) {
      return NextResponse.json({ error: 'Authentication is not configured on the server.' }, { status: 500 });
    }
    const rate = await enforceAuthRateLimit(request, 'auth_google', 10, 60);
    if (rate.unavailable) {
      return NextResponse.json({ error: rate.error }, { status: 503 });
    }
    if (!rate.allowed) {
      return NextResponse.json({ error: `Too many Google sign-in attempts. Please wait ${rate.resetIn} seconds.` }, { status: 429 });
    }
    if (!GOOGLE_CLIENT_ID) {
      return NextResponse.json({ error: 'Google sign-in is not configured on the server.' }, { status: 500 });
    }
    const parsed = await readJsonBody(request);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }
    const { credential, accessToken } = parsed.body;

    let profile = null;
    if (typeof credential === 'string' && credential.trim()) {
      profile = await profileFromIdToken(credential.trim());
    } else if (typeof accessToken === 'string' && accessToken.trim()) {
      profile = await profileFromAccessToken(accessToken.trim());
    }

    if (!profile?.email) {
      return NextResponse.json({ error: 'Valid Google sign-in is required' }, { status: 401 });
    }

    const cleanEmail = profile.email.toLowerCase().trim();
    await connectToDatabase();

    let user = await User.findOne({ email: cleanEmail });
    if (user) {
      if (!user.name) user.name = profile.name || user.email.split('@')[0];
      if (!user.avatar || user.avatar === '🎓') user.avatar = profile.avatar || user.avatar || '🎓';
      if (profile.googleId) user.googleId = profile.googleId;
      user.lastLogin = new Date();
      if (!user.password) user.provider = 'google';
      if (user.isVerified === false) user.isVerified = true;
      await user.save();
    } else {
      user = await User.create({
        name: profile.name || cleanEmail.split('@')[0],
        email: cleanEmail,
        password: '',
        avatar: profile.avatar || '🎓',
        provider: 'google',
        googleId: profile.googleId || '',
        role: 'student',
        isVerified: true,
        savedBooks: [],
        lastLogin: new Date(),
      });
    }

    const token = signAuthToken({
      userId: user._id.toString(),
      email: user.email,
      name: user.name,
      tokenVersion: user.tokenVersion || 0,
    });

    const joinedDate = user.createdAt
      ? new Date(user.createdAt).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })
      : 'Recent';

    return NextResponse.json({
      success: true,
      token,
      user: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        avatar: user.avatar,
        provider: user.provider || 'google',
        isVerified: user.isVerified !== false,
        savedBooks: user.savedBooks || [],
        joinedDate,
      },
    });
  } catch (err) {
    console.error('[Next.js Google Auth Error]:', err);
    return NextResponse.json({ error: 'Google authentication failed' }, { status: 500 });
  }
}
