import { NextResponse } from 'next/server';
import { redisGet, redisSet } from '@/lib/redis';
import { getAuthSession } from '@/lib/session';
import { readJsonBody } from '@/lib/read-json';
import { enforceAuthRateLimit, isSafeBookId } from '@/lib/security';

function asBoundedInt(value, { min = 0, max = 20000 } = {}) {
  const num = Number(value);
  if (!Number.isFinite(num)) return null;
  const rounded = Math.round(num);
  if (rounded < min || rounded > max) return null;
  return rounded;
}

async function enforceProgressRateLimit(request) {
  const rate = await enforceAuthRateLimit(request, 'pdf_progress', 30, 60);
  if (rate.unavailable) {
    return NextResponse.json({ error: rate.error }, { status: 503 });
  }
  if (!rate.allowed) {
    return NextResponse.json({ error: `Too many progress updates. Please wait ${rate.resetIn} seconds.` }, { status: 429 });
  }
  return null;
}

export async function POST(request) {
  const limited = await enforceProgressRateLimit(request);
  if (limited) return limited;
  const session = await getAuthSession(request);
  if (!session) {
    return NextResponse.json({ error: 'Sign in to save reading progress.' }, { status: 401 });
  }
  try {
    const parsed = await readJsonBody(request);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }
    const { bookId, page, totalPages, percentage, pageInChapter, chapterName } = parsed.body;
    if (!isSafeBookId(bookId)) {
      return NextResponse.json({ error: 'Missing bookId' }, { status: 400 });
    }
    const safePage = asBoundedInt(page, { min: 1, max: 5000 });
    const safeTotal = asBoundedInt(totalPages, { min: 1, max: 5000 });
    const safePercentage = asBoundedInt(percentage, { min: 0, max: 100 });
    const safePageInChapter = pageInChapter == null ? 1 : asBoundedInt(pageInChapter, { min: 1, max: 20000 });
    if (safePage == null || safeTotal == null || safePercentage == null || safePageInChapter == null) {
      return NextResponse.json({ error: 'Invalid reading progress values.' }, { status: 400 });
    }
    if (safePage > safeTotal) {
      return NextResponse.json({ error: 'Invalid reading progress values.' }, { status: 400 });
    }
    const key = `progress:${session.email}:${bookId}`;
    const payload = {
      page: safePage,
      totalPages: safeTotal,
      percentage: safePercentage,
      pageInChapter: safePageInChapter,
      chapterName: typeof chapterName === 'string' ? chapterName.slice(0, 180) : '',
      updatedAt: new Date().toISOString(),
    };
    const stored = await redisSet(key, payload, 86400 * 30);
    if (!stored) {
      return NextResponse.json({ error: 'Could not save reading progress.' }, { status: 503 });
    }
    return NextResponse.json({ success: true });
  } catch (e) {
    return NextResponse.json({ error: 'Could not save reading progress.' }, { status: 500 });
  }
}

export async function GET(request) {
  const limited = await enforceProgressRateLimit(request);
  if (limited) return limited;
  const session = await getAuthSession(request);
  if (!session) {
    return NextResponse.json({ error: 'Sign in to load reading progress.' }, { status: 401 });
  }
  try {
    const { searchParams } = new URL(request.url);
    const bookId = searchParams.get('bookId');
    if (!isSafeBookId(bookId)) {
      return NextResponse.json({ error: 'Missing bookId' }, { status: 400 });
    }
    const key = `progress:${session.email}:${bookId}`;
    const progress = await redisGet(key);
    return NextResponse.json({ success: true, progress: progress || null });
  } catch (e) {
    return NextResponse.json({ error: 'Could not load reading progress.' }, { status: 500 });
  }
}
