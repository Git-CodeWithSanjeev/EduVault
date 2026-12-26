import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { connectToDatabase, User } from '@/lib/mongodb';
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
      return NextResponse.json({ success: true, requireOtp: true, message: 'Verification code sent.' });
    }

    const { name, email, password } = body || {};
    const cleanName = sanitizeInput(name, 60);
    const cleanEmail = sanitizeEmail(email);
    const cleanPassword = sanitizeInput(password, 128);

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
    if (existingUser) {
      return NextResponse.json({ error: 'Unable to create this account. Please sign in or try a different email.' }, { status: 400 });
    }

    const otp = generateSecureOtp();
    const hashedPassword = await bcrypt.hash(cleanPassword, 10);

    const pendingData = {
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

    const mail = await sendSignupOtpEmail(cleanEmail, otp, cleanName);
    if (!mail?.sent) {
      return NextResponse.json({ error: 'Could not send the verification email. Please try again shortly.' }, { status: 503 });
    }
    await recordEmailSend(cleanEmail);

    return NextResponse.json({
      success: true,
      requireOtp: true,
      email: cleanEmail,
      message: `A 6-digit confirmation code has been sent to ${cleanEmail}. Please check your inbox.`,
    });
  } catch (err) {
    console.error('[Next.js Register Error]:', err);
    return NextResponse.json({ error: 'Registration failed' }, { status: 500 });
  }
}
