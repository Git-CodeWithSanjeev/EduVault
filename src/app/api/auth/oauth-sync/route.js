import { NextResponse } from 'next/server';

export async function POST() {
  return NextResponse.json(
    { success: false, error: 'This sign-in endpoint is no longer available. Use Google sign-in.' },
    { status: 410 }
  );
}
