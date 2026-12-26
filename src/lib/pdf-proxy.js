import https from 'https';
import http from 'http';
import tls from 'tls';
import { validateUrlForSsrf as validateSsrf } from '@/lib/security';
import { LETSENCRYPT_YE_CHAIN } from '@/lib/certs/letsencrypt-ye-chain';

const pdfCache = new Map();
const missCache = new Map();
const CACHE_MAX = 40;
const MISS_TTL_MS = 60 * 60 * 1000;
const MAX_BYTES = 20 * 1024 * 1024;
const STREAM_MAX_BYTES = 512 * 1024 * 1024;

const ALLOWED_HOST_SUFFIXES = [
  'r2.dev',
  'ncert.nic.in',
  'archive.org',
  'openstax.org',
];

function trustedCas() {
  const extras = [LETSENCRYPT_YE_CHAIN];
  try {
    if (typeof tls.getCACertificates === 'function') {
      return [...tls.getCACertificates('default'), ...tls.getCACertificates('system'), ...extras];
    }
  } catch {}
  return [...tls.rootCertificates, ...extras];
}

const trustedCa = trustedCas();
const httpsAgent = new https.Agent({ keepAlive: true, maxSockets: 16, ...(trustedCa ? { ca: trustedCa } : {}) });
const httpAgent = new http.Agent({ keepAlive: true, maxSockets: 8 });

export class PdfProxyError extends Error {
  constructor(message, status = 502, { retryable = false } = {}) {
    super(message);
    this.name = 'PdfProxyError';
    this.status = status;
    this.retryable = retryable;
  }
}

export function validateUrlForSsrf(rawUrl) {
  const result = validateSsrf(rawUrl);
  if (!result.valid) return result;
  const host = result.parsed.hostname.toLowerCase();
  const allowed = ALLOWED_HOST_SUFFIXES.some((suffix) => host === suffix || host.endsWith(`.${suffix}`));
  if (!allowed) {
    return { valid: false, reason: 'This source is not an approved document host.' };
  }
  return result;
}

function assertAllowed(url) {
  const check = validateUrlForSsrf(url);
  if (!check.valid) throw new PdfProxyError(check.reason, 403);
}

function isTlsError(err) {
  const code = err?.code || '';
  const message = String(err?.message || '');
  return (
    code === 'UNABLE_TO_GET_ISSUER_CERT_LOCALLY' ||
    code === 'UNABLE_TO_VERIFY_LEAF_SIGNATURE' ||
    code === 'CERT_HAS_EXPIRED' ||
    code === 'DEPTH_ZERO_SELF_SIGNED_CERT' ||
    /unable to get local issuer certificate|certificate/i.test(message)
  );
}

function ncertFallbackUrl(url) {
  if (!url.includes('r2.dev/ncert/')) return '';
  const filename = url.split('/').pop() || '';
  if (!filename.endsWith('.pdf')) return '';
  return `https://ncert.nic.in/textbook/pdf/${filename}`;
}

function rememberMiss(url, error) {
  missCache.set(url, { at: Date.now(), error });
}

function readMiss(url) {
  const hit = missCache.get(url);
  if (!hit) return null;
  if (Date.now() - hit.at > MISS_TTL_MS) {
    missCache.delete(url);
    return null;
  }
  return hit.error;
}

function rememberPdf(url, value) {
  if (pdfCache.size >= CACHE_MAX) {
    const oldestKey = pdfCache.keys().next().value;
    pdfCache.delete(oldestKey);
  }
  pdfCache.set(url, value);
}

function requestOnce(url, redirectsLeft = 5) {
  return new Promise((resolve, reject) => {
    assertAllowed(url);
    const parsed = new URL(url);
    const isHttps = parsed.protocol === 'https:';
    const lib = isHttps ? https : http;
    const req = lib.request({
      hostname: parsed.hostname,
      port: parsed.port || (isHttps ? 443 : 80),
      path: parsed.pathname + parsed.search,
      method: 'GET',
      timeout: 12000,
      rejectUnauthorized: true,
      agent: isHttps ? httpsAgent : httpAgent,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36',
        Accept: 'application/pdf,application/xml,text/xml,*/*;q=0.8',
        'Accept-Encoding': 'identity',
        Referer: parsed.origin + '/',
      },
    }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        const redirectUrl = new URL(res.headers.location, url).toString();
        res.resume();
        if (redirectsLeft <= 0) {
          reject(new PdfProxyError('Too many redirects', 502));
          return;
        }
        requestOnce(redirectUrl, redirectsLeft - 1).then(resolve).catch(reject);
        return;
      }

      const chunks = [];
      let received = 0;
      let settled = false;
      const finish = (fn, value) => {
        if (settled) return;
        settled = true;
        fn(value);
      };
      res.on('data', (chunk) => {
        received += chunk.length;
        if (received > MAX_BYTES) {
          req.destroy();
          finish(reject, new PdfProxyError('PDF is too large to proxy', 413));
          return;
        }
        chunks.push(chunk);
      });
      res.on('end', () => {
        finish(resolve, {
          status: res.statusCode || 502,
          buffer: Buffer.concat(chunks),
          contentType: res.headers['content-type'] || 'application/octet-stream',
        });
      });
      res.on('error', (err) => finish(reject, err));
    });

    req.on('timeout', () => {
      req.destroy();
      reject(new PdfProxyError('Upstream PDF request timed out', 504, { retryable: true }));
    });
    req.on('error', (err) => reject(err));
    req.end();
  });
}

async function fetchOnce(url) {
  try {
    return await requestOnce(url);
  } catch (err) {
    if (err instanceof PdfProxyError) throw err;
    if (isTlsError(err)) {
      throw new PdfProxyError('Upstream TLS certificate could not be verified', 502);
    }
    if (err.code === 'ECONNRESET' || err.code === 'ETIMEDOUT' || err.code === 'ENOTFOUND') {
      throw new PdfProxyError(err.message || 'Upstream request failed', 502, { retryable: true });
    }
    throw new PdfProxyError(err.message || 'Upstream request failed', 502);
  }
}

async function fetchWithRetry(url) {
  try {
    return await fetchOnce(url);
  } catch (err) {
    if (err?.retryable) {
      return fetchOnce(url);
    }
    throw err;
  }
}

function isPdfBuffer(buffer) {
  return buffer.length >= 4 && buffer.slice(0, 4).toString('ascii') === '%PDF';
}

function isYoutubeFeed(url) {
  try {
    const host = new URL(url).hostname.toLowerCase();
    return host === 'youtube.com' || host.endsWith('.youtube.com');
  } catch {
    return false;
  }
}

async function fetchDocument(url) {
  const cachedMiss = readMiss(url);
  if (cachedMiss) throw cachedMiss;

  const upstream = await fetchWithRetry(url);
  if (upstream.status === 404) {
    const fallback = ncertFallbackUrl(url);
    if (fallback) {
      try {
        const official = await fetchWithRetry(fallback);
        if (official.status === 200 && isPdfBuffer(official.buffer)) {
          return {
            buffer: official.buffer,
            contentType: 'application/pdf',
            kind: 'pdf',
          };
        }
      } catch (err) {
        const miss = new PdfProxyError('PDF not found', 404);
        rememberMiss(url, miss);
        throw miss;
      }
    }
    const miss = new PdfProxyError('PDF not found', 404);
    rememberMiss(url, miss);
    throw miss;
  }

  if (upstream.status !== 200) {
    throw new PdfProxyError(`Upstream returned ${upstream.status}`, 502);
  }

  if (isPdfBuffer(upstream.buffer)) {
    return {
      buffer: upstream.buffer,
      contentType: 'application/pdf',
      kind: 'pdf',
    };
  }

  if (isYoutubeFeed(url) && upstream.buffer.length > 0 && !String(upstream.contentType).includes('text/html')) {
    return {
      buffer: upstream.buffer,
      contentType: upstream.contentType.includes('xml') ? upstream.contentType : 'application/xml; charset=utf-8',
      kind: 'feed',
    };
  }

  const fallback = ncertFallbackUrl(url);
  if (fallback && (upstream.buffer.length < 500 || String(upstream.contentType).includes('text/html'))) {
    try {
      const official = await fetchWithRetry(fallback);
      if (official.status === 200 && isPdfBuffer(official.buffer)) {
        return {
          buffer: official.buffer,
          contentType: 'application/pdf',
          kind: 'pdf',
        };
      }
    } catch {
      const miss = new PdfProxyError('PDF not found', 404);
      rememberMiss(url, miss);
      throw miss;
    }
  }

  throw new PdfProxyError('Payload received is not a valid PDF document', 502);
}

const inflight = new Map();

export async function getCachedOrFetchPdf(decodedUrl) {
  if (pdfCache.has(decodedUrl)) {
    const cached = pdfCache.get(decodedUrl);
    pdfCache.delete(decodedUrl);
    pdfCache.set(decodedUrl, cached);
    return { ...cached, cached: true };
  }

  if (inflight.has(decodedUrl)) {
    const document = await inflight.get(decodedUrl);
    return { ...document, cached: true };
  }

  const pending = fetchDocument(decodedUrl)
    .then((document) => {
      rememberPdf(decodedUrl, document);
      return document;
    })
    .finally(() => {
      inflight.delete(decodedUrl);
    });
  inflight.set(decodedUrl, pending);
  const document = await pending;
  return { ...document, cached: false };
}

export function probePdfHead(url, redirectsLeft = 5) {
  return new Promise((resolve, reject) => {
    assertAllowed(url);
    const parsed = new URL(url);
    const isHttps = parsed.protocol === 'https:';
    const lib = isHttps ? https : http;
    const req = lib.request({
      hostname: parsed.hostname,
      port: parsed.port || (isHttps ? 443 : 80),
      path: parsed.pathname + parsed.search,
      method: 'HEAD',
      timeout: 12000,
      rejectUnauthorized: true,
      agent: isHttps ? httpsAgent : httpAgent,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36',
        Accept: 'application/pdf,*/*;q=0.8',
        'Accept-Encoding': 'identity',
        Referer: parsed.origin + '/',
      },
    }, (incoming) => {
      if (incoming.statusCode >= 300 && incoming.statusCode < 400 && incoming.headers.location) {
        const redirectUrl = new URL(incoming.headers.location, url).toString();
        incoming.resume();
        if (redirectsLeft <= 0) {
          reject(new PdfProxyError('Too many redirects', 502));
          return;
        }
        probePdfHead(redirectUrl, redirectsLeft - 1).then(resolve).catch(reject);
        return;
      }
      incoming.resume();
      resolve({
        status: incoming.statusCode || 502,
        length: Number(incoming.headers['content-length'] || 0),
        acceptRanges: String(incoming.headers['accept-ranges'] || ''),
      });
    });
    req.on('timeout', () => {
      req.destroy();
      reject(new PdfProxyError('Upstream PDF request timed out', 504, { retryable: true }));
    });
    req.on('error', reject);
    req.end();
  });
}

export function streamPdf(url, req, res, redirectsLeft = 5) {
  return new Promise((resolve, reject) => {
    assertAllowed(url);
    const parsed = new URL(url);
    const isHttps = parsed.protocol === 'https:';
    const lib = isHttps ? https : http;
    const headers = {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36',
      Accept: 'application/pdf,*/*;q=0.8',
      'Accept-Encoding': 'identity',
      Referer: parsed.origin + '/',
    };
    if (req.headers.range) headers.Range = req.headers.range;

    const upstream = lib.request({
      hostname: parsed.hostname,
      port: parsed.port || (isHttps ? 443 : 80),
      path: parsed.pathname + parsed.search,
      method: req.method === 'HEAD' ? 'HEAD' : 'GET',
      timeout: 120000,
      rejectUnauthorized: true,
      agent: isHttps ? httpsAgent : httpAgent,
      headers,
    }, (incoming) => {
      if (incoming.statusCode >= 300 && incoming.statusCode < 400 && incoming.headers.location) {
        const redirectUrl = new URL(incoming.headers.location, url).toString();
        incoming.resume();
        if (redirectsLeft <= 0) {
          reject(new PdfProxyError('Too many redirects', 502));
          return;
        }
        streamPdf(redirectUrl, req, res, redirectsLeft - 1).then(resolve).catch(reject);
        return;
      }

      const length = Number(incoming.headers['content-length'] || 0);
      if (length > STREAM_MAX_BYTES) {
        incoming.resume();
        reject(new PdfProxyError('PDF is too large to proxy', 413));
        return;
      }

      res.statusCode = incoming.statusCode || 502;
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('X-Proxy-Mode', 'STREAM');
      if (incoming.headers['content-length']) res.setHeader('Content-Length', incoming.headers['content-length']);
      if (incoming.headers['content-range']) res.setHeader('Content-Range', incoming.headers['content-range']);

      if (req.method === 'HEAD') {
        incoming.resume();
        res.end();
        resolve();
        return;
      }

      let received = 0;
      incoming.on('data', (chunk) => {
        received += chunk.length;
        if (received > STREAM_MAX_BYTES) {
          upstream.destroy();
          incoming.destroy();
          if (!res.headersSent) {
            reject(new PdfProxyError('PDF is too large to proxy', 413));
          } else {
            res.end();
            resolve();
          }
        }
      });
      incoming.pipe(res);
      incoming.on('end', resolve);
      incoming.on('error', reject);
    });

    upstream.on('timeout', () => {
      upstream.destroy();
      reject(new PdfProxyError('Upstream PDF request timed out', 504, { retryable: true }));
    });
    upstream.on('error', reject);
    upstream.end();
  });
}

export function parseByteRange(rangeHeader, size) {
  if (!rangeHeader || typeof rangeHeader !== 'string') return null;
  const match = rangeHeader.trim().match(/^bytes=(\d*)-(\d*)$/i);
  if (!match) return null;
  let start = match[1] === '' ? null : Number(match[1]);
  let end = match[2] === '' ? null : Number(match[2]);
  if (start === null && end === null) return null;
  if (start === null) {
    const suffix = end;
    if (!Number.isFinite(suffix) || suffix <= 0) return null;
    start = Math.max(size - suffix, 0);
    end = size - 1;
  } else {
    if (!Number.isFinite(start) || start < 0) return null;
    if (end === null || !Number.isFinite(end) || end >= size) end = size - 1;
  }
  if (start >= size || start > end) return { unsatisfiable: true };
  return { start, end };
}
