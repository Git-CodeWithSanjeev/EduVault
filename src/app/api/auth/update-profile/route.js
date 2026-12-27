import { NextResponse } from 'next/server';
import { getAuthSession, publicUserPayload } from '@/lib/session';
import { readJsonBody } from '@/lib/read-json';
import { enforceAuthRateLimit } from '@/lib/security';

const AVATAR_HOSTS = new Set(['lh3.googleusercontent.com', 'api.dicebear.com']);

function cleanAvatar(value) {
  if (typeof value !== 'string') return null;
  const avatar = value.trim().slice(0, 300);
  if (!avatar) return null;
  if (!/^https?:/i.test(avatar) && !avatar.includes('/') && avatar.length <= 8) {
    return avatar;
  }
  try {
    const parsed = new URL(avatar);
    if (parsed.protocol !== 'https:') return null;
    if (!AVATAR_HOSTS.has(parsed.hostname)) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export async function POST(request) {
  try {
    const rate = await enforceAuthRateLimit(request, 'auth_update_profile', 30, 60);
    if (rate.unavailable) {
      return NextResponse.json({ success: false, error: rate.error }, { status: 503 });
    }
    if (!rate.allowed) {
      return NextResponse.json({ success: false, error: `Too many profile updates. Please wait ${rate.resetIn} seconds.` }, { status: 429 });
    }
    const session = await getAuthSession(request);
    if (!session?.email) {
      return NextResponse.json({ success: false, error: 'Sign in to update your profile.' }, { status: 401 });
    }

    const parsed = await readJsonBody(request);
    if (!parsed.ok) {
      return NextResponse.json({ success: false, error: parsed.error }, { status: 400 });
    }
    const { name, avatar, bio, grade, savedBooks } = parsed.body;
    const user = session.user;

    if (typeof name === 'string' && name.trim()) {
      user.name = name.trim().slice(0, 60);
    }
    if (avatar !== undefined) {
      const nextAvatar = cleanAvatar(avatar);
      if (!nextAvatar) {
        return NextResponse.json({ error: 'Avatar must be an emoji or an approved image URL.' }, { status: 400 });
      }
      user.avatar = nextAvatar;
    }
    if (typeof bio === 'string') user.bio = bio.trim().slice(0, 300);
    if (typeof grade === 'string' && grade.trim()) user.grade = grade.trim().slice(0, 40);
    if (Array.isArray(savedBooks)) {
      user.savedBooks = savedBooks.filter((id) => typeof id === 'string' && id.length > 0 && id.length < 200).slice(0, 500);
    }

    await user.save();

    return NextResponse.json({
      success: true,
      message: 'Profile updated successfully.',
      user: publicUserPayload(user),
    });
  } catch (err) {
    console.error('[Next.js Update Profile Error]:', err);
    return NextResponse.json({ error: 'Failed to update profile' }, { status: 500 });
  }
}
