import { NextResponse } from 'next/server';
import { connectToDatabase, User } from '@/lib/mongodb';
import { redisGet, redisDel } from '@/lib/redis';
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
    if (lock.locked) {
      return NextResponse.json({ error: lock.error }, { status: 429 });
    }

    const pending = await redisGet(`signup_otp:${cleanEmail}`);

    if (!pending || (pending.expiresAt && pending.expiresAt < Date.now())) {
      return NextResponse.json({ error: 'Verification code has expired. Please sign up again.' }, { status: 400 });
    }

    if (!timingSafeMatch(String(pending.otp).trim(), cleanOtp)) {
      const failure = await recordOtpFailure('signup', cleanEmail, `signup_otp:${cleanEmail}`);
      return NextResponse.json(
        { error: failure.locked ? failure.error : 'Invalid verification code. Please check your email and try again.' },
        { status: failure.locked ? 429 : 400 }
      );
    }

    await clearOtpFailures('signup', cleanEmail);

    await connectToDatabase();
    const newUser = await User.create({
      name: pending.name || cleanEmail.split('@')[0],
      email: cleanEmail,
      password: pending.hashedPassword,
      avatar: '🎓',
      bio: '',
      grade: 'Student',
      provider: 'email',
      isVerified: true,
      savedBooks: [],
    });

    await redisDel(`signup_otp:${cleanEmail}`);

    const token = signAuthToken({
      userId: newUser._id.toString(),
      email: newUser.email,
      name: newUser.name,
      tokenVersion: newUser.tokenVersion || 0,
    });

    return NextResponse.json(
      {
        success: true,
        token,
        message: 'Account verified successfully!',
        user: {
          id: newUser._id.toString(),
          name: newUser.name,
          email: newUser.email,
          avatar: newUser.avatar,
          bio: newUser.bio || '',
          grade: newUser.grade || 'Student',
          provider: 'email',
          isVerified: true,
          savedBooks: newUser.savedBooks || [],
          joinedDate: newUser.createdAt
            ? new Date(newUser.createdAt).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })
            : 'Recently',
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error('[Next.js Verify Signup OTP Error]:', err);
    return NextResponse.json({ error: 'Verification failed' }, { status: 500 });
  }
}
