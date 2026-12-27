import { NextResponse } from 'next/server';
import { connectToDatabase, User } from '@/lib/mongodb';
import { ensureRedisReady, redisSet } from '@/lib/redis';
import { sendPasswordResetEmail } from '@/lib/email';
import { checkEmailCooldown, recordEmailSend, generateSecureOtp, enforceAuthRateLimit, clearOtpFailures, sanitizeEmail } from '@/lib/security';
import { readJsonBody } from '@/lib/read-json';

const GENERIC_RESET_MESSAGE = 'If an account exists for that email, a verification code has been sent.';

export async function POST(request) {
  try {
    const rate = await enforceAuthRateLimit(request, 'auth_forgot', 5, 60);
    if (rate.unavailable) {
      return NextResponse.json({ error: rate.error }, { status: 503 });
    }
    if (!rate.allowed) {
      return NextResponse.json({ error: `Too many password reset requests. Please wait ${rate.resetIn} seconds.` }, { status: 429 });
    }
    const parsed = await readJsonBody(request);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }
    const { email } = parsed.body;
    const cleanEmail = sanitizeEmail(email);
    if (!cleanEmail) {
      return NextResponse.json({ error: 'Please enter a valid email address' }, { status: 400 });
    }

    const cooldown = await checkEmailCooldown(cleanEmail);
    if (cooldown.unavailable) {
      return NextResponse.json({ error: cooldown.error }, { status: 503 });
    }
    if (!cooldown.allowed) {
      return NextResponse.json({ error: cooldown.error || 'Please wait before requesting another code.' }, { status: 429 });
    }

    await connectToDatabase();
    const user = await User.findOne({ email: cleanEmail });
    const canReset = Boolean(user && user.password);

    if (!canReset) {
      await recordEmailSend(cleanEmail);
      return NextResponse.json({
        success: true,
        message: GENERIC_RESET_MESSAGE,
      });
    }

    const otp = generateSecureOtp();
    await ensureRedisReady();
    const stored = await redisSet(`reset_otp:${cleanEmail}`, { otp, timestamp: Date.now() }, 600);
    if (!stored) {
      return NextResponse.json({ error: 'Could not start password reset. Please try again shortly.' }, { status: 503 });
    }
    await clearOtpFailures('reset', cleanEmail);

    const mail = await sendPasswordResetEmail(cleanEmail, otp);
    if (!mail?.sent) {
      return NextResponse.json({ error: 'Could not send the reset email. Please try again shortly.' }, { status: 503 });
    }
    await recordEmailSend(cleanEmail);

    return NextResponse.json({
      success: true,
      message: GENERIC_RESET_MESSAGE,
    });
  } catch (err) {
    console.error('[Next.js Forgot Password Error]:', err);
    return NextResponse.json({ error: 'Failed to process password reset request' }, { status: 500 });
  }
}
