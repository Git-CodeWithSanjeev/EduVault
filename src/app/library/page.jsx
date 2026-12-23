import { Suspense } from 'react';
import { getSlimBooks } from '@/lib/catalog-server';
import { LibraryClient } from './LibraryClient';

export const metadata = {
  title: 'Library',
  description: 'Browse free NCERT, OpenStax, and open-license textbooks by class, subject, and medium.',
};

export default function LibraryRoute() {
  const items = getSlimBooks();
  return (
    <Suspense fallback={<div className="route-loading" aria-busy="true">Loading library…</div>}>
      <LibraryClient items={items} />
    </Suspense>
  );
}
