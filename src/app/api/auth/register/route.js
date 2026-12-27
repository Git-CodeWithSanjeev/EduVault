import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { connectToDatabase, User, isUserUnverified } from '@/lib/mongodb';
import { ensureRedisReady, redisSet } from '@/lib/redis';
import { sendSignupOtpEmail } from '@/lib/email';
import {
  checkHoneypot,
  sanitizeInput,
  sanitizeEmail,
  validatePasswordStrength,
  checkEmailCooldown,
  recordEmailSend,
  generateSecureOtp,
  enforceAuthRateLimit,
  clearOtpFailures,
} from '@/lib/security';
import { readJsonBody } from '@/lib/read-json';

const GENERIC_REGISTER_MESSAGE = 'If this email can be used, a verification code has been sent. Please check your inbox.';

export async function POST(request) {
  try {
    const rate = await enforceAuthRateLimit(request, 'auth_register', 5, 60);
    if (rate.unavailable) {
      return NextResponse.json({ error: rate.error }, { status: 503 });
    }
    if (!rate.allowed) {
      return NextResponse.json({ error: `Too many registration attempts. Please wait ${rate.resetIn} seconds.` }, { status: 429 });
    }
    const parsed = await readJsonBody(request);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }
    const body = parsed.body;
    if (checkHoneypot(body)) {
      return NextResponse.json({ success: true, requireOtp: true, message: GENERIC_REGISTER_MESSAGE });
    }

    const { name, email, password } = body || {};
    const cleanName = sanitizeInput(name, 60);
    const cleanEmail = sanitizeEmail(email);
    const cleanPassword = sanitizeInput(String(password || '').trim(), 128);

    if (!cleanEmail || !cleanPassword) {
      return NextResponse.json({ error: 'Email and password are required' }, { status: 400 });
    }
    if (cleanName.length < 2) {
      return NextResponse.json({ error: 'Full Name must be at least 2 characters' }, { status: 400 });
    }

    const pwValidation = validatePasswordStrength(cleanPassword);
    if (!pwValidation.valid) {
      return NextResponse.json({ error: pwValidation.error }, { status: 400 });
    }

    const cooldown = await checkEmailCooldown(cleanEmail);
    if (cooldown.unavailable) {
      return NextResponse.json({ error: cooldown.error }, { status: 503 });
    }
    if (!cooldown.allowed) {
      return NextResponse.json({ error: cooldown.error }, { status: 429 });
    }

    await connectToDatabase();
    const existingUser = await User.findOne({ email: cleanEmail });

    if (existingUser && !isUserUnverified(existingUser)) {
      await recordEmailSend(cleanEmail);
      return NextResponse.json({
        success: true,
        requireOtp: true,
        email: cleanEmail,
        message: GENERIC_REGISTER_MESSAGE,
      });
    }

    const otp = generateSecureOtp();
    const hashedPassword = existingUser?.password || (await bcrypt.hash(cleanPassword, 10));

    const pendingData = existingUser
      ? {
          existingUserId: existingUser._id.toString(),
          name: existingUser.name,
          email: cleanEmail,
          otp,
          expiresAt: Date.now() + 600000,
        }
      : {
          name: cleanName,
          email: cleanEmail,
          hashedPassword,
          otp,
          expiresAt: Date.now() + 600000,
        };

    await ensureRedisReady();
    const stored = await redisSet(`signup_otp:${cleanEmail}`, pendingData, 600);
    if (!stored) {
      return NextResponse.json({ error: 'Could not start registration. Please try again shortly.' }, { status: 503 });
    }
    await clearOtpFailures('signup', cleanEmail);

    const mail = await sendSignupOtpEmail(cleanEmail, otp, pendingData.name);
    await recordEmailSend(cleanEmail);
    if (!mail?.sent) {
      return NextResponse.json({ error: 'Could not send the verification email. Please try again shortly.' }, { status: 503 });
    }

    return NextResponse.json({
      success: true,
      requireOtp: true,
      email: cleanEmail,
      message: GENERIC_REGISTER_MESSAGE,
    });
  } catch (err) {
    console.error('[Next.js Register Error]:', err);
    return NextResponse.json({ error: 'Registration failed' }, { status: 500 });
  }
}
