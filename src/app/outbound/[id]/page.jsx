import { Outbound } from '@/views/OutboundLink';
import { findBook, slimBook } from '@/lib/catalog-server';
import { pageMeta } from '@/lib/seo';

export async function generateMetadata({ params }) {
  const { id } = await params;
  const b = findBook(id);
  return pageMeta({
    title: b ? `Opening ${b.title}` : 'Resource Not Found',
    description: 'Opening an external educational resource from EduVault.',
    path: `/outbound/${id}`,
    noIndex: true,
  });
}

export default async function OutboundRoute({ params }) {
  const { id } = await params;
  const b = findBook(id);
  return <Outbound book={b ? slimBook(b) : null} />;
}
