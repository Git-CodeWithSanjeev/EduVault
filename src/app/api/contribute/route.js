import { NextResponse } from 'next/server';
import { sendOwnerNoticeEmail } from '@/lib/email';
import { enforceAuthRateLimit, sanitizeEmail, sanitizeInput } from '@/lib/security';
import { readJsonBody } from '@/lib/read-json';

export async function POST(request) {
  try {
    const rate = await enforceAuthRateLimit(request, 'contribute', 5, 60);
    if (rate.unavailable) {
      return NextResponse.json({ error: rate.error }, { status: 503 });
    }
    if (!rate.allowed) {
      return NextResponse.json({ error: `Too many submissions. Please wait ${rate.resetIn} seconds.` }, { status: 429 });
    }

    const parsed = await readJsonBody(request);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }
    const body = parsed.body;
    const type = body?.type === 'copyright' ? 'copyright' : 'contribute';
    const email = sanitizeEmail(body?.email);
    const title = sanitizeInput(body?.title, 180);
    const details = sanitizeInput(body?.details, 2000);
    const confirmed = Boolean(body?.confirmed);

    if (!email || !title || !details) {
      return NextResponse.json({ error: 'Email, title, and details are required.' }, { status: 400 });
    }
    if (type === 'contribute' && !confirmed) {
      return NextResponse.json({ error: 'Please confirm ownership or permission to share this material.' }, { status: 400 });
    }

    const mail = await sendOwnerNoticeEmail({ type, fromEmail: email, title, details });
    if (!mail?.sent) {
      return NextResponse.json(
        { error: 'Could not submit right now. Email delivery is not configured or failed.' },
        { status: 503 }
      );
    }

    return NextResponse.json({
      success: true,
      message: type === 'copyright'
        ? 'Thank you. Your rights concern has been sent for review.'
        : 'Submission received. We will review the license and details before indexing.',
    });
  } catch (err) {
    console.error('[Contribute Error]:', err);
    return NextResponse.json({ error: 'Could not submit right now.' }, { status: 500 });
  }
}
