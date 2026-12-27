import { NextResponse } from 'next/server';
import { getAuthSession, publicUserPayload } from '@/lib/session';

export async function GET(request) {
  const session = await getAuthSession(request);
  if (!session?.user) {
    return NextResponse.json({ success: false, error: 'Sign in required.' }, { status: 401 });
  }
  return NextResponse.json({ success: true, user: publicUserPayload(session.user) });
}
