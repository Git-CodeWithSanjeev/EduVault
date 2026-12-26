import { getEnv } from './env.js';

const PROXY_BASE = getEnv('PROXY_URL', '/api/pdf');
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

export function isR2PdfUrl(value) {
  const original = originalPdfUrl(value);
  if (!original || !/^https:\/\//i.test(original)) return false;
  try {
    return new URL(original).hostname === delivery.r2Host;
  } catch {
    return false;
  }
}

export function proxiedPdfUrl(value) {
  return proxyUrl(originalPdfUrl(value));
}

/** Prefer the R2 object itself so normal reading does not stream PDF bytes through Vercel. */
export function pdfDeliveryUrl(value) {
  const original = originalPdfUrl(value);
  if (delivery.directR2 && isR2PdfUrl(original)) return original;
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
