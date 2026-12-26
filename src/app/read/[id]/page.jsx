import { notFound } from 'next/navigation';
import { headers } from 'next/headers';
import { findBook, slimBook } from '@/lib/catalog-server';
import { getR2Delivery } from '@/lib/r2-direct';
import { getChapterPdfUrls } from '@/utils/pdf';
import { isOpenStaxPdfUrl } from '@/utils/pdf-url';
import { JsonLd } from '@/components/JsonLd';
import { bookJsonLd, bookSeoDescription, bookSeoTitle, breadcrumbJsonLd, pageMeta } from '@/lib/seo';
import { ReaderClient } from './ReaderClient';

export async function generateMetadata({ params }) {
  const { id } = await params;
  const b = findBook(id);
  if (!b) notFound();
  return pageMeta({
    title: bookSeoTitle(b, { read: true }),
    description: bookSeoDescription(b, { read: true }),
    path: `/read/${b.id}`,
    image: b.coverUrl,
  });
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
    cloudUrl: ch.cloudUrl || '',
  }));
  const delivery = await getR2Delivery(await headers());
  return (
    <>
      {delivery.directR2 && <link rel="preconnect" href={new URL(delivery.r2Base).origin} crossOrigin="anonymous" />}
      {chapters.some((chapter) => isOpenStaxPdfUrl(chapter.pdfUrl)) && (
        <link rel="preconnect" href="https://assets.openstax.org" crossOrigin="anonymous" />
      )}
      <JsonLd data={bookJsonLd(b, `/read/${b.id}`)} />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: 'Home', path: '/' },
          { name: b.title, path: `/resource/${b.id}` },
          { name: `Read ${b.title}`, path: `/read/${b.id}` },
        ])}
      />
      <article className="sr-only">
        <h1>{bookSeoTitle(b, { read: true })}</h1>
        <p>{bookSeoDescription(b, { read: true })}</p>
        <p>
          <a href={`/resource/${b.id}`}>{b.title} details</a>
        </p>
        {chapters.length > 0 && (
          <ol>
            {chapters.map((chapter) => (
              <li key={chapter.id}>{chapter.name}</li>
            ))}
          </ol>
        )}
      </article>
      <ReaderClient book={slimBook(b)} chapters={chapters} delivery={delivery} initialChapterId={chapterId} />
    </>
  );
}
