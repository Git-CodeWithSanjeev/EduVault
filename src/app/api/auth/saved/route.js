import { NextResponse } from 'next/server';
import { getAuthSession } from '@/lib/session';
import { readJsonBody } from '@/lib/read-json';
import { enforceAuthRateLimit } from '@/lib/security';

function cleanIds(list) {
  if (!Array.isArray(list)) return [];
  return Array.from(new Set(list.filter((id) => typeof id === 'string' && id.length > 0 && id.length < 200))).slice(0, 500);
}

async function enforceSavedRateLimit(request) {
  const rate = await enforceAuthRateLimit(request, 'auth_saved', 30, 60);
  if (rate.unavailable) {
    return NextResponse.json({ success: false, error: rate.error }, { status: 503 });
  }
  if (!rate.allowed) {
    return NextResponse.json({ success: false, error: `Too many library updates. Please wait ${rate.resetIn} seconds.` }, { status: 429 });
  }
  return null;
}

export async function GET(request) {
  const limited = await enforceSavedRateLimit(request);
  if (limited) return limited;
  const session = await getAuthSession(request);
  if (!session) {
    return NextResponse.json({ success: false, error: 'Sign in to sync your library.' }, { status: 401 });
  }
  try {
    return NextResponse.json({ success: true, savedBooks: cleanIds(session.user.savedBooks) });
  } catch (err) {
    return NextResponse.json({ success: false, error: 'Could not load saved items.' }, { status: 500 });
  }
}

export async function PUT(request) {
  const limited = await enforceSavedRateLimit(request);
  if (limited) return limited;
  const session = await getAuthSession(request);
  if (!session) {
    return NextResponse.json({ success: false, error: 'Sign in to sync your library.' }, { status: 401 });
  }
  try {
    const parsed = await readJsonBody(request);
    if (!parsed.ok) {
      return NextResponse.json({ success: false, error: parsed.error }, { status: 400 });
    }
    const savedBooks = cleanIds(parsed.body?.savedBooks);
    session.user.savedBooks = savedBooks;
    await session.user.save();
    return NextResponse.json({ success: true, savedBooks: cleanIds(session.user.savedBooks) });
  } catch (err) {
    return NextResponse.json({ success: false, error: 'Could not save library.' }, { status: 500 });
  }
}
