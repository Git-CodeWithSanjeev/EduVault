import 'server-only';

const DEFAULT_R2_BASE = 'https://pub-54ce43e6ab02460299838f807b567083.r2.dev';
const PROBE_PATH = '/ncert/jemh1/jemh101.pdf';
const TTL_MS = 5 * 60 * 1000;
const cache = new Map();

export function r2PublicBase() {
  const configured = process.env.NEXT_PUBLIC_R2_PUBLIC_URL || process.env.VITE_R2_PUBLIC_URL || process.env.R2_PUBLIC_URL || DEFAULT_R2_BASE;
  return configured.replace(/\/+$/, '');
}

function requestOrigin(headerList) {
  const host = (headerList.get('x-forwarded-host') || headerList.get('host') || '').split(',')[0].trim();
  if (!host || !/^[a-z0-9.-]+(:\d+)?$/i.test(host)) return '';
  let proto = (headerList.get('x-forwarded-proto') || '').split(',')[0].trim().toLowerCase();
  if (proto !== 'http' && proto !== 'https') {
    proto = /^(localhost|127\.0\.0\.1)(:|$)/i.test(host) ? 'http' : 'https';
  }
  return `${proto}://${host}`;
}

/**
 * Direct browser reads from R2 only work when the bucket echoes this origin.
 */
export async function getR2Delivery(headerList) {
  const r2Base = r2PublicBase();
  const origin = requestOrigin(headerList);
  const disabled = { directR2: false, r2Base };
  if (!origin || process.env.R2_DIRECT_PDF === '0') return disabled;

  const cached = cache.get(origin);
  if (cached && Date.now() - cached.at < TTL_MS) return cached.value;

  let directR2 = false;
  try {
    const res = await fetch(`${r2Base}${PROBE_PATH}`, {
      method: 'GET',
      headers: { Origin: origin, Range: 'bytes=0-0' },
      cache: 'no-store',
      signal: AbortSignal.timeout(2500),
    });
    res.body?.cancel().catch(() => {});
    const allow = (res.headers.get('access-control-allow-origin') || '').trim();
    const originAllowed = allow === '*' || allow === origin;
    directR2 = (res.status === 200 || res.status === 206 || res.status === 404) && originAllowed;
  } catch {
    directR2 = false;
  }

  const value = { directR2, r2Base };
  cache.set(origin, { at: Date.now(), value });
  return value;
}
