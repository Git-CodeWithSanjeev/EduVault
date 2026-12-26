import { NextResponse } from 'next/server';
import { getAuthSession } from '@/lib/session';
import { redisDel, redisDeleteByPrefix } from '@/lib/redis';

export async function POST(request) {
  try {
    const session = await getAuthSession(request);
    if (!session?.user) {
      return NextResponse.json({ error: 'Sign in to delete your account.' }, { status: 401 });
    }

    const email = String(session.user.email || '').toLowerCase();
    await session.user.deleteOne();

    if (email) {
      await redisDel(`signup_otp:${email}`);
      await redisDel(`reset_otp:${email}`);
      await redisDeleteByPrefix(`progress:${email}:`);
    }

    return NextResponse.json({ success: true, message: 'Your account has been deleted.' });
  } catch (err) {
    console.error('[Delete Account Error]:', err);
    return NextResponse.json({ error: 'Could not delete the account.' }, { status: 500 });
  }
}
