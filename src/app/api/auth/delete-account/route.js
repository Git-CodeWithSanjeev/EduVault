import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { getAuthSession, clearSessionCookie } from '@/lib/session';
import { redisDel, redisDeleteByPrefix } from '@/lib/redis';
import { enforceAuthRateLimit, sanitizeEmail, sanitizeInput } from '@/lib/security';
import { readJsonBody } from '@/lib/read-json';

export async function POST(request) {
  try {
    const rate = await enforceAuthRateLimit(request, 'auth_delete_account', 3, 300);
    if (rate.unavailable) {
      return NextResponse.json({ error: rate.error }, { status: 503 });
    }
    if (!rate.allowed) {
      return NextResponse.json(
        { error: `Too many account deletion attempts. Please wait ${rate.resetIn} seconds.` },
        { status: 429 }
      );
    }

    const session = await getAuthSession(request);
    if (!session?.user) {
      return NextResponse.json({ error: 'Sign in to delete your account.' }, { status: 401 });
    }

    const parsed = await readJsonBody(request);
    if (!parsed.ok) {
      return NextResponse.json({ error: 'Confirm account deletion with your password or email.' }, { status: 403 });
    }

    const user = session.user;
    const email = String(user.email || '').toLowerCase();
    const hasPassword = Boolean(user.password);

    if (hasPassword) {
      const password = sanitizeInput(parsed.body?.password, 128);
      if (!password) {
        return NextResponse.json({ error: 'Current password is required to delete this account.' }, { status: 403 });
      }
      const matches = await bcrypt.compare(password, user.password);
      if (!matches) {
        return NextResponse.json({ error: 'Current password does not match.' }, { status: 403 });
      }
    } else {
      const confirmation = sanitizeEmail(parsed.body?.confirmation || parsed.body?.email || '');
      if (!confirmation || confirmation !== email) {
        return NextResponse.json({ error: 'Type your account email to confirm deletion.' }, { status: 403 });
      }
    }

    await user.deleteOne();

    if (email) {
      await redisDel(`signup_otp:${email}`);
      await redisDel(`reset_otp:${email}`);
      await redisDeleteByPrefix(`progress:${email}:`);
    }

    return clearSessionCookie(
      NextResponse.json({ success: true, message: 'Your account has been deleted.' })
    );
  } catch (err) {
    console.error('[Delete Account Error]:', err);
    return NextResponse.json({ error: 'Could not delete the account.' }, { status: 500 });
  }
}
