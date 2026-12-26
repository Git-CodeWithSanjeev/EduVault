import { checkRateLimit } from '@/lib/security';
import {
  validateUrlForSsrf,
  getCachedOrFetchPdf,
  parseByteRange,
  isBlockedBot,
  PdfProxyError,
} from '@/lib/pdf-proxy';

const PDF_CACHE = 'public, max-age=86400, s-maxage=2592000, stale-while-revalidate=86400';
const MISS_CACHE = 'public, max-age=60, s-maxage=3600, stale-while-revalidate=600';
const CDN_CACHE = 'public, s-maxage=2592000, stale-while-revalidate=86400';
const CDN_MISS = 'public, s-maxage=3600, stale-while-revalidate=600';

function clientIp(req) {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) return forwarded.split(',')[0].trim();
  return req.headers['x-real-ip'] || req.socket?.remoteAddress || 'unknown';
}

function applyBaseHeaders(res) {
  res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
  res.setHeader('X-Content-Type-Options', 'nosniff');
}

function applyCacheHeaders(res, { miss = false } = {}) {
  applyBaseHeaders(res);
  res.setHeader('Cache-Control', miss ? MISS_CACHE : PDF_CACHE);
  res.setHeader('CDN-Cache-Control', miss ? CDN_MISS : CDN_CACHE);
  res.setHeader('Vercel-CDN-Cache-Control', miss ? CDN_MISS : CDN_CACHE);
}

function applyNoStoreHeaders(res) {
  applyBaseHeaders(res);
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('CDN-Cache-Control', 'private, no-store');
  res.setHeader('Vercel-CDN-Cache-Control', 'private, no-store');
}

function sendBuffer(req, res, status, buffer, headers = {}) {
  res.statusCode = status;
  for (const [key, value] of Object.entries(headers)) {
    res.setHeader(key, value);
  }
  res.setHeader('Content-Length', String(buffer.length));
  if (req.method === 'HEAD') res.end();
  else res.end(buffer);
}

function sendJson(req, res, status, payload, { cacheMiss = false, noStore = false } = {}) {
  if (noStore) applyNoStoreHeaders(res);
  else applyCacheHeaders(res, { miss: cacheMiss });
  const body = Buffer.from(JSON.stringify(payload));
  sendBuffer(req, res, status, body, { 'Content-Type': 'application/json; charset=utf-8' });
}

function readTargetUrl(req) {
  if (typeof req.query?.url === 'string' && req.query.url) return req.query.url;
  const requestUrl = new URL(req.url || '/', 'http://eduvault.local');
  return requestUrl.searchParams.get('url');
}

export async function handlePdfProxy(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    sendJson(req, res, 405, { error: 'Method not allowed' }, { noStore: true });
    return;
  }

  const userAgent = req.headers['user-agent'] || '';
  if (isBlockedBot(userAgent)) {
    sendJson(req, res, 403, { error: 'Automated PDF proxy access is not allowed' }, { noStore: true });
    return;
  }

  const rate = await checkRateLimit(`pdf-proxy:${clientIp(req)}`, 180, 60);
  if (!rate.allowed) {
    sendJson(req, res, 429, { error: 'Too many PDF proxy requests' }, { noStore: true });
    return;
  }

  const rawUrl = readTargetUrl(req);
  if (!rawUrl) {
    sendJson(req, res, 400, { error: 'Missing ?url= parameter' }, { noStore: true });
    return;
  }

  let decoded = rawUrl;
  if (/%[0-9A-Fa-f]{2}/.test(rawUrl)) {
    try {
      decoded = decodeURIComponent(rawUrl);
    } catch {
      sendJson(req, res, 400, { error: 'Invalid URL encoding' }, { noStore: true });
      return;
    }
  }

  const validation = validateUrlForSsrf(decoded);
  if (!validation.valid) {
    sendJson(req, res, 403, { error: `Security check failed: ${validation.reason}` }, { noStore: true });
    return;
  }

  try {
    const document = await getCachedOrFetchPdf(decoded);
    const size = document.buffer.length;
    const range = parseByteRange(req.headers.range, size);
    applyCacheHeaders(res);
    const headers = {
      'Content-Type': document.kind === 'pdf' ? 'application/pdf' : document.contentType,
      'Accept-Ranges': 'bytes',
      'X-Proxy-Mode': 'BUFFERED',
    };

    if (range?.unsatisfiable) {
      applyCacheHeaders(res);
      res.statusCode = 416;
      res.setHeader('Content-Range', `bytes */${size}`);
      res.setHeader('Content-Length', '0');
      res.end();
      return;
    }

    if (range) {
      const chunk = document.buffer.subarray(range.start, range.end + 1);
      sendBuffer(req, res, 206, chunk, {
        ...headers,
        'Content-Range': `bytes ${range.start}-${range.end}/${size}`,
      });
      return;
    }

    sendBuffer(req, res, 200, document.buffer, headers);
  } catch (err) {
    const status = err instanceof PdfProxyError ? err.status : 502;
    const message = status === 404 ? 'PDF not found' : 'Could not fetch PDF from source';
    console.error(`[API Proxy] Failed to fetch ${decoded}:`, err.message);
    sendJson(
      req,
      res,
      status,
      { error: message },
      status === 404 ? { cacheMiss: true } : { noStore: true }
    );
  }
}
