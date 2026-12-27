import { NextResponse } from 'next/server';
import { redisGetSafe } from '@/lib/redis';
import {
  sanitizeEmail,
  sanitizeInput,
  timingSafeMatch,
  enforceAuthRateLimit,
  getOtpLockState,
  recordOtpFailure,
  clearOtpFailures,
} from '@/lib/security';
import { readJsonBody } from '@/lib/read-json';

export async function POST(request) {
  try {
    const rate = await enforceAuthRateLimit(request, 'auth_verify_reset', 10, 60);
    if (rate.unavailable) {
      return NextResponse.json({ error: rate.error }, { status: 503 });
    }
    if (!rate.allowed) {
      return NextResponse.json({ error: `Too many verification attempts. Please wait ${rate.resetIn} seconds.` }, { status: 429 });
    }

    const parsed = await readJsonBody(request);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }
    const { email, otp } = parsed.body;
    const cleanEmail = sanitizeEmail(email);
    const cleanOtp = sanitizeInput(otp, 10);
    if (!cleanEmail || !cleanOtp) {
      return NextResponse.json({ error: 'Email and 6-digit verification code are required' }, { status: 400 });
    }

    const lock = await getOtpLockState('reset', cleanEmail);
    if (lock.unavailable) {
      return NextResponse.json({ error: lock.error }, { status: 503 });
    }
    if (lock.locked) {
      return NextResponse.json({ error: lock.error }, { status: 429 });
    }

    const storedResult = await redisGetSafe(`reset_otp:${cleanEmail}`);
    if (storedResult.unavailable) {
      return NextResponse.json({ error: 'Authentication is temporarily unavailable. Please try again shortly.' }, { status: 503 });
    }
    const stored = storedResult.value;

    if (!stored || !stored.otp) {
      return NextResponse.json(
        { error: 'Invalid or expired verification code. Please request a new code.' },
        { status: 400 }
      );
    }

    if (!timingSafeMatch(String(stored.otp).trim(), cleanOtp)) {
      const failure = await recordOtpFailure('reset', cleanEmail, `reset_otp:${cleanEmail}`);
      if (failure.unavailable) {
        return NextResponse.json({ error: failure.error }, { status: 503 });
      }
      return NextResponse.json(
        { error: failure.locked ? failure.error : 'Invalid verification code. Please check and try again.' },
        { status: failure.locked ? 429 : 400 }
      );
    }

    await clearOtpFailures('reset', cleanEmail);

    return NextResponse.json({
      success: true,
      message: 'Verification code confirmed successfully.',
    });
  } catch (err) {
    console.error('[Next.js Verify Reset OTP Error]:', err);
    return NextResponse.json({ error: 'Failed to verify reset code' }, { status: 500 });
  }
}
