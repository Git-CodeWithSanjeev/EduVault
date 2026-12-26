import { NextResponse } from 'next/server';
import { redisGet, redisSet } from '@/lib/redis';
import { connectToDatabase, User } from '@/lib/mongodb';
import { sendSignupOtpEmail } from '@/lib/email';
import {
  sanitizeEmail,
  checkEmailCooldown,
  recordEmailSend,
  generateSecureOtp,
  enforceAuthRateLimit,
  clearOtpFailures,
} from '@/lib/security';
import { readJsonBody } from '@/lib/read-json';

export async function POST(request) {
  try {
    const rate = await enforceAuthRateLimit(request, 'auth_resend_otp', 5, 60);
    if (rate.unavailable) {
      return NextResponse.json({ error: rate.error }, { status: 503 });
    }
    if (!rate.allowed) {
      return NextResponse.json({ error: `Too many verification requests. Please wait ${rate.resetIn} seconds.` }, { status: 429 });
    }
    const parsed = await readJsonBody(request);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }
    const { email } = parsed.body;
    const cleanEmail = sanitizeEmail(email);
    if (!cleanEmail) {
      return NextResponse.json({ error: 'Valid email is required' }, { status: 400 });
    }

    const cooldown = await checkEmailCooldown(cleanEmail);
    if (cooldown.unavailable) {
      return NextResponse.json({ error: cooldown.error }, { status: 503 });
    }
    if (!cooldown.allowed) {
      return NextResponse.json({ error: cooldown.error }, { status: 429 });
    }

    let pending = await redisGet(`signup_otp:${cleanEmail}`);

    if (!pending) {
      await connectToDatabase();
      const existingUser = await User.findOne({ email: cleanEmail });
      if (!existingUser || existingUser.isVerified !== false) {
        return NextResponse.json({ error: 'No pending registration found. Please sign up again.' }, { status: 400 });
      }
      pending = {
        existingUserId: existingUser._id.toString(),
        email: cleanEmail,
        name: existingUser.name,
      };
    }

    const newOtp = generateSecureOtp();
    pending.otp = newOtp;
    pending.expiresAt = Date.now() + 600000;

    const stored = await redisSet(`signup_otp:${cleanEmail}`, pending, 600);
    if (!stored) {
      return NextResponse.json({ error: 'Could not refresh the verification code. Please try again shortly.' }, { status: 503 });
    }
    await clearOtpFailures('signup', cleanEmail);

    const mail = await sendSignupOtpEmail(cleanEmail, newOtp, pending.name);
    if (!mail?.sent) {
      return NextResponse.json({ error: 'Could not send the verification email. Please try again shortly.' }, { status: 503 });
    }
    await recordEmailSend(cleanEmail);

    return NextResponse.json({
      success: true,
      message: `A new 6-digit confirmation code has been sent to ${cleanEmail}.`,
    });
  } catch (err) {
    console.error('[Next.js Resend Signup OTP Error]:', err);
    return NextResponse.json({ error: 'Failed to resend verification code' }, { status: 500 });
  }
}
