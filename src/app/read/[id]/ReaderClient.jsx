'use client';

import dynamic from 'next/dynamic';
import { useSaved } from '@/hooks/useSavedItems';
import { configurePdfDelivery } from '@/utils/pdf-url';

const PDFReader = dynamic(
  () => import('@/components/PDFReader').then((mod) => mod.PDFReader || mod.default),
  {
    ssr: false,
    loading: () => (
      <div className="route-loading route-loading-reader" aria-busy="true">
        Opening textbook…
      </div>
    ),
  }
);

export function ReaderClient({ book, chapters, delivery, initialChapterId = '' }) {
  const { saved, toggle } = useSaved();
  configurePdfDelivery(delivery);
  return <PDFReader book={book} chapters={chapters} saved={saved} toggle={toggle} initialChapterId={initialChapterId} />;
}
