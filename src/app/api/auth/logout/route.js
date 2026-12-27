import { NextResponse } from 'next/server';
import { clearSessionCookie, isSameOriginRequest } from '@/lib/session';

export async function POST(request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
  }
  const response = NextResponse.json({ success: true });
  return clearSessionCookie(response);
}
