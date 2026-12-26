import { notFound } from 'next/navigation';
import { CategoryClient } from './CategoryClient';
import { JsonLd } from '@/components/JsonLd';
import { getCardBooks, getCategorySummaries, getSlimVideos } from '@/lib/catalog-server';
import { matchesCategory, videoMatchesCategory } from '@/lib/catalog';
import { breadcrumbJsonLd, collectionJsonLd, pageMeta } from '@/lib/seo';

function findCategory(slug) {
  return getCategorySummaries().find((c) => c.slug === slug) || null;
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const category = findCategory(slug);
  if (!category) notFound();
  return pageMeta({
    title: `${category.name} Textbooks and Video Courses`,
    description: `Browse ${category.name} textbooks and video courses on EduVault.`,
    path: `/category/${category.slug}`,
  });
}

export default async function CategoryDetailRoute({ params }) {
  const { slug } = await params;
  const category = findCategory(slug);
  if (!category) notFound();

  const categoryResources = getCardBooks().filter((b) => matchesCategory(b, slug));
  const categoryVideos = getSlimVideos().filter((v) => videoMatchesCategory(v, slug));

  return (
    <>
      <JsonLd
        data={collectionJsonLd({
          name: `${category.name} on EduVault`,
          description: `Browse ${category.name} textbooks and video courses on EduVault.`,
          path: `/category/${category.slug}`,
        })}
      />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: 'Home', path: '/' },
          { name: 'Categories', path: '/categories' },
          { name: category.name, path: `/category/${category.slug}` },
        ])}
      />
      <CategoryClient
        title={category.name}
        categoryResources={categoryResources}
        categoryVideos={categoryVideos}
      />
    </>
  );
}
