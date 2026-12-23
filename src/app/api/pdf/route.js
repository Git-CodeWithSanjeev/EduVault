import { NextResponse } from 'next/server';
import { validateUrlForSsrf, fetchPdfStream } from '@/lib/pdf-proxy';

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const rawUrl = searchParams.get('url');

  if (!rawUrl) {
    return NextResponse.json({ error: 'Missing ?url= parameter' }, { status: 400 });
  }

  let decoded;
  try {
    decoded = decodeURIComponent(rawUrl);
  } catch {
    return NextResponse.json({ error: 'Invalid URL encoding' }, { status: 400 });
  }

  const validation = validateUrlForSsrf(decoded);
  if (!validation.valid) {
    return NextResponse.json({ error: `Security check failed: ${validation.reason}` }, { status: 403 });
  }

  try {
    const range = request.headers.get('range');
    const { status, stream, headers } = await fetchPdfStream(decoded, range);

    return new Response(stream, {
      status,
      headers: {
        ...headers,
        'Cache-Control': 'public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400',
        'X-Proxy-Mode': 'STREAM',
      },
    });
  } catch (err) {
    console.error(`[API Proxy] Failed to stream ${decoded}:`, err.message);
    return NextResponse.json(
      { error: 'Could not fetch PDF from source', details: err.message, url: decoded },
      { status: 502 }
    );
  }
}
