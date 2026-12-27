import { NextResponse } from 'next/server';
import { redisGetSafe, redisSet } from '@/lib/redis';
import { connectToDatabase, User, isUserUnverified } from '@/lib/mongodb';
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

const GENERIC_RESEND_MESSAGE = 'If a verification code can be sent, it is on its way. Please check your inbox.';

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

    const pendingResult = await redisGetSafe(`signup_otp:${cleanEmail}`);
    if (pendingResult.unavailable) {
      return NextResponse.json({ error: 'Authentication is temporarily unavailable. Please try again shortly.' }, { status: 503 });
    }
    let pending = pendingResult.value;

    if (!pending) {
      await connectToDatabase();
      const existingUser = await User.findOne({ email: cleanEmail });
      if (existingUser && isUserUnverified(existingUser)) {
        pending = {
          existingUserId: existingUser._id.toString(),
          email: cleanEmail,
          name: existingUser.name,
        };
      }
    }

    if (!pending) {
      await recordEmailSend(cleanEmail);
      return NextResponse.json({
        success: true,
        message: GENERIC_RESEND_MESSAGE,
      });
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
    await recordEmailSend(cleanEmail);
    if (!mail?.sent) {
      return NextResponse.json({ error: 'Could not send the verification email. Please try again shortly.' }, { status: 503 });
    }

    return NextResponse.json({
      success: true,
      message: GENERIC_RESEND_MESSAGE,
    });
  } catch (err) {
    console.error('[Next.js Resend Signup OTP Error]:', err);
    return NextResponse.json({ error: 'Failed to resend verification code' }, { status: 500 });
  }
}
