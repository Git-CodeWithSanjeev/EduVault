import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin-auth';
import { ensureRedisReady, redisGet, redisSet, redisDel, getRedisStatus } from '@/lib/redis';

export async function POST(request) {
  const unauthorized = await requireAdmin(request);
  if (unauthorized) return unauthorized;

  const startTime = Date.now();
  try {
    const ready = await ensureRedisReady();
    if (!ready) {
      return NextResponse.json({
        success: false,
        error: 'Redis is not connected. Check REDIS_URL and restart the server.',
        latencyMs: Date.now() - startTime,
        status: { ready: false },
      });
    }

    const testKey = `admin_ping_${Date.now()}`;
    const stored = await redisSet(testKey, { test: true }, 10);
    const result = await redisGet(testKey);
    await redisDel(testKey);

    if (!stored || !result?.test) {
      return NextResponse.json({
        success: false,
        error: 'Redis connected, but the read/write test failed.',
        latencyMs: Date.now() - startTime,
        status: { ready: Boolean(getRedisStatus()?.ready) },
      });
    }

    const duration = Date.now() - startTime;
    return NextResponse.json({
      success: true,
      latencyMs: duration,
      status: { ready: true },
      message: `Redis responded successfully in ${duration}ms!`,
    });
  } catch (err) {
    console.error('[Admin Redis Test Error]:', err);
    return NextResponse.json(
      {
        success: false,
        error: 'Redis test failed',
        latencyMs: Date.now() - startTime,
      },
      { status: 200 }
    );
  }
}
