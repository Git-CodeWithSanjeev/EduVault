import { NextResponse } from 'next/server';
import { timingSafeMatch, signAdminToken, isAdminAuthConfigured, getAdminUsername, getAdminPassword, enforceAuthRateLimit } from '@/lib/security';
import { readJsonBody } from '@/lib/read-json';

export async function POST(request) {
  try {
    const rateCheck = await enforceAuthRateLimit(request, 'admin_login', 6, 60);
    if (rateCheck.unavailable) {
      return NextResponse.json({ error: rateCheck.error }, { status: 503 });
    }
    if (!rateCheck.allowed) {
      return NextResponse.json(
        { error: `Too many admin login attempts. Please wait ${rateCheck.resetIn} seconds.` },
        { status: 429 }
      );
    }

    if (!isAdminAuthConfigured()) {
      return NextResponse.json(
        { error: 'Admin authentication is not configured on the server.' },
        { status: 500 }
      );
    }

    const parsed = await readJsonBody(request);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }
    const { username, password } = parsed.body;
    const expectedUser = getAdminUsername();
    const expectedPass = getAdminPassword();

    if (
      timingSafeMatch(String(username || '').trim(), expectedUser) &&
      timingSafeMatch(String(password || '').trim(), expectedPass)
    ) {
      const token = signAdminToken();
      return NextResponse.json({
        success: true,
        message: 'Admin authenticated successfully',
        token,
      });
    }

    return NextResponse.json(
      {
        success: false,
        error: 'Invalid Admin ID or Password. Please try again.',
      },
      { status: 401 }
    );
  } catch (err) {
    console.error('[Admin Login Error]:', err);
    return NextResponse.json({ error: 'Admin login failed' }, { status: 500 });
  }
}
