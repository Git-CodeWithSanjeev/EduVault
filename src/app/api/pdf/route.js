import { NextResponse } from 'next/server';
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

function clientIp(request) {
  return (
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    request.headers.get('x-real-ip') ||
    'unknown'
  );
}

function cacheHeaders({ miss = false } = {}) {
  return {
    'Cache-Control': miss ? MISS_CACHE : PDF_CACHE,
    'CDN-Cache-Control': miss ? CDN_MISS : CDN_CACHE,
    'Vercel-CDN-Cache-Control': miss ? CDN_MISS : CDN_CACHE,
    'X-Robots-Tag': 'noindex, nofollow, noarchive',
    'X-Content-Type-Options': 'nosniff',
  };
}

function errorResponse(message, status, extra = {}) {
  return NextResponse.json(
    { error: message, ...extra },
    {
      status,
      headers: cacheHeaders({ miss: status === 404 || status === 403 || status === 429 }),
    }
  );
}

async function resolvePdfRequest(request) {
  const userAgent = request.headers.get('user-agent') || '';
  if (isBlockedBot(userAgent)) {
    return { error: errorResponse('Automated PDF proxy access is not allowed', 403) };
  }

  const rate = await checkRateLimit(`pdf-proxy:${clientIp(request)}`, 180, 60);
  if (!rate.allowed) {
    return { error: errorResponse('Too many PDF proxy requests', 429) };
  }

  const { searchParams } = new URL(request.url);
  const rawUrl = searchParams.get('url');
  if (!rawUrl) {
    return { error: errorResponse('Missing ?url= parameter', 400) };
  }

  let decoded;
  try {
    decoded = decodeURIComponent(rawUrl);
  } catch {
    return { error: errorResponse('Invalid URL encoding', 400) };
  }

  const validation = validateUrlForSsrf(decoded);
  if (!validation.valid) {
    return { error: errorResponse(`Security check failed: ${validation.reason}`, 403) };
  }

  try {
    const document = await getCachedOrFetchPdf(decoded);
    return { document, decoded };
  } catch (err) {
    const status = err instanceof PdfProxyError ? err.status : 502;
    const message = status === 404 ? 'PDF not found' : 'Could not fetch PDF from source';
    console.error(`[API Proxy] Failed to fetch ${decoded}:`, err.message);
    return { error: errorResponse(message, status, { details: err.message }) };
  }
}

function pdfResponse(document, request, { includeBody }) {
  const size = document.buffer.length;
  const range = parseByteRange(request.headers.get('range'), size);
  const headers = {
    ...cacheHeaders(),
    'Content-Type': document.kind === 'pdf' ? 'application/pdf' : document.contentType,
    'Accept-Ranges': 'bytes',
    'X-Proxy-Mode': 'BUFFERED',
  };

  if (range?.unsatisfiable) {
    return new Response(null, {
      status: 416,
      headers: {
        ...headers,
        'Content-Range': `bytes */${size}`,
        'Content-Length': '0',
      },
    });
  }

  if (range) {
    const chunk = document.buffer.subarray(range.start, range.end + 1);
    return new Response(includeBody ? chunk : null, {
      status: 206,
      headers: {
        ...headers,
        'Content-Length': String(chunk.length),
        'Content-Range': `bytes ${range.start}-${range.end}/${size}`,
      },
    });
  }

  return new Response(includeBody ? document.buffer : null, {
    status: 200,
    headers: {
      ...headers,
      'Content-Length': String(size),
    },
  });
}

export async function GET(request) {
  const result = await resolvePdfRequest(request);
  if (result.error) return result.error;
  return pdfResponse(result.document, request, { includeBody: true });
}

export async function HEAD(request) {
  const result = await resolvePdfRequest(request);
  if (result.error) return result.error;
  return pdfResponse(result.document, request, { includeBody: false });
}
