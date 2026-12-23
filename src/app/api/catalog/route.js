import { NextResponse } from 'next/server';
import { getSearchIndex } from '@/lib/catalog-server';

export const dynamic = 'force-static';

export async function GET() {
  return NextResponse.json(
    { results: getSearchIndex() },
    {
      headers: {
        'Cache-Control': 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800',
      },
    }
  );
}
