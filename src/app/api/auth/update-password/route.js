import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { signAuthToken, validatePasswordStrength, sanitizeInput, enforceAuthRateLimit } from '@/lib/security';
import { getAuthSession, attachSessionCookie } from '@/lib/session';
import { readJsonBody } from '@/lib/read-json';

export async function POST(request) {
  try {
    const rate = await enforceAuthRateLimit(request, 'auth_update_password', 10, 60);
    if (rate.unavailable) {
      return NextResponse.json({ error: rate.error }, { status: 503 });
    }
    if (!rate.allowed) {
      return NextResponse.json({ error: `Too many password updates. Please wait ${rate.resetIn} seconds.` }, { status: 429 });
    }
    const session = await getAuthSession(request);
    if (!session?.email) {
      return NextResponse.json({ error: 'You must be logged in to update your password.' }, { status: 401 });
    }
    const parsed = await readJsonBody(request);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }
    const currentPassword = sanitizeInput(String(parsed.body?.currentPassword || '').trim(), 128);
    const newPassword = sanitizeInput(String(parsed.body?.newPassword || '').trim(), 128);

    if (!newPassword) {
      return NextResponse.json({ error: 'New password is required' }, { status: 400 });
    }
    const pwValidation = validatePasswordStrength(newPassword);
    if (!pwValidation.valid) {
      return NextResponse.json({ error: pwValidation.error }, { status: 400 });
    }

    const user = session.user;

    if (user.password) {
      if (!currentPassword) {
        return NextResponse.json({ error: 'Current password is required to update password' }, { status: 400 });
      }
      const isMatch = await bcrypt.compare(currentPassword, user.password);
      if (!isMatch) {
        return NextResponse.json({ error: 'Current password does not match' }, { status: 401 });
      }
    }

    user.password = await bcrypt.hash(newPassword, 10);
    user.provider = 'email';
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    await user.save();

    const token = signAuthToken({
      userId: user._id.toString(),
      email: user.email,
      name: user.name,
      tokenVersion: user.tokenVersion,
    });

    return attachSessionCookie(
      NextResponse.json({
        success: true,
        message: 'Password updated successfully.',
      }),
      token
    );
  } catch (err) {
    console.error('[Next.js Update Password Error]:', err);
    return NextResponse.json({ error: 'Failed to update password' }, { status: 500 });
  }
}
