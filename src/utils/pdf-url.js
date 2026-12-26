const PROXY_BASE = '/api/pdf';
const DEFAULT_R2_HOST = 'pub-54ce43e6ab02460299838f807b567083.r2.dev';

let delivery = { directR2: false, r2Host: DEFAULT_R2_HOST };

export function proxyUrl(originalUrl) {
  if (!originalUrl) return '';
  if (
    originalUrl.startsWith('/api/pdf') ||
    originalUrl.startsWith('/api/proxy') ||
    originalUrl.startsWith('/pdf/proxy')
  ) {
    return originalUrl;
  }
  // Relative or blob URLs don't need proxying
  if (originalUrl.startsWith('blob:') || originalUrl.startsWith('data:') || originalUrl.startsWith('/')) {
    return originalUrl;
  }
  return `${PROXY_BASE}?url=${encodeURIComponent(originalUrl)}`;
}

/** Called by the reader route after the server has checked the bucket's CORS policy. */
export function configurePdfDelivery({ directR2 = false, r2Base = '' } = {}) {
  let r2Host = DEFAULT_R2_HOST;
  try {
    if (r2Base) r2Host = new URL(r2Base).hostname;
  } catch {}
  delivery = { directR2: Boolean(directR2), r2Host };
}

export function originalPdfUrl(value) {
  if (!value || typeof value !== 'string') return value || '';
  if (value.startsWith('/api/pdf?') || value.startsWith('/api/proxy?') || value.startsWith('/pdf/proxy?')) {
    try {
      return new URL(value, 'http://eduvault.local').searchParams.get('url') || value;
    } catch {
      return value;
    }
  }
  return value;
}

function hostnameOf(value) {
  try {
    return new URL(value).hostname.toLowerCase();
  } catch {
    return '';
  }
}

export function isR2PdfUrl(value) {
  const original = originalPdfUrl(value);
  if (!original || !/^https:\/\//i.test(original)) return false;
  return hostnameOf(original) === delivery.r2Host;
}

/** OpenStax serves GET/Range with ACAO *, so the reader can fetch the PDF without Vercel. */
export function isOpenStaxPdfUrl(value) {
  const original = originalPdfUrl(value);
  if (!original || !/^https:\/\//i.test(original)) return false;
  const host = hostnameOf(original);
  return host === 'openstax.org' || host.endsWith('.openstax.org');
}

export function proxiedPdfUrl(value) {
  return proxyUrl(originalPdfUrl(value));
}

async function cancelBody(res) {
  try {
    await res?.body?.cancel?.();
  } catch {}
}

/**
 * Read PDF size without pulling the file through Vercel.
 * OpenStax rejects CORS HEAD, so fall back to GET and abort the body.
 */
export async function probePdfMeta(url, init = {}) {
  if (!url) return { ok: false, length: 0, rangeSupported: false };

  // OpenStax CORS allows GET/Range but rejects HEAD preflight.
  if (!isOpenStaxPdfUrl(url)) {
    try {
      const head = await fetch(url, { method: 'HEAD', ...init });
      if (head.ok) {
        const length = Number(head.headers.get('content-length') || 0);
        const ranges = String(head.headers.get('accept-ranges') || '').toLowerCase();
        if (length > 0) {
          return { ok: true, length, rangeSupported: ranges.includes('bytes') };
        }
      }
    } catch {}
  }

  const res = await fetch(url, init);
  const length = Number(res.headers.get('content-length') || 0);
  const ranges = String(res.headers.get('accept-ranges') || '').toLowerCase();
  await cancelBody(res);

  let rangeSupported = ranges.includes('bytes');
  if (res.ok && !rangeSupported) {
    try {
      const ranged = await fetch(url, { ...init, headers: { ...(init.headers || {}), Range: 'bytes=0-0' } });
      rangeSupported = ranged.status === 206;
      await cancelBody(ranged);
    } catch {}
  }

  return { ok: res.ok, length, rangeSupported };
}

/** Prefer R2 or OpenStax itself so normal reading does not stream PDF bytes through Vercel. */
export function pdfDeliveryUrl(value) {
  const original = originalPdfUrl(value);
  if (delivery.directR2 && isR2PdfUrl(original)) return original;
  if (isOpenStaxPdfUrl(original)) return original;
  return proxyUrl(original);
}

export async function fetchPdfResponse(value, init) {
  const source = pdfDeliveryUrl(value);
  const fallback = proxiedPdfUrl(value);
  try {
    const res = await fetch(source, init);
    if (res.ok || source === fallback) return res;
    res.body?.cancel?.().catch?.(() => {});
  } catch (err) {
    if (source === fallback || init?.signal?.aborted) throw err;
  }
  return fetch(fallback, init);
}
