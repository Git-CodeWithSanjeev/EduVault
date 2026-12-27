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

function restConfig() {
  const url = stripEnvValue(process.env.UPSTASH_REDIS_REST_URL).replace(/\/$/, '');
  const token = stripEnvValue(process.env.UPSTASH_REDIS_REST_TOKEN);
  if (!url || !token) return null;
  return { url, token };
}

function resolveRedisUrl() {
  const rawUrl = stripEnvValue(process.env.REDIS_URL);
  if (rawUrl) {
    if (rawUrl.includes('upstash.io') && rawUrl.startsWith('redis://')) {
      return rawUrl.replace('redis://', 'rediss://');
    }
    return rawUrl;
  }

  const rest = restConfig();
  if (!rest) return '';
  try {
    const host = new URL(rest.url).hostname;
    if (!host) return '';
    return `rediss://default:${encodeURIComponent(rest.token)}@${host}:6379`;
  } catch {
    return '';
  }
}

const REDIS_URL = resolveRedisUrl();

let redisClient = null;
let isRedisReady = false;
let isRestReady = false;
let isConnecting = false;
let connectPromise = null;
let restPingPromise = null;

function maskRedisUrl(url) {
  return String(url || '').replace(/:[^:@]+@/, ':***@');
}

function tcpIsReady() {
  return Boolean(redisClient && redisClient.status === 'ready' && isRedisReady);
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

async function restCommand(args, timeoutMs = 3500) {
  const rest = restConfig();
  if (!rest) throw new Error('REST unavailable');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(rest.url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${rest.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(args),
      cache: 'no-store',
      signal: controller.signal,
    });
    if (!res.ok) throw new Error('REST request failed');
    const payload = await res.json();
    if (payload?.error) throw new Error('REST command failed');
    return payload?.result;
  } finally {
    clearTimeout(timer);
  }
}

async function pingRest(timeoutMs = 3500) {
  if (!restConfig()) {
    isRestReady = false;
    return false;
  }
  if (isRestReady) return true;
  if (restPingPromise) return restPingPromise;

  restPingPromise = restCommand(['PING'], timeoutMs)
    .then((result) => {
      isRestReady = String(result || '').toUpperCase() === 'PONG';
      return isRestReady;
    })
    .catch(() => {
      isRestReady = false;
      return false;
    })
    .finally(() => {
      restPingPromise = null;
    });

  return restPingPromise;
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
      isConnecting = false;
      console.log(`[Redis] TCP socket connected: ${maskRedisUrl(REDIS_URL)}`);
    });

    redisClient.on('ready', () => {
      isRedisReady = true;
      isConnecting = false;
    });

    const markDown = () => {
      isRedisReady = false;
      isConnecting = false;
    };

    redisClient.on('end', markDown);
    redisClient.on('close', markDown);

    redisClient.on('error', (err) => {
      isRedisReady = false;
      if (err.code !== 'ECONNREFUSED') {
        console.warn(`[Redis Info] ${err.message}`);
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
  if (tcpIsReady()) return true;
  if (connectPromise) return connectPromise;

  isConnecting = true;
  connectPromise = (async () => {
    try {
      if (client.status === 'wait' || client.status === 'end' || client.status === 'close') {
        await client.connect();
      }
      if (client.status !== 'ready') {
        await new Promise((resolve, reject) => {
          const timer = setTimeout(() => reject(new Error('Redis ready timeout')), 4000);
          const onReady = () => {
            clearTimeout(timer);
            client.off('error', onError);
            resolve();
          };
          const onError = (err) => {
            clearTimeout(timer);
            client.off('ready', onReady);
            reject(err);
          };
          client.once('ready', onReady);
          client.once('error', onError);
        });
      }
      isRedisReady = client.status === 'ready';
      return isRedisReady;
    } catch {
      isRedisReady = false;
      return false;
    } finally {
      isConnecting = false;
      connectPromise = null;
    }
  })();

  return connectPromise;
}

async function withTcpRetry(operation) {
  const run = async () => {
    const ready = await connectRedis();
    const client = getRedisClient();
    if (!ready || !client || client.status !== 'ready') {
      throw new Error('TCP unavailable');
    }
    return operation(client);
  };

  try {
    return await run();
  } catch {
    resetRedisClient();
    return run();
  }
}

function preferRest() {
  return Boolean(restConfig()) && (Boolean(process.env.VERCEL) || !tcpIsReady());
}

async function withRedisStore(tcpFn, restFn) {
  const restAvailable = Boolean(restConfig());

  if (preferRest() && restAvailable) {
    try {
      const result = await restFn();
      isRestReady = true;
      return result;
    } catch {
      isRestReady = false;
    }
  }

  if (REDIS_URL) {
    try {
      return await withTcpRetry(tcpFn);
    } catch {
      // Fall through to REST when TCP is down.
    }
  }

  if (restAvailable) {
    const result = await restFn();
    isRestReady = true;
    return result;
  }

  throw new Error('Redis unavailable');
}

function parseStoredValue(raw) {
  if (raw == null || raw === '') return null;
  if (typeof raw !== 'string') return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
}

export async function redisGet(key) {
  const result = await redisGetSafe(key);
  return result.unavailable ? null : result.value;
}

export async function redisGetSafe(key) {
  try {
    const ready = await ensureRedisReady();
    if (!ready && !getRedisStatus()?.ready) {
      return { unavailable: true, value: null };
    }
    const raw = await withRedisStore(
      (client) => client.get(key),
      () => restCommand(['GET', key])
    );
    return { unavailable: false, value: parseStoredValue(raw) };
  } catch {
    return { unavailable: true, value: null };
  }
}

export async function redisGetDel(key) {
  try {
    await ensureRedisReady();
    const raw = await withRedisStore(
      (client) => client.getdel(key),
      () => restCommand(['GETDEL', key])
    );
    return parseStoredValue(raw);
  } catch {
    const current = await redisGet(key);
    if (current != null) await redisDel(key);
    return current;
  }
}

export async function redisSet(key, value, ttlSeconds = 3600) {
  try {
    await ensureRedisReady();
    const data = typeof value === 'object' ? JSON.stringify(value) : String(value);
    await withRedisStore(
      (client) => (ttlSeconds > 0 ? client.set(key, data, 'EX', ttlSeconds) : client.set(key, data)),
      () => (ttlSeconds > 0 ? restCommand(['SET', key, data, 'EX', ttlSeconds]) : restCommand(['SET', key, data]))
    );
    return true;
  } catch {
    return false;
  }
}

export async function redisDel(key) {
  try {
    await ensureRedisReady();
    await withRedisStore(
      (client) => client.del(key),
      () => restCommand(['DEL', key])
    );
    return true;
  } catch {
    return false;
  }
}

export async function redisDeleteByPrefix(prefix) {
  if (!prefix) return false;
  try {
    await ensureRedisReady();
    await withRedisStore(
      async (client) => {
        let cursor = '0';
        do {
          const [next, keys] = await client.scan(cursor, 'MATCH', `${prefix}*`, 'COUNT', 100);
          cursor = String(next);
          if (keys.length) await client.del(...keys);
        } while (cursor !== '0');
        return true;
      },
      async () => {
        let cursor = '0';
        do {
          const result = await restCommand(['SCAN', cursor, 'MATCH', `${prefix}*`, 'COUNT', 100]);
          const next = Array.isArray(result) ? result[0] : '0';
          const keys = Array.isArray(result) ? result[1] || [] : [];
          cursor = String(next);
          if (keys.length) await restCommand(['DEL', ...keys]);
        } while (cursor !== '0');
        return true;
      }
    );
    return true;
  } catch {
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

async function incrWithExpireTcp(client, key, ttlSeconds) {
  const ttl = Math.max(1, Number(ttlSeconds) || 1);
  const current = await client.eval(INCR_EXPIRE_LUA, 1, key, String(ttl));
  return Number(current);
}

async function incrWithExpireRest(key, ttlSeconds) {
  const ttl = Math.max(1, Number(ttlSeconds) || 1);
  const current = await restCommand(['EVAL', INCR_EXPIRE_LUA, 1, key, String(ttl)]);
  return Number(current);
}

export async function redisRateLimit(ipKey, limit = 60, windowSeconds = 60) {
  try {
    await ensureRedisReady();
    const key = `ratelimit:${ipKey}`;
    const current = await withRedisStore(
      (client) => incrWithExpireTcp(client, key, windowSeconds),
      () => incrWithExpireRest(key, windowSeconds)
    );
    if (!Number.isFinite(current)) return null;
    return {
      allowed: current <= limit,
      current,
      remaining: Math.max(0, limit - current),
      usedRedis: true,
    };
  } catch {
    return null;
  }
}

export async function redisIncrWithExpire(key, ttlSeconds = 900) {
  try {
    await ensureRedisReady();
    const current = await withRedisStore(
      (client) => incrWithExpireTcp(client, key, ttlSeconds),
      () => incrWithExpireRest(key, ttlSeconds)
    );
    return Number.isFinite(current) ? current : null;
  } catch {
    return null;
  }
}

export async function ensureRedisReady(timeoutMs = 2500) {
  if (!REDIS_URL && !restConfig()) return false;
  if (tcpIsReady() || isRestReady) return true;

  let timer = null;
  try {
    const connected = await Promise.race([
      (async () => {
        if (restConfig() && (await pingRest(timeoutMs))) return true;
        if (REDIS_URL && (await connectRedis()) && tcpIsReady()) return true;
        return false;
      })(),
      new Promise((resolve) => {
        timer = setTimeout(() => resolve(false), timeoutMs);
      }),
    ]);
    return Boolean(connected) && (tcpIsReady() || isRestReady);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export function getRedisStatus() {
  return {
    ready: tcpIsReady() || isRestReady,
    configured: Boolean(REDIS_URL) || Boolean(restConfig()),
  };
}

export default {
  getRedisClient,
  redisGet,
  redisGetSafe,
  redisGetDel,
  redisSet,
  redisDel,
  redisDeleteByPrefix,
  redisRateLimit,
  redisIncrWithExpire,
  ensureRedisReady,
  getRedisStatus,
};
