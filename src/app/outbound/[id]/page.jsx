import { Outbound } from '@/views/OutboundLink';
import { findBook, slimBook } from '@/lib/catalog-server';

export async function generateMetadata({ params }) {
  const { id } = await params;
  const b = findBook(id);
  return { title: b ? `Opening ${b.title}` : 'Resource Not Found' };
}

export default async function OutboundRoute({ params }) {
  const { id } = await params;
  const b = findBook(id);
  return <Outbound book={b ? slimBook(b) : null} />;
}
