import { notFound } from 'next/navigation';
import { headers } from 'next/headers';
import { findBook, slimBook } from '@/lib/catalog-server';
import { getR2Delivery } from '@/lib/r2-direct';
import { getChapterPdfUrls } from '@/utils/pdf';
import { ReaderClient } from './ReaderClient';

export async function generateMetadata({ params }) {
  const { id } = await params;
  const b = findBook(id);
  if (!b) return { title: 'Textbook Not Found' };
  return {
    title: `Read ${b.title}`,
    description: b.description || `Read ${b.title} online for free on EduVault.`,
  };
}

export default async function ReadRoute({ params, searchParams }) {
  const { id } = await params;
  const query = await searchParams;
  const chapterId = typeof query?.chapter === 'string' ? query.chapter : '';
  const b = findBook(id);
  if (!b) notFound();
  const chapters = getChapterPdfUrls(b).map((ch) => ({
    id: ch.id,
    name: ch.name,
    pdfUrl: ch.cloudUrl || ch.pdfUrl,
    cloudUrl: ch.cloudUrl || ch.pdfUrl,
  }));
  const delivery = await getR2Delivery(await headers());
  return (
    <>
      {delivery.directR2 && <link rel="preconnect" href={new URL(delivery.r2Base).origin} crossOrigin="anonymous" />}
      <ReaderClient book={slimBook(b)} chapters={chapters} delivery={delivery} initialChapterId={chapterId} />
    </>
  );
}
