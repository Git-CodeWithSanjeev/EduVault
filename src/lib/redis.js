/**
 * EduVault Redis Cache Service
 * - Shared OTPs, rate limits, lockout, and reading progress
 * - Redis is required. Auth, OTP, and rate limits fail closed with 503 when Redis is unavailable.
 */

import Redis from 'ioredis';
import fs from 'fs';

function stripEnvValue(value) {
  return String(value || '').trim().replace(/^['"]|['"]$/g, '');
}

if ((!process.env.REDIS_URL || !process.env.UPSTASH_REDIS_REST_URL) && fs.existsSync('.env')) {
  try {
    const envContent = fs.readFileSync('.env', 'utf-8');
    for (const line of envContent.split('\n')) {
      const trimmed = line.trim();
      if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
        const [key, ...vals] = trimmed.split('=');
        const envKey = key.trim();
        if (!process.env[envKey]) {
          process.env[envKey] = stripEnvValue(vals.join('='));
        }
      }
    }
  } catch (e) {}
}

function resolveRedisUrl() {
  const rawUrl = stripEnvValue(process.env.REDIS_URL);
  if (rawUrl) {
    if (rawUrl.includes('upstash.io') && rawUrl.startsWith('redis://')) {
      return rawUrl.replace('redis://', 'rediss://');
    }
    return rawUrl;
  }

  const restUrl = stripEnvValue(process.env.UPSTASH_REDIS_REST_URL);
  const restToken = stripEnvValue(process.env.UPSTASH_REDIS_REST_TOKEN);
  if (!restUrl || !restToken) return '';
  try {
    const host = new URL(restUrl).hostname;
    if (!host) return '';
    return `rediss://default:${encodeURIComponent(restToken)}@${host}:6379`;
  } catch {
    return '';
  }
}

const REDIS_URL = resolveRedisUrl();

let redisClient = null;
let isRedisReady = false;
let isConnecting = false;
let connectPromise = null;

function maskRedisUrl(url) {
  return String(url || '').replace(/:[^:@]+@/, ':***@');
}

function resetRedisClient() {
  const current = redisClient;
  redisClient = null;
  isRedisReady = false;
  isConnecting = false;
  connectPromise = null;
  if (current) {
    try {
      current.removeAllListeners();
      current.disconnect();
    } catch {}
  }
}

export function getRedisClient() {
  if (!REDIS_URL) return null;
  if (redisClient) return redisClient;

  try {
    const options = {
      lazyConnect: true,
      maxRetriesPerRequest: 1,
      retryStrategy(times) {
        if (times > 3) return null;
        return Math.min(times * 500, 2000);
      },
      enableOfflineQueue: false,
      connectTimeout: 4000,
    };

    if (REDIS_URL.startsWith('rediss://') || REDIS_URL.includes('upstash.io')) {
      options.tls = { rejectUnauthorized: true };
    }

    redisClient = new Redis(REDIS_URL, options);

    redisClient.on('connect', () => {
      isRedisReady = true;
      isConnecting = false;
      console.log(`🚀 [Redis] Connected successfully to Redis store: ${maskRedisUrl(REDIS_URL)}`);
    });

    redisClient.on('ready', () => {
      isRedisReady = true;
      isConnecting = false;
    });

    redisClient.on('end', () => {
      isRedisReady = false;
      isConnecting = false;
    });

    redisClient.on('error', (err) => {
      isRedisReady = false;
      if (err.code !== 'ECONNREFUSED') {
        console.warn(`⚠️  [Redis Info] ${err.message}`);
      }
    });
  } catch (e) {
    resetRedisClient();
  }

  return redisClient;
}

async function connectRedis() {
  const client = getRedisClient();
  if (!client) return false;
  if (isRedisReady && client.status === 'ready') return true;
  if (connectPromise) return connectPromise;

  isConnecting = true;
  connectPromise = client
    .connect()
    .then(() => {
      isRedisReady = client.status === 'ready' || client.status === 'connect';
      return isRedisReady;
    })
    .catch(() => {
      isRedisReady = false;
      return false;
    })
    .finally(() => {
      isConnecting = false;
      connectPromise = null;
    });

  return connectPromise;
}

export async function redisGet(key) {
  const ready = await ensureRedisReady();
  const client = getRedisClient();
  if (!ready || !client) return null;
  try {
    const raw = await client.get(key);
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return raw;
    }
  } catch (e) {
    return null;
  }
}

export async function redisSet(key, value, ttlSeconds = 3600) {
  const ready = await ensureRedisReady();
  const client = getRedisClient();
  if (!ready || !client) return false;
  try {
    const data = typeof value === 'object' ? JSON.stringify(value) : String(value);
    if (ttlSeconds > 0) {
      await client.set(key, data, 'EX', ttlSeconds);
    } else {
      await client.set(key, data);
    }
    return true;
  } catch (e) {
    return false;
  }
}

export async function redisDel(key) {
  const ready = await ensureRedisReady();
  const client = getRedisClient();
  if (!ready || !client) return false;
  try {
    await client.del(key);
    return true;
  } catch (e) {
    return false;
  }
}

export async function redisDeleteByPrefix(prefix) {
  const ready = await ensureRedisReady();
  const client = getRedisClient();
  if (!ready || !client || !prefix) return false;
  try {
    let cursor = '0';
    do {
      const [next, keys] = await client.scan(cursor, 'MATCH', `${prefix}*`, 'COUNT', 100);
      cursor = String(next);
      if (keys.length) await client.del(...keys);
    } while (cursor !== '0');
    return true;
  } catch (e) {
    return false;
  }
}

const INCR_EXPIRE_LUA = `
local current = redis.call('INCR', KEYS[1])
if current == 1 then
  redis.call('EXPIRE', KEYS[1], ARGV[1])
end
return current
`;

async function incrWithExpire(client, key, ttlSeconds) {
  const ttl = Math.max(1, Number(ttlSeconds) || 1);
  const current = await client.eval(INCR_EXPIRE_LUA, 1, key, String(ttl));
  return Number(current);
}

export async function redisRateLimit(ipKey, limit = 60, windowSeconds = 60) {
  const ready = await ensureRedisReady();
  const client = getRedisClient();
  if (!ready || !client) return null;
  try {
    const key = `ratelimit:${ipKey}`;
    const current = await incrWithExpire(client, key, windowSeconds);
    const remaining = Math.max(0, limit - current);
    return {
      allowed: current <= limit,
      current,
      remaining,
      usedRedis: true,
    };
  } catch (e) {
    return null;
  }
}

export async function redisIncrWithExpire(key, ttlSeconds = 900) {
  const ready = await ensureRedisReady();
  const client = getRedisClient();
  if (!ready || !client) return null;
  try {
    return await incrWithExpire(client, key, ttlSeconds);
  } catch (e) {
    return null;
  }
}

export async function ensureRedisReady(timeoutMs = 2500) {
  if (!REDIS_URL) return false;
  if (isRedisReady) return true;

  let timer = null;
  try {
    const connected = await Promise.race([
      connectRedis(),
      new Promise((resolve) => {
        timer = setTimeout(() => resolve(false), timeoutMs);
      }),
    ]);
    if (!connected) return false;
    return Boolean(isRedisReady);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export function getRedisStatus() {
  return {
    ready: Boolean(REDIS_URL) && isRedisReady,
    configured: Boolean(REDIS_URL),
  };
}

export default {
  getRedisClient,
  redisGet,
  redisSet,
  redisDel,
  redisRateLimit,
  redisIncrWithExpire,
  ensureRedisReady,
  getRedisStatus,
};
