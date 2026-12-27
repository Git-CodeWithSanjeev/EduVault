import { NextResponse } from 'next/server';
import { checkRateLimit, getClientIp, validateUrlForSsrf } from '@/lib/security';

export async function GET(request) {
  const rate = await checkRateLimit(`youtube-feed:${getClientIp(request)}`, 60, 60);
  if (rate.unavailable) {
    return NextResponse.json({ error: rate.error }, { status: 503 });
  }
  if (!rate.allowed) {
    return NextResponse.json({ error: 'Too many playlist requests' }, { status: 429 });
  }

  const { searchParams } = new URL(request.url);
  const playlistId = String(searchParams.get('playlist_id') || '').trim();
  if (!/^[\w-]{10,80}$/.test(playlistId)) {
    return NextResponse.json({ error: 'Invalid playlist id' }, { status: 400 });
  }

  const feedUrl = `https://www.youtube.com/feeds/videos.xml?playlist_id=${encodeURIComponent(playlistId)}`;
  const ssrf = validateUrlForSsrf(feedUrl);
  if (!ssrf.valid) {
    return NextResponse.json({ error: 'Playlist feed is not allowed' }, { status: 403 });
  }

  try {
    const upstream = await fetch(feedUrl, {
      cache: 'no-store',
      headers: { Accept: 'application/atom+xml,application/xml,text/xml;q=0.9,*/*;q=0.8' },
      signal: AbortSignal.timeout(12000),
    });
    if (!upstream.ok) {
      return NextResponse.json({ error: 'Could not load playlist feed' }, { status: 502 });
    }
    const contentType = String(upstream.headers.get('content-type') || '').toLowerCase();
    if (contentType && !contentType.includes('xml')) {
      return NextResponse.json({ error: 'Could not load playlist feed' }, { status: 502 });
    }
    const xml = await upstream.text();
    if (xml.length > 512 * 1024) {
      return NextResponse.json({ error: 'Could not load playlist feed' }, { status: 502 });
    }
    return new NextResponse(xml, {
      status: 200,
      headers: {
        'Content-Type': 'application/xml; charset=utf-8',
        'Cache-Control': 'public, max-age=300, s-maxage=1800',
        'X-Robots-Tag': 'noindex, nofollow',
      },
    });
  } catch {
    return NextResponse.json({ error: 'Could not load playlist feed' }, { status: 502 });
  }
}
