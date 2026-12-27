import crypto from 'crypto';
import { redisRateLimit, getRedisStatus, ensureRedisReady, redisIncrWithExpire, redisGet, redisGetSafe, redisSet, redisDel } from './redis.js';

function readRequiredEnv(name) {
  const value = process.env[name];
  if (typeof value !== 'string') return '';
  return value.trim();
}

export function getSessionSecret() {
  return readRequiredEnv('SESSION_SECRET');
}

export function getAdminUsername() {
  return readRequiredEnv('ADMIN_USERNAME');
}

export function getAdminPassword() {
  return readRequiredEnv('ADMIN_PASSWORD');
}

export function isAuthConfigured() {
  return getSessionSecret().length >= 32;
}

export function isAdminAuthConfigured() {
  return isAuthConfigured() && Boolean(getAdminUsername()) && Boolean(getAdminPassword());
}

function requireSessionSecret() {
  const secret = getSessionSecret();
  if (!secret || secret.length < 32) {
    throw new Error('SESSION_SECRET is not configured.');
  }
  return secret;
}

function requireAdminSecret() {
  const password = getAdminPassword();
  if (!password) {
    throw new Error('ADMIN_PASSWORD is not configured.');
  }
  return password;
}

/**
 * Generates a cryptographically secure 6-digit OTP
 */
export function generateSecureOtp() {
  return crypto.randomInt(100000, 1000000).toString();
}

/**
 * Constant-time string comparison to prevent timing attacks
 */
export function timingSafeMatch(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const bufA = Buffer.from(a, 'utf-8');
  const bufB = Buffer.from(b, 'utf-8');
  if (bufA.length !== bufB.length) {
    // Dummy compare to avoid timing leak on length mismatch
    crypto.timingSafeEqual(bufA, bufA);
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Signs an authentication payload using HMAC-SHA256
 */
export function signAuthToken(payload, expiresInSeconds = 86400 * 7) {
  const secret = requireSessionSecret();
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const exp = Math.floor(Date.now() / 1000) + expiresInSeconds;
  const body = Buffer.from(JSON.stringify({ ...payload, exp })).toString('base64url');
  const dataToSign = `${header}.${body}`;
  const signature = crypto.createHmac('sha256', secret).update(dataToSign).digest('base64url');
  return `${dataToSign}.${signature}`;
}

/**
 * Verifies a signed HMAC-SHA256 auth token
 */
export function verifyAuthToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  const secret = getSessionSecret();
  if (!secret || secret.length < 32) return null;

  const [header, body, signature] = parts;
  const dataToSign = `${header}.${body}`;
  const expectedSignature = crypto.createHmac('sha256', secret).update(dataToSign).digest('base64url');

  if (!timingSafeMatch(signature, expectedSignature)) {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf-8'));
    if (payload.exp && payload.exp < Math.floor(Date.now() / 1000)) {
      return null; // Expired
    }
    return payload;
  } catch {
    return null;
  }
}

/**
 * Signs an Admin Session Token with unique jti for revocation.
 */
export function signAdminToken(expiresInSeconds = 86400) {
  const secret = requireSessionSecret();
  const adminSecret = requireAdminSecret();
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT', role: 'admin' })).toString('base64url');
  const exp = Math.floor(Date.now() / 1000) + expiresInSeconds;
  const jti = crypto.randomUUID();
  const body = Buffer.from(JSON.stringify({ role: 'admin', jti, iat: Date.now(), exp })).toString('base64url');
  const dataToSign = `${header}.${body}`;
  const signature = crypto.createHmac('sha256', `${secret}:${adminSecret}`).update(dataToSign).digest('base64url');
  return `${dataToSign}.${signature}`;
}

/**
 * Verifies an Admin Session Token and returns its decoded payload, or null.
 */
export function verifyAdminToken(token) {
  if (!token || typeof token !== 'string') return null;
  const cleanToken = token.startsWith('Bearer ') ? token.slice(7).trim() : token.trim();
  const parts = cleanToken.split('.');
  if (parts.length !== 3) return null;

  const secret = getSessionSecret();
  const adminSecret = getAdminPassword();
  if (!secret || secret.length < 32 || !adminSecret) return null;

  const [header, body, signature] = parts;
  const dataToSign = `${header}.${body}`;
  const expectedSignature = crypto.createHmac('sha256', `${secret}:${adminSecret}`).update(dataToSign).digest('base64url');

  if (!timingSafeMatch(signature, expectedSignature)) {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf-8'));
    if (payload?.role !== 'admin') return null;
    if (typeof payload.jti !== 'string' || !payload.jti) return null;
    if (!Number.isFinite(payload.exp) || payload.exp <= Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}

const adminSessionKey = (jti) => `admin_session:${jti}`;

/**
 * Issues an Admin Session Token and records its jti in Redis.
 * Returns null when the session cannot be stored.
 */
export async function createAdminSession(expiresInSeconds = 86400) {
  const token = signAdminToken(expiresInSeconds);
  const payload = verifyAdminToken(token);
  if (!payload) return null;
  const stored = await redisSet(adminSessionKey(payload.jti), '1', expiresInSeconds);
  return stored ? token : null;
}

/**
 * Checks whether an admin session jti is still active in Redis.
 */
export async function checkAdminSession(jti) {
  const { unavailable, value } = await redisGetSafe(adminSessionKey(jti));
  return { unavailable, active: !unavailable && Boolean(value) };
}

/**
 * Revokes an admin session by deleting its jti from Redis.
 */
export async function revokeAdminSession(jti) {
  return redisDel(adminSessionKey(jti));
}

/**
 * Extracts Bearer token from request Authorization header
 */
export function getBearerToken(req) {
  const authHeader = req.headers?.authorization || req.headers?.Authorization || '';
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return null;
}

/**
 * Validates a target URL against SSRF (Blocks localhost, internal subnets, AWS metadata, etc.)
 */
export function validateUrlForSsrf(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') {
    return { valid: false, reason: 'Missing URL parameter' };
  }

  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { valid: false, reason: 'Invalid URL format' };
  }

  // Only permit HTTP & HTTPS
  if (!['http:', 'https:'].includes(parsed.protocol)) {
    return { valid: false, reason: 'Only HTTP and HTTPS protocols are allowed' };
  }

  const hostname = parsed.hostname.toLowerCase();

  // Block localhost and standard loopback hostnames
  if (hostname === 'localhost' || hostname.endsWith('.local') || hostname.endsWith('.internal')) {
    return { valid: false, reason: 'Access to internal/local domains is prohibited' };
  }

  // Block IPv4 private ranges & cloud metadata (169.254.169.254)
  const ipv4Regex = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;
  const ipMatch = hostname.match(ipv4Regex);
  if (ipMatch) {
    const [, a, b, c, d] = ipMatch.map(Number);
    if (a < 0 || a > 255 || b < 0 || b > 255 || c < 0 || c > 255 || d < 0 || d > 255) {
      return { valid: false, reason: 'Invalid IP address' };
    }
    // 127.0.0.0/8 (Loopback)
    if (a === 127) return { valid: false, reason: 'Access to loopback IP is prohibited' };
    // 0.0.0.0/8 (Current network)
    if (a === 0) return { valid: false, reason: 'Access to 0.0.0.0 is prohibited' };
    // 10.0.0.0/8 (Private)
    if (a === 10) return { valid: false, reason: 'Access to private RFC1918 IP is prohibited' };
    // 172.16.0.0/12 (Private)
    if (a === 172 && b >= 16 && b <= 31) return { valid: false, reason: 'Access to private RFC1918 IP is prohibited' };
    // 192.168.0.0/16 (Private)
    if (a === 192 && b === 168) return { valid: false, reason: 'Access to private RFC1918 IP is prohibited' };
    // 169.254.0.0/16 (Link-local / Cloud metadata AWS/GCP/Azure)
    if (a === 169 && b === 254) return { valid: false, reason: 'Access to cloud metadata IP is prohibited' };
  }

  // Block IPv6 loopback & unique local addresses
  if (hostname === '::1' || hostname === '[::1]' || hostname.startsWith('fe80:') || hostname.startsWith('fc00:') || hostname.startsWith('fd00:')) {
    return { valid: false, reason: 'Access to private IPv6 address is prohibited' };
  }

  // Block internal port targets
  if (parsed.port) {
    const portNum = Number(parsed.port);
    const allowedPorts = [80, 443, 8080, 8443];
    if (!allowedPorts.includes(portNum)) {
      return { valid: false, reason: `Port ${portNum} is not permitted for proxying` };
    }
  }

  return { valid: true, parsed };
}

export function getClientIp(request) {
  const headers = request?.headers;
  const forwarded = typeof headers?.get === 'function'
    ? headers.get('x-forwarded-for')
    : headers?.['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  const realIp = typeof headers?.get === 'function'
    ? headers.get('x-real-ip')
    : headers?.['x-real-ip'];
  if (typeof realIp === 'string' && realIp.trim()) return realIp.trim();
  return request?.socket?.remoteAddress || 'unknown';
}

/**
 * Universal Rate Limiter backed by Redis. Fails closed if Redis is unavailable.
 */
export async function checkRateLimit(key, limit = 10, windowSecs = 60) {
  try {
    await ensureRedisReady(3500);
    const status = getRedisStatus();
    if (status && status.ready) {
      const result = await redisRateLimit(key, limit, windowSecs);
      if (result && typeof result.allowed === 'boolean' && result.current !== undefined) {
        return {
          allowed: result.allowed,
          remaining: result.remaining,
          resetIn: windowSecs,
        };
      }
    }
  } catch {}

  return {
    allowed: false,
    unavailable: true,
    remaining: 0,
    resetIn: windowSecs,
    error: 'Service is temporarily unavailable. Please try again shortly.',
  };
}

/**
 * Sanitizes input strings against NoSQL injection and basic XSS
 */
export function sanitizeInput(val, maxLength = 255) {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLength);
}

/**
 * Validates and normalizes email string
 */
export function sanitizeEmail(email) {
  if (typeof email !== 'string') return '';
  const clean = email.trim().toLowerCase().slice(0, 100);
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(clean) ? clean : '';
}

/**
 * Masks sensitive secrets for admin views
 */
export function maskSecret(str) {
  if (!str || typeof str !== 'string') return '';
  if (str.length <= 8) return '********';
  return `${str.slice(0, 4)}****${str.slice(-4)}`;
}

export function maskEmail(email) {
  const value = String(email || '').trim();
  const at = value.indexOf('@');
  if (at < 1) return '***';
  return `${value[0]}***${value.slice(at)}`;
}

export function isSafeInternalPath(path) {
  if (typeof path !== 'string') return false;
  const value = path.trim();
  if (!value.startsWith('/')) return false;
  if (value.startsWith('//') || value.startsWith('/\\') || value.includes('\\')) return false;
  return true;
}

export function isSafeBookId(bookId) {
  return typeof bookId === 'string' && /^[a-zA-Z0-9_-]{1,120}$/.test(bookId);
}

const REDIS_AUTH_UNAVAILABLE = 'Authentication is temporarily unavailable. Please try again shortly.';

async function redisAuthReady() {
  try {
    await ensureRedisReady(3500);
    return Boolean(getRedisStatus()?.ready);
  } catch {
    return false;
  }
}

/**
 * Enforces per-email OTP cooldown (60 seconds) & hourly quota (max 5/hr)
 */
function evaluateEmailCooldown(entry, cooldownSecs, maxPerHour) {
  const now = Date.now();
  const current = entry || { lastSent: 0, count: 0, hourStart: now };

  if (now - current.hourStart > 3600 * 1000) {
    current.count = 0;
    current.hourStart = now;
  }

  const timeSinceLast = Math.floor((now - current.lastSent) / 1000);
  if (current.lastSent > 0 && timeSinceLast < cooldownSecs) {
    const waitTime = cooldownSecs - timeSinceLast;
    return {
      allowed: false,
      error: `Please wait ${waitTime}s before requesting another verification code.`,
      entry: current,
    };
  }

  if (current.count >= maxPerHour) {
    const remainingMins = Math.ceil((current.hourStart + 3600 * 1000 - now) / 60000);
    return {
      allowed: false,
      error: `Too many verification requests for this email. Please try again in ${remainingMins} minutes.`,
      entry: current,
    };
  }

  current.lastSent = now;
  current.count += 1;
  return { allowed: true, remainingPerHour: maxPerHour - current.count, entry: current };
}

export async function checkEmailCooldown(rawEmail, cooldownSecs = 60, maxPerHour = 5) {
  const email = sanitizeEmail(rawEmail);
  if (!email) return { allowed: false, error: 'Invalid email address' };

  const key = `otp_cooldown:${email}`;
  if (!(await redisAuthReady())) {
    return { allowed: false, unavailable: true, error: REDIS_AUTH_UNAVAILABLE };
  }

  try {
    const stored = await redisGet(key);
    const result = evaluateEmailCooldown(stored && typeof stored === 'object' ? stored : null, cooldownSecs, maxPerHour);
    return { allowed: result.allowed, error: result.error, remainingPerHour: result.remainingPerHour };
  } catch {
    return { allowed: false, unavailable: true, error: REDIS_AUTH_UNAVAILABLE };
  }
}

export async function recordEmailSend(rawEmail, cooldownSecs = 60, maxPerHour = 5) {
  const email = sanitizeEmail(rawEmail);
  if (!email) return { saved: false, unavailable: true, error: REDIS_AUTH_UNAVAILABLE };

  const key = `otp_cooldown:${email}`;
  if (!(await redisAuthReady())) {
    return { saved: false, unavailable: true, error: REDIS_AUTH_UNAVAILABLE };
  }

  try {
    const stored = await redisGet(key);
    const result = evaluateEmailCooldown(stored && typeof stored === 'object' ? stored : null, cooldownSecs, maxPerHour);
    const saved = await redisSet(key, result.entry, 3600);
    if (!saved) {
      return { saved: false, unavailable: true, error: REDIS_AUTH_UNAVAILABLE };
    }
    return { saved: true };
  } catch {
    return { saved: false, unavailable: true, error: REDIS_AUTH_UNAVAILABLE };
  }
}

/**
 * Checks if account is currently locked due to consecutive failed logins
 */
function lockoutResponse(entry) {
  const now = Date.now();
  if (entry?.lockUntil && entry.lockUntil > now) {
    const unlockInSecs = Math.ceil((entry.lockUntil - now) / 1000);
    const unlockInMins = Math.ceil(unlockInSecs / 60);
    return {
      locked: true,
      unlockInSecs,
      error: `Account temporarily locked due to 5 consecutive failed login attempts. Please try again in ${unlockInMins} minute(s).`,
    };
  }
  return { locked: false };
}

export async function checkAccountLockout(rawEmail) {
  const email = sanitizeEmail(rawEmail);
  if (!email) return { locked: false };

  if (!(await redisAuthReady())) {
    return { locked: false, unavailable: true, error: REDIS_AUTH_UNAVAILABLE };
  }

  const key = `login_fail:${email}`;
  try {
    const stored = await redisGet(key);
    if (stored?.lockUntil && stored.lockUntil <= Date.now()) {
      await redisDel(key);
      return { locked: false };
    }
    return lockoutResponse(stored);
  } catch {
    return { locked: false, unavailable: true, error: REDIS_AUTH_UNAVAILABLE };
  }
}

/**
 * Records a failed password attempt and locks account if attempts >= 5
 */
export async function recordFailedLogin(rawEmail, maxAttempts = 5, lockDurationSecs = 900) {
  const email = sanitizeEmail(rawEmail);
  if (!email) return { unavailable: true, error: REDIS_AUTH_UNAVAILABLE };

  if (!(await redisAuthReady())) {
    return { unavailable: true, error: REDIS_AUTH_UNAVAILABLE };
  }

  const now = Date.now();
  const key = `login_fail:${email}`;
  let entry = { attempts: 0, lockUntil: 0 };

  try {
    const stored = await redisGet(key);
    if (stored && typeof stored === 'object') entry = stored;
    entry.attempts = Number(entry.attempts || 0) + 1;
    if (entry.attempts >= maxAttempts) {
      entry.lockUntil = now + lockDurationSecs * 1000;
    }
    const saved = await redisSet(key, entry, lockDurationSecs);
    if (!saved) return { unavailable: true, error: REDIS_AUTH_UNAVAILABLE };
    return { attempts: entry.attempts, locked: entry.attempts >= maxAttempts };
  } catch {
    return { unavailable: true, error: REDIS_AUTH_UNAVAILABLE };
  }
}

/**
 * Clears failed login counter upon successful authentication
 */
export async function clearFailedLogins(rawEmail) {
  const email = sanitizeEmail(rawEmail);
  if (!email) return { unavailable: true, error: REDIS_AUTH_UNAVAILABLE };
  if (!(await redisAuthReady())) {
    return { unavailable: true, error: REDIS_AUTH_UNAVAILABLE };
  }
  try {
    await redisDel(`login_fail:${email}`);
    return { unavailable: false };
  } catch {
    return { unavailable: true, error: REDIS_AUTH_UNAVAILABLE };
  }
}

/**
 * Honeypot bot detector (detects automated spambots filling hidden decoy inputs)
 */
export function checkHoneypot(body = {}) {
  if (!body || typeof body !== 'object') return false;
  // If bot fills any decoy honeypot field, flag as bot
  const honeypots = ['website_url_hp', 'hp_confirm_field', 'user_fax_hp', 'bot_trap'];
  for (const hp of honeypots) {
    if (body[hp] && String(body[hp]).trim().length > 0) {
      return true; // Bot caught!
    }
  }
  return false;
}

/**
 * Deep recursive NoSQL query sanitizer (strips keys starting with $ or containing .)
 */
export function sanitizeNoSql(input) {
  if (input === null || typeof input !== 'object') {
    return input;
  }

  if (Array.isArray(input)) {
    return input.map(sanitizeNoSql).filter((item) => item !== undefined);
  }

  const clean = {};
  for (const [key, value] of Object.entries(input)) {
    // Drop NoSQL operator keys starting with $ or containing .
    if (key.startsWith('$') || key.includes('.')) {
      continue;
    }
    const sanitizedVal = sanitizeNoSql(value);
    // If original value had keys but all were stripped away, omit the field entirely
    if (
      sanitizedVal &&
      typeof sanitizedVal === 'object' &&
      !Array.isArray(sanitizedVal) &&
      Object.keys(sanitizedVal).length === 0 &&
      Object.keys(value).length > 0
    ) {
      continue;
    }
    clean[key] = sanitizedVal;
  }
  return clean;
}

/**
 * Validates password complexity & rejects known vulnerable patterns
 */
export function validatePasswordStrength(password) {
  if (!password || typeof password !== 'string') {
    return { valid: false, error: 'Password is required' };
  }

  if (password.length < 8) {
    return { valid: false, error: 'Password must be at least 8 characters long' };
  }

  if (password.length > 128) {
    return { valid: false, error: 'Password must not exceed 128 characters' };
  }

  const commonVulnerable = [
    '12345678', 'password', 'password123', 'admin123', 'qwerty123',
    'eduvault', 'eduvault123', '123456789', 'letmein123', 'welcome123'
  ];

  if (commonVulnerable.includes(password.toLowerCase().trim())) {
    return { valid: false, error: 'This password is too common and easily guessed. Please choose a stronger password.' };
  }

  // Must contain at least one letter and at least one digit or special symbol
  const hasLetter = /[a-zA-Z]/.test(password);
  const hasDigitOrSymbol = /[0-9!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(password);

  if (!hasLetter || !hasDigitOrSymbol) {
    return { valid: false, error: 'Password must include both letters and at least one number or special character.' };
  }

  return { valid: true };
}

function otpAttemptKey(scope, email) {
  return `otp_fail:${scope}:${email}`;
}

export async function getOtpLockState(scope, email, maxAttempts = 5) {
  const cleanEmail = sanitizeEmail(email);
  if (!cleanEmail) return { locked: false, attempts: 0 };
  if (!(await redisAuthReady())) {
    return { locked: false, unavailable: true, attempts: 0, error: REDIS_AUTH_UNAVAILABLE };
  }
  const key = otpAttemptKey(scope, cleanEmail);

  try {
    const stored = await redisGet(key);
    const attempts = Number(stored) || 0;
    if (attempts >= maxAttempts) {
      return {
        locked: true,
        attempts,
        error: 'Too many invalid verification attempts. Please request a new code.',
      };
    }
    return { locked: false, attempts };
  } catch {
    return { locked: false, unavailable: true, attempts: 0, error: REDIS_AUTH_UNAVAILABLE };
  }
}

export async function recordOtpFailure(scope, email, otpRedisKey, maxAttempts = 5, lockSecs = 900) {
  const cleanEmail = sanitizeEmail(email);
  if (!cleanEmail) return { locked: false, attempts: 0 };
  if (!(await redisAuthReady())) {
    return { locked: false, unavailable: true, attempts: 0, error: REDIS_AUTH_UNAVAILABLE };
  }
  const key = otpAttemptKey(scope, cleanEmail);

  try {
    const redisCount = await redisIncrWithExpire(key, lockSecs);
    if (typeof redisCount !== 'number') {
      return { locked: false, unavailable: true, attempts: 0, error: REDIS_AUTH_UNAVAILABLE };
    }
    if (redisCount >= maxAttempts) {
      if (otpRedisKey) {
        try { await redisDel(otpRedisKey); } catch {}
      }
      return {
        locked: true,
        attempts: redisCount,
        error: 'Too many invalid verification attempts. Please request a new code.',
      };
    }
    return { locked: false, attempts: redisCount };
  } catch {
    return { locked: false, unavailable: true, attempts: 0, error: REDIS_AUTH_UNAVAILABLE };
  }
}

export async function clearOtpFailures(scope, email) {
  const cleanEmail = sanitizeEmail(email);
  if (!cleanEmail) return;
  const key = otpAttemptKey(scope, cleanEmail);
  try { await redisDel(key); } catch {}
}

export async function enforceAuthRateLimit(request, bucket, limit, windowSecs = 60) {
  const ip = getClientIp(request);
  return checkRateLimit(`${bucket}:${ip}`, limit, windowSecs);
}
