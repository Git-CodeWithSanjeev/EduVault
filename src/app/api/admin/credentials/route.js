import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin-auth';
import { connectMongo } from '@/lib/mongodb';
import { ensureRedisReady, getRedisStatus } from '@/lib/redis';

const PUBLIC_KEYS = [
  'SMTP_HOST',
  'SMTP_PORT',
  'EMAIL_FROM',
  'GOOGLE_CLIENT_ID',
  'NEXT_PUBLIC_GOOGLE_CLIENT_ID',
  'NEXT_PUBLIC_R2_PUBLIC_URL',
  'NEXT_PUBLIC_SITE_URL',
  'R2_BUCKET_NAME',
];

const TRACKED_KEYS = [
  'SESSION_SECRET',
  'ADMIN_USERNAME',
  'ADMIN_PASSWORD',
  'MONGODB_URI',
  'REDIS_URL',
  'SMTP_HOST',
  'SMTP_PORT',
  'SMTP_USER',
  'SMTP_PASS',
  'EMAIL_FROM',
  'CONTACT_TO',
  'GOOGLE_CLIENT_ID',
  'NEXT_PUBLIC_GOOGLE_CLIENT_ID',
  'GOOGLE_CLIENT_SECRET',
  'YOUTUBE_API_KEY',
  'R2_ACCOUNT_ID',
  'R2_ACCESS_KEY_ID',
  'R2_SECRET_ACCESS_KEY',
  'R2_BUCKET_NAME',
  'NEXT_PUBLIC_R2_PUBLIC_URL',
  'NEXT_PUBLIC_SITE_URL',
];

function envValue(key) {
  const value = process.env[key];
  return typeof value === 'string' ? value.trim() : '';
}

export async function GET(request) {
  const unauthorized = await requireAdmin(request);
  if (unauthorized) return unauthorized;

  try {
    const configured = {};
    const config = {};

    for (const key of TRACKED_KEYS) {
      configured[key] = Boolean(envValue(key));
    }
    configured.REDIS_URL = Boolean(
      envValue('REDIS_URL') || (envValue('UPSTASH_REDIS_REST_URL') && envValue('UPSTASH_REDIS_REST_TOKEN'))
    );

    for (const key of PUBLIC_KEYS) {
      config[key] = envValue(key);
    }

    let isDbConnected = false;
    try {
      const conn = await connectMongo();
      isDbConnected = Boolean((conn?.connection?.readyState ?? conn?.readyState) === 1);
    } catch {
      isDbConnected = false;
    }

    await ensureRedisReady();
    const redis = getRedisStatus();

    return NextResponse.json({
      success: true,
      writable: false,
      message: 'Secrets are managed through host environment variables. This API never returns plaintext credentials.',
      config,
      configured,
      system: {
        nodeVersion: process.version,
        platform: process.platform,
        dbConnected: isDbConnected,
        redisReady: Boolean(redis?.ready),
      },
    });
  } catch (err) {
    console.error('[Admin Credentials Error]:', err);
    return NextResponse.json({ error: 'Failed to read configuration status' }, { status: 500 });
  }
}

export async function POST(request) {
  const unauthorized = await requireAdmin(request);
  if (unauthorized) return unauthorized;

  return NextResponse.json(
    {
      success: false,
      error: 'Environment variables cannot be changed over HTTP. Set them in the host dashboard or local .env file.',
    },
    { status: 405 }
  );
}
