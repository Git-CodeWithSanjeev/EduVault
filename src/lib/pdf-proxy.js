import https from 'https';
import http from 'http';
import tls from 'tls';
import dns from 'dns/promises';
import net from 'net';
import { validateUrlForSsrf as validateSsrf } from '@/lib/security';
import { LETSENCRYPT_YE_CHAIN } from '@/lib/certs/letsencrypt-ye-chain';

const pdfCache = new Map();
const missCache = new Map();
const IS_SERVERLESS = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
const CACHE_MAX = IS_SERVERLESS ? 4 : 8;
const CACHE_MAX_BYTES = IS_SERVERLESS ? 16 * 1024 * 1024 : 40 * 1024 * 1024;
const MISS_CACHE_MAX = 200;
const MISS_TTL_MS = 60 * 60 * 1000;
const MAX_BYTES = 20 * 1024 * 1024;
const STREAM_MAX_BYTES = 512 * 1024 * 1024;
let pdfCacheBytes = 0;

const PDF_CACHE = 'public, max-age=86400, s-maxage=2592000, stale-while-revalidate=86400';
const CDN_CACHE = 'public, s-maxage=2592000, stale-while-revalidate=86400';

const DEFAULT_R2_HOST = 'pub-54ce43e6ab02460299838f807b567083.r2.dev';
const ALLOWED_HOST_SUFFIXES = [
  'ncert.nic.in',
  'archive.org',
  'openstax.org',
];
const PDF_NO_STORE = 'private, no-store';

function allowedR2Host() {
  const configured = process.env.NEXT_PUBLIC_R2_PUBLIC_URL || process.env.VITE_R2_PUBLIC_URL || process.env.R2_PUBLIC_URL || '';
  try {
    if (configured) return new URL(configured).hostname.toLowerCase();
  } catch {}
  return DEFAULT_R2_HOST;
}

function isAllowedDocumentHost(host) {
  if (host === DEFAULT_R2_HOST || host === allowedR2Host()) return true;
  return ALLOWED_HOST_SUFFIXES.some((suffix) => host === suffix || host.endsWith(`.${suffix}`));
}

function ipv4IsPrivateOrLinkLocal(ip) {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) return true;
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  return false;
}

function ipIsPrivateOrLinkLocal(address) {
  const ip = String(address || '').toLowerCase();
  if (!ip) return true;
  if (net.isIP(ip) === 4) return ipv4IsPrivateOrLinkLocal(ip);
  if (ip.startsWith('::ffff:')) return ipv4IsPrivateOrLinkLocal(ip.slice(7));
  if (ip === '::1' || ip === '::') return true;
  if (ip.startsWith('fe80:') || ip.startsWith('fc') || ip.startsWith('fd')) return true;
  return false;
}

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
  if (result.parsed.protocol !== 'https:') {
    return { valid: false, reason: 'Only HTTPS document URLs are allowed.' };
  }
  const host = result.parsed.hostname.toLowerCase();
  if (!isAllowedDocumentHost(host)) {
    return { valid: false, reason: 'This source is not an approved document host.' };
  }
  return result;
}

export async function assertPublicResolvedHost(hostname) {
  let records;
  try {
    records = await dns.lookup(hostname, { all: true, verbatim: true });
  } catch {
    throw new PdfProxyError('This source is not an approved document host.', 403);
  }
  if (!records.length || records.some((record) => ipIsPrivateOrLinkLocal(record.address))) {
    throw new PdfProxyError('Access to private or link-local addresses is prohibited', 403);
  }
}

async function assertAllowed(url) {
  const check = validateUrlForSsrf(url);
  if (!check.valid) throw new PdfProxyError(check.reason, 403);
  await assertPublicResolvedHost(check.parsed.hostname);
}

function applyNoStorePdfHeaders(res) {
  res.setHeader('Cache-Control', PDF_NO_STORE);
  res.setHeader('CDN-Cache-Control', PDF_NO_STORE);
  res.setHeader('Vercel-CDN-Cache-Control', PDF_NO_STORE);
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
  if (missCache.size >= MISS_CACHE_MAX) {
    const oldestKey = missCache.keys().next().value;
    missCache.delete(oldestKey);
  }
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

function pdfEntryBytes(value) {
  return value?.buffer?.length || 0;
}

function rememberPdf(url, value) {
  const nextBytes = pdfEntryBytes(value);
  if (pdfCache.has(url)) {
    pdfCacheBytes -= pdfEntryBytes(pdfCache.get(url));
    pdfCache.delete(url);
  }
  while (pdfCache.size >= CACHE_MAX || (pdfCache.size > 0 && pdfCacheBytes + nextBytes > CACHE_MAX_BYTES)) {
    const oldestKey = pdfCache.keys().next().value;
    pdfCacheBytes -= pdfEntryBytes(pdfCache.get(oldestKey));
    pdfCache.delete(oldestKey);
  }
  pdfCache.set(url, value);
  pdfCacheBytes += nextBytes;
}

function applyPdfCacheHeaders(res) {
  res.setHeader('Cache-Control', PDF_CACHE);
  res.setHeader('CDN-Cache-Control', CDN_CACHE);
  res.setHeader('Vercel-CDN-Cache-Control', CDN_CACHE);
}

function looksLikeHtml(contentType) {
  return String(contentType || '').toLowerCase().includes('text/html');
}

async function requestOnce(url, redirectsLeft = 5) {
  await assertAllowed(url);
  return new Promise((resolve, reject) => {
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

export async function probePdfHead(url, redirectsLeft = 5, fallbackTried = false) {
  await assertAllowed(url);
  return new Promise((resolve, reject) => {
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
        probePdfHead(redirectUrl, redirectsLeft - 1, fallbackTried).then(resolve).catch(reject);
        return;
      }
      incoming.resume();
      const status = incoming.statusCode || 502;
      const contentType = String(incoming.headers['content-type'] || '');
      const fallback = ncertFallbackUrl(url);
      if (!fallbackTried && fallback && (status === 404 || looksLikeHtml(contentType))) {
        probePdfHead(fallback, 5, true).then(resolve).catch(reject);
        return;
      }
      resolve({
        status,
        length: Number(incoming.headers['content-length'] || 0),
        acceptRanges: String(incoming.headers['accept-ranges'] || ''),
        contentType,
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

export async function streamPdf(url, req, res, redirectsLeft = 5, fallbackTried = false) {
  await assertAllowed(url);
  return new Promise((resolve, reject) => {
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

    const tryFallback = (incoming) => {
      const fallback = ncertFallbackUrl(url);
      if (fallbackTried || !fallback) return false;
      incoming.resume();
      streamPdf(fallback, req, res, 5, true).then(resolve).catch(reject);
      return true;
    };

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
        streamPdf(redirectUrl, req, res, redirectsLeft - 1, fallbackTried).then(resolve).catch(reject);
        return;
      }

      const status = incoming.statusCode || 502;
      const contentType = String(incoming.headers['content-type'] || '');
      if (status === 404 || looksLikeHtml(contentType)) {
        if (tryFallback(incoming)) return;
        incoming.resume();
        reject(new PdfProxyError(status === 404 ? 'PDF not found' : 'Upstream returned a non-PDF document', status === 404 ? 404 : 502));
        return;
      }

      if (status !== 200 && status !== 206) {
        incoming.resume();
        reject(new PdfProxyError(`Upstream returned ${status}`, status >= 400 && status < 600 ? status : 502));
        return;
      }

      const length = Number(incoming.headers['content-length'] || 0);
      if (length > STREAM_MAX_BYTES) {
        incoming.resume();
        reject(new PdfProxyError('PDF is too large to proxy', 413));
        return;
      }

      const writePdfHeaders = () => {
        res.statusCode = status;
        const noStore = req.method === 'HEAD' || Boolean(req.headers.range) || status === 206;
        if (noStore) applyNoStorePdfHeaders(res);
        else applyPdfCacheHeaders(res);
        res.setHeader('Vary', 'Range');
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Accept-Ranges', 'bytes');
        res.setHeader('X-Proxy-Mode', 'STREAM');
        if (incoming.headers['content-length']) res.setHeader('Content-Length', incoming.headers['content-length']);
        if (incoming.headers['content-range']) res.setHeader('Content-Range', incoming.headers['content-range']);
      };

      if (req.method === 'HEAD') {
        incoming.resume();
        writePdfHeaders();
        res.end();
        resolve();
        return;
      }

      let received = 0;
      let started = false;
      const ranged = Boolean(req.headers.range) || status === 206;
      const pendingChunks = [];
      let pendingBytes = 0;

      const failInvalidPdf = () => {
        incoming.destroy();
        if (tryFallback({ resume() {} })) return;
        reject(new PdfProxyError('Payload received is not a valid PDF document', 502));
      };

      const startPdfStream = (firstBytes) => {
        started = true;
        writePdfHeaders();
        if (firstBytes?.length) res.write(firstBytes);
      };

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
          return;
        }
        if (!started) {
          if (ranged) {
            startPdfStream(chunk);
            return;
          }
          pendingChunks.push(chunk);
          pendingBytes += chunk.length;
          if (pendingBytes < 4) return;
          const buffered = Buffer.concat(pendingChunks, pendingBytes);
          pendingChunks.length = 0;
          pendingBytes = 0;
          if (buffered.slice(0, 4).toString('ascii') !== '%PDF') {
            failInvalidPdf();
            return;
          }
          startPdfStream(buffered);
          return;
        }
        res.write(chunk);
      });
      incoming.on('end', () => {
        if (!started) {
          if (!ranged && pendingBytes >= 4) {
            const buffered = Buffer.concat(pendingChunks, pendingBytes);
            if (buffered.slice(0, 4).toString('ascii') === '%PDF') {
              startPdfStream(buffered);
              res.end();
              resolve();
              return;
            }
          }
          failInvalidPdf();
          return;
        }
        res.end();
        resolve();
      });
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
