import { NextResponse } from 'next/server';
import { connectToDatabase, User, isUserUnverified } from '@/lib/mongodb';
import { redisGetSafe, redisGetDel } from '@/lib/redis';
import {
  sanitizeEmail,
  sanitizeInput,
  timingSafeMatch,
  signAuthToken,
  isAuthConfigured,
  enforceAuthRateLimit,
  getOtpLockState,
  recordOtpFailure,
  clearOtpFailures,
} from '@/lib/security';
import { readJsonBody } from '@/lib/read-json';
import { attachSessionCookie, publicUserPayload } from '@/lib/session';

const GENERIC_OTP_ERROR = 'Invalid or expired verification code. Please request a new code.';

export async function POST(request) {
  try {
    if (!isAuthConfigured()) {
      return NextResponse.json({ error: 'Authentication is not configured on the server.' }, { status: 500 });
    }
    const rate = await enforceAuthRateLimit(request, 'auth_verify_signup', 10, 60);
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
      return NextResponse.json({ error: 'Email and verification code are required' }, { status: 400 });
    }

    const lock = await getOtpLockState('signup', cleanEmail);
    if (lock.unavailable) {
      return NextResponse.json({ error: lock.error }, { status: 503 });
    }
    if (lock.locked) {
      return NextResponse.json({ error: lock.error }, { status: 429 });
    }

    const pendingResult = await redisGetSafe(`signup_otp:${cleanEmail}`);
    if (pendingResult.unavailable) {
      return NextResponse.json({ error: 'Authentication is temporarily unavailable. Please try again shortly.' }, { status: 503 });
    }
    const pending = pendingResult.value;

    if (!pending || (pending.expiresAt && pending.expiresAt < Date.now())) {
      return NextResponse.json({ error: GENERIC_OTP_ERROR }, { status: 400 });
    }

    if (!timingSafeMatch(String(pending.otp).trim(), cleanOtp)) {
      const failure = await recordOtpFailure('signup', cleanEmail, `signup_otp:${cleanEmail}`);
      if (failure.unavailable) {
        return NextResponse.json({ error: failure.error }, { status: 503 });
      }
      return NextResponse.json(
        { error: failure.locked ? failure.error : GENERIC_OTP_ERROR },
        { status: failure.locked ? 429 : 400 }
      );
    }

    const consumed = await redisGetDel(`signup_otp:${cleanEmail}`);
    if (!consumed || String(consumed.otp).trim() !== String(pending.otp).trim()) {
      return NextResponse.json({ error: GENERIC_OTP_ERROR }, { status: 400 });
    }

    await clearOtpFailures('signup', cleanEmail);
    await connectToDatabase();

    let existingUser = null;
    if (consumed.existingUserId) {
      existingUser = await User.findById(consumed.existingUserId);
      if (!existingUser || String(existingUser.email).toLowerCase() !== cleanEmail) {
        return NextResponse.json({ error: GENERIC_OTP_ERROR }, { status: 400 });
      }
    } else {
      existingUser = await User.findOne({ email: cleanEmail });
    }

    const issueSession = (account, status = 200) => {
      const token = signAuthToken({
        userId: account._id.toString(),
        email: account.email,
        name: account.name,
        tokenVersion: account.tokenVersion || 0,
      });
      return attachSessionCookie(
        NextResponse.json(
          {
            success: true,
            message: 'Account verified successfully!',
            user: publicUserPayload(account),
          },
          { status }
        ),
        token
      );
    };

    if (existingUser) {
      if (!isUserUnverified(existingUser)) {
        return NextResponse.json({ error: GENERIC_OTP_ERROR }, { status: 400 });
      }
      existingUser.isVerified = true;
      await existingUser.save();
      return issueSession(existingUser);
    }

    try {
      const newUser = await User.create({
        name: consumed.name || cleanEmail.split('@')[0],
        email: cleanEmail,
        password: consumed.hashedPassword,
        avatar: '🎓',
        bio: '',
        grade: 'Student',
        provider: 'email',
        isVerified: true,
        savedBooks: [],
      });
      return issueSession(newUser, 201);
    } catch (err) {
      if (err?.code === 11000) {
        const raced = await User.findOne({ email: cleanEmail });
        if (raced && !isUserUnverified(raced)) {
          return issueSession(raced);
        }
        return NextResponse.json({ error: GENERIC_OTP_ERROR }, { status: 400 });
      }
      throw err;
    }
  } catch (err) {
    console.error('[Next.js Verify Signup OTP Error]:', err);
    return NextResponse.json({ error: 'Verification failed' }, { status: 500 });
  }
}
