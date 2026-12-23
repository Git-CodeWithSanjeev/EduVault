import { notFound } from 'next/navigation';
import { ResourceClient } from './ResourceClient';
import { findBook, slimBook } from '@/lib/catalog-server';

export async function generateMetadata({ params }) {
  const { id } = await params;
  const b = findBook(id);

  if (!b) {
    return {
      title: 'Resource Not Found',
      description: 'The requested resource was not found in EduVault.',
    };
  }

  return {
    title: b.title,
    description: b.description || `Read and download ${b.title} for free on EduVault.`,
    openGraph: {
      title: `${b.title} — ${b.author || b.source || 'EduVault'}`,
      description: b.description || `Read and download ${b.title} for free on EduVault.`,
      images: b.coverUrl ? [{ url: b.coverUrl }] : ['/og-image.png'],
    },
  };
}

export default async function Page({ params }) {
  const { id } = await params;
  const b = findBook(id);
  if (!b) notFound();
  return <ResourceClient book={slimBook(b)} />;
}
