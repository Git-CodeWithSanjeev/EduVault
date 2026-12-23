import { NextResponse } from 'next/server';
import { redisGet, redisSet } from '@/lib/redis';
import { verifyAuthToken } from '@/lib/security';

function getSession(request) {
  const authHeader = request.headers.get('authorization') || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const payload = verifyAuthToken(token);
  if (!payload?.email) return null;
  return payload;
}

export async function POST(request) {
  const session = getSession(request);
  if (!session) {
    return NextResponse.json({ error: 'Sign in to save reading progress.' }, { status: 401 });
  }
  try {
    const body = await request.json();
    const { bookId, page, totalPages, percentage } = body || {};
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
  const session = getSession(request);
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
