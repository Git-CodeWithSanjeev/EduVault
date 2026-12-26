import { NextResponse } from 'next/server';
import { ensureRedisReady, getRedisStatus } from '@/lib/redis';

export async function GET() {
  await ensureRedisReady();
  const status = getRedisStatus();
  return NextResponse.json({ ready: Boolean(status?.ready) });
}
