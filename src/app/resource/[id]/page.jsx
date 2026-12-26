import { notFound } from 'next/navigation';
import { ResourceClient } from './ResourceClient';
import { JsonLd } from '@/components/JsonLd';
import { findBook, slimBook } from '@/lib/catalog-server';
import { bookJsonLd, bookSeoDescription, bookSeoTitle, breadcrumbJsonLd, pageMeta } from '@/lib/seo';

export async function generateMetadata({ params }) {
  const { id } = await params;
  const b = findBook(id);

  if (!b) notFound();

  return pageMeta({
    title: bookSeoTitle(b),
    description: bookSeoDescription(b),
    path: `/resource/${b.id}`,
    image: b.coverUrl,
  });
}

export default async function Page({ params }) {
  const { id } = await params;
  const b = findBook(id);
  if (!b) notFound();
  return (
    <>
      <JsonLd data={bookJsonLd(b, `/resource/${b.id}`)} />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: 'Home', path: '/' },
          { name: 'Library', path: '/library' },
          { name: b.title, path: `/resource/${b.id}` },
        ])}
      />
      <ResourceClient book={slimBook(b)} />
    </>
  );
}
