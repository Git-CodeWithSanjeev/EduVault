import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { connectToDatabase, User } from '@/lib/mongodb';
import { redisGet, redisDel } from '@/lib/redis';
import {
  sanitizeEmail,
  sanitizeInput,
  timingSafeMatch,
  enforceAuthRateLimit,
  getOtpLockState,
  recordOtpFailure,
  clearOtpFailures,
  validatePasswordStrength,
} from '@/lib/security';
import { readJsonBody } from '@/lib/read-json';

export async function POST(request) {
  try {
    const rate = await enforceAuthRateLimit(request, 'auth_reset_password', 5, 60);
    if (rate.unavailable) {
      return NextResponse.json({ error: rate.error }, { status: 503 });
    }
    if (!rate.allowed) {
      return NextResponse.json({ error: `Too many password reset attempts. Please wait ${rate.resetIn} seconds.` }, { status: 429 });
    }

    const parsed = await readJsonBody(request);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }
    const { email, otp, newPassword } = parsed.body;
    if (!email || !otp || !newPassword) {
      return NextResponse.json({ error: 'Email, verification code, and new password are required' }, { status: 400 });
    }

    const pwValidation = validatePasswordStrength(newPassword);
    if (!pwValidation.valid) {
      return NextResponse.json({ error: pwValidation.error }, { status: 400 });
    }

    const cleanEmail = sanitizeEmail(email);
    const cleanOtp = sanitizeInput(otp, 10);
    if (!cleanEmail || !cleanOtp) {
      return NextResponse.json({ error: 'Email, verification code, and new password are required' }, { status: 400 });
    }

    const lock = await getOtpLockState('reset', cleanEmail);
    if (lock.unavailable) {
      return NextResponse.json({ error: lock.error }, { status: 503 });
    }
    if (lock.locked) {
      return NextResponse.json({ error: lock.error }, { status: 429 });
    }

    const stored = await redisGet(`reset_otp:${cleanEmail}`);

    if (!stored || !stored.otp) {
      return NextResponse.json({ error: 'Verification session expired. Please request a new code.' }, { status: 400 });
    }

    if (!timingSafeMatch(String(stored.otp).trim(), cleanOtp)) {
      const failure = await recordOtpFailure('reset', cleanEmail, `reset_otp:${cleanEmail}`);
      if (failure.unavailable) {
        return NextResponse.json({ error: failure.error }, { status: 503 });
      }
      return NextResponse.json(
        { error: failure.locked ? failure.error : 'Invalid verification code.' },
        { status: failure.locked ? 429 : 400 }
      );
    }

    await clearOtpFailures('reset', cleanEmail);

    await connectToDatabase();
    const user = await User.findOne({ email: cleanEmail });
    if (!user) {
      return NextResponse.json({ error: 'User account not found.' }, { status: 404 });
    }

    user.password = await bcrypt.hash(newPassword, 10);
    user.provider = 'email';
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    await user.save();

    await redisDel(`reset_otp:${cleanEmail}`);

    return NextResponse.json({
      success: true,
      message: 'Password reset successfully! You can now sign in with your new password.',
    });
  } catch (err) {
    console.error('[Next.js Reset Password Error]:', err);
    return NextResponse.json({ error: 'Failed to reset password' }, { status: 500 });
  }
}
