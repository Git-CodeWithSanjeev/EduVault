import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { connectToDatabase, User } from '@/lib/mongodb';
import {
  checkHoneypot,
  sanitizeEmail,
  sanitizeInput,
  checkAccountLockout,
  recordFailedLogin,
  clearFailedLogins,
  signAuthToken,
  isAuthConfigured,
  enforceAuthRateLimit,
} from '@/lib/security';
import { readJsonBody } from '@/lib/read-json';

export async function POST(request) {
  try {
    if (!isAuthConfigured()) {
      return NextResponse.json({ error: 'Authentication is not configured on the server.' }, { status: 500 });
    }
    const rate = await enforceAuthRateLimit(request, 'auth_login', 10, 60);
    if (rate.unavailable) {
      return NextResponse.json({ error: rate.error }, { status: 503 });
    }
    if (!rate.allowed) {
      return NextResponse.json({ error: `Too many login attempts. Please wait ${rate.resetIn} seconds.` }, { status: 429 });
    }
    const parsed = await readJsonBody(request);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }
    const body = parsed.body;
    if (checkHoneypot(body)) {
      return NextResponse.json({ error: 'Invalid email or password' }, { status: 401 });
    }

    const { email, password } = body || {};
    const cleanEmail = sanitizeEmail(email);
    const cleanPassword = sanitizeInput(password, 128);

    if (!cleanEmail || !cleanPassword) {
      return NextResponse.json({ error: 'Email and password are required' }, { status: 400 });
    }

    const lockout = await checkAccountLockout(cleanEmail);
    if (lockout.unavailable) {
      return NextResponse.json({ error: lockout.error }, { status: 503 });
    }
    if (lockout.locked) {
      return NextResponse.json({ error: lockout.error }, { status: 423 });
    }

    await connectToDatabase();
    const user = await User.findOne({ email: cleanEmail });

    if (!user || (user.provider === 'google' && !user.password)) {
      const recorded = await recordFailedLogin(cleanEmail);
      if (recorded?.unavailable) {
        return NextResponse.json({ error: recorded.error }, { status: 503 });
      }
      return NextResponse.json({ error: 'Invalid email or password' }, { status: 401 });
    }

    const isMatch = await bcrypt.compare(cleanPassword, user.password || '');
    if (!isMatch) {
      const recorded = await recordFailedLogin(cleanEmail);
      if (recorded?.unavailable) {
        return NextResponse.json({ error: recorded.error }, { status: 503 });
      }
      return NextResponse.json({ error: 'Invalid email or password' }, { status: 401 });
    }

    const cleared = await clearFailedLogins(cleanEmail);
    if (cleared?.unavailable) {
      return NextResponse.json({ error: cleared.error }, { status: 503 });
    }

    user.lastLogin = new Date();
    await user.save();

    const token = signAuthToken({
      userId: user._id.toString(),
      email: user.email,
      name: user.name,
      tokenVersion: user.tokenVersion || 0,
    });

    return NextResponse.json({
      success: true,
      token,
      user: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        avatar: user.avatar || '🎓',
        bio: user.bio || '',
        grade: user.grade || 'Student',
        provider: user.provider || 'email',
        isVerified: true,
        savedBooks: user.savedBooks || [],
        joinedDate: user.createdAt
          ? new Date(user.createdAt).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })
          : 'Recently',
      },
    });
  } catch (err) {
    console.error('[Next.js Login Error]:', err);
    return NextResponse.json({ error: 'Login failed' }, { status: 500 });
  }
}
