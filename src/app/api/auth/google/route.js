import { NextResponse } from 'next/server';
import { connectToDatabase, User } from '@/lib/mongodb';
import { signAuthToken } from '@/lib/security';

const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || '627819986888-a9uamfrp25u162ei4dn6a25fohhoqd2u.apps.googleusercontent.com';

async function profileFromAccessToken(accessToken) {
  const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: 'no-store',
  });
  if (!res.ok) return null;
  const profile = await res.json();
  if (!profile?.email) return null;
  return {
    email: profile.email,
    name: profile.name || profile.given_name || profile.email.split('@')[0],
    avatar: profile.picture || '🎓',
    googleId: profile.sub || '',
  };
}

async function profileFromIdToken(credential) {
  const res = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`, {
    cache: 'no-store',
  });
  if (!res.ok) return null;
  const payload = await res.json();
  if (!payload?.email) return null;
  if (payload.aud !== GOOGLE_CLIENT_ID) return null;
  if (payload.email_verified !== 'true' && payload.email_verified !== true) return null;
  return {
    email: payload.email,
    name: payload.name || payload.given_name || payload.email.split('@')[0],
    avatar: payload.picture || '🎓',
    googleId: payload.sub || '',
  };
}

export async function POST(request) {
  try {
    const body = await request.json();
    const { credential, accessToken } = body || {};

    let profile = null;
    if (typeof accessToken === 'string' && accessToken.trim()) {
      profile = await profileFromAccessToken(accessToken.trim());
    } else if (typeof credential === 'string' && credential.trim()) {
      profile = await profileFromIdToken(credential.trim());
    }

    if (!profile?.email) {
      return NextResponse.json({ error: 'Valid Google sign-in is required' }, { status: 401 });
    }

    const cleanEmail = profile.email.toLowerCase().trim();
    await connectToDatabase();

    const user = await User.findOneAndUpdate(
      { email: cleanEmail },
      {
        $set: {
          name: profile.name || cleanEmail.split('@')[0],
          avatar: profile.avatar || '🎓',
          provider: 'google',
          ...(profile.googleId ? { googleId: profile.googleId } : {}),
          lastLogin: new Date(),
        },
        $setOnInsert: {
          password: '',
          savedBooks: [],
          role: 'student',
          isVerified: true,
          createdAt: new Date(),
        },
      },
      { new: true, upsert: true }
    ).lean();

    const token = signAuthToken({
      userId: user._id.toString(),
      email: user.email,
      name: user.name,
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
        provider: 'google',
        isVerified: true,
        savedBooks: user.savedBooks || [],
        joinedDate,
      },
    });
  } catch (err) {
    console.error('[Next.js Google Auth Error]:', err);
    return NextResponse.json({ error: 'Google authentication failed' }, { status: 500 });
  }
}
