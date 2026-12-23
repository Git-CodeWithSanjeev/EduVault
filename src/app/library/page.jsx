import { Suspense } from 'react';
import { getCatalogStats, getSlimBooks } from '@/lib/catalog-server';
import { LibraryClient } from './LibraryClient';

export const metadata = {
  title: 'Library',
  description: 'Browse free NCERT, OpenStax, and open-license textbooks by class, subject, and medium.',
};

export default function LibraryRoute() {
  const items = getSlimBooks();
  const stats = getCatalogStats();
  return (
    <Suspense fallback={<div className="route-loading" aria-busy="true">Loading library…</div>}>
      <LibraryClient items={items} stats={stats} />
    </Suspense>
  );
}
