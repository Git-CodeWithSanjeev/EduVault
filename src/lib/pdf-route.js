import { checkRateLimit, getClientIp } from '@/lib/security';
import {
  validateUrlForSsrf,
  assertPublicResolvedHost,
  getCachedOrFetchPdf,
  streamPdf,
  probePdfHead,
  parseByteRange,
  PdfProxyError,
} from '@/lib/pdf-proxy';

const BUFFER_MAX_BYTES = 20 * 1024 * 1024;

const PDF_CACHE = 'public, max-age=86400, s-maxage=2592000, stale-while-revalidate=86400';
const MISS_CACHE = 'public, max-age=60, s-maxage=3600, stale-while-revalidate=600';
const CDN_CACHE = 'public, s-maxage=2592000, stale-while-revalidate=86400';
const CDN_MISS = 'public, s-maxage=3600, stale-while-revalidate=600';

function clientIp(req) {
  return getClientIp(req);
}

function applyBaseHeaders(res) {
  res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Vary', 'Range');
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

  const rate = await checkRateLimit(`pdf-proxy:${clientIp(req)}`, 180, 60);
  if (rate.unavailable) {
    sendJson(req, res, 503, { error: rate.error }, { noStore: true });
    return;
  }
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
    await assertPublicResolvedHost(validation.parsed.hostname);
  } catch (err) {
    const reason = err instanceof PdfProxyError ? err.message : 'This source is not an approved document host.';
    sendJson(req, res, 403, { error: `Security check failed: ${reason}` }, { noStore: true });
    return;
  }

  const rangeHeader = typeof req.headers.range === 'string' ? req.headers.range.trim() : '';
  if (req.headers.range && !/^bytes=\d*-\d*$/i.test(rangeHeader)) {
    sendJson(req, res, 400, { error: 'Invalid Range header' }, { noStore: true });
    return;
  }
  if (rangeHeader && (rangeHeader === 'bytes=-' || !/^bytes=(\d+-\d*|\d*-\d+)$/i.test(rangeHeader))) {
    sendJson(req, res, 400, { error: 'Invalid Range header' }, { noStore: true });
    return;
  }

  let streamDirectly = req.method === 'HEAD' || Boolean(rangeHeader);

  try {
    if (!streamDirectly) {
      try {
        const meta = await probePdfHead(decoded);
        if (meta.length > BUFFER_MAX_BYTES) streamDirectly = true;
      } catch {
        // Fall back to the buffered path when the origin does not answer HEAD.
      }
    }

    if (rangeHeader) {
      try {
        const meta = await probePdfHead(decoded);
        if (meta.length > 0) {
          const parsedRange = parseByteRange(rangeHeader, meta.length);
          if (!parsedRange) {
            sendJson(req, res, 400, { error: 'Invalid Range header' }, { noStore: true });
            return;
          }
          if (parsedRange.unsatisfiable) {
            applyNoStoreHeaders(res);
            res.statusCode = 416;
            res.setHeader('Content-Range', `bytes */${meta.length}`);
            res.setHeader('Accept-Ranges', 'bytes');
            res.end();
            return;
          }
        }
      } catch {
        // Stream the requested range when the origin does not answer HEAD.
      }
    }

    if (streamDirectly) {
      applyNoStoreHeaders(res);
      await streamPdf(decoded, req, res);
      return;
    }

    const document = await getCachedOrFetchPdf(decoded);
    applyCacheHeaders(res);
    sendBuffer(req, res, 200, document.buffer, {
      'Content-Type': document.kind === 'pdf' ? 'application/pdf' : document.contentType,
      'Accept-Ranges': 'bytes',
      'X-Proxy-Mode': 'BUFFERED',
    });
  } catch (err) {
    if (err instanceof PdfProxyError && err.status === 413) {
      try {
        applyNoStoreHeaders(res);
        await streamPdf(decoded, req, res);
        return;
      } catch (streamErr) {
        err = streamErr;
      }
    }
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
