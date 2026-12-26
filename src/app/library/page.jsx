import { Suspense } from 'react';
import { getCatalogStats, getSlimBooks } from '@/lib/catalog-server';
import { pageMeta } from '@/lib/seo';
import { LibraryClient } from './LibraryClient';

export const metadata = pageMeta({
  title: 'Free NCERT Books PDF Library',
  description: 'Browse and download free NCERT textbooks by class, subject, and medium, plus OpenStax and open-license books.',
  path: '/library',
});

export default async function LibraryRoute({ searchParams }) {
  const query = await searchParams;
  const items = getSlimBooks();
  const stats = getCatalogStats();
  return (
    <Suspense fallback={<div className="route-loading" aria-busy="true">Loading library…</div>}>
      <LibraryClient items={items} stats={stats} initialSearch={query || {}} />
    </Suspense>
  );
}
