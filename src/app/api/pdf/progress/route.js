import { NextResponse } from 'next/server';
import { redisGet, redisSet } from '@/lib/redis';
import { getAuthSession } from '@/lib/session';
import { readJsonBody } from '@/lib/read-json';

export async function POST(request) {
  const session = await getAuthSession(request);
  if (!session) {
    return NextResponse.json({ error: 'Sign in to save reading progress.' }, { status: 401 });
  }
  try {
    const parsed = await readJsonBody(request);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }
    const { bookId, page, totalPages, percentage } = parsed.body;
    if (!bookId) {
      return NextResponse.json({ error: 'Missing bookId' }, { status: 400 });
    }
    const key = `progress:${session.email}:${bookId}`;
    const payload = JSON.stringify({ page, totalPages, percentage, updatedAt: new Date().toISOString() });
    await redisSet(key, payload, 86400 * 30);
    return NextResponse.json({ success: true });
  } catch (e) {
    return NextResponse.json({ error: 'Could not save reading progress.' }, { status: 500 });
  }
}

export async function GET(request) {
  const session = await getAuthSession(request);
  if (!session) {
    return NextResponse.json({ error: 'Sign in to load reading progress.' }, { status: 401 });
  }
  try {
    const { searchParams } = new URL(request.url);
    const bookId = searchParams.get('bookId');
    if (!bookId) {
      return NextResponse.json({ error: 'Missing bookId' }, { status: 400 });
    }
    const key = `progress:${session.email}:${bookId}`;
    const progress = await redisGet(key);
    return NextResponse.json({ success: true, progress: progress || null });
  } catch (e) {
    return NextResponse.json({ error: 'Could not load reading progress.' }, { status: 500 });
  }
}
