import { notFound } from 'next/navigation';
import { CategoryClient } from './CategoryClient';
import { getCardBooks, getCategorySummaries, getSlimVideos } from '@/lib/catalog-server';
import { matchesCategory, videoMatchesCategory } from '@/lib/catalog';

function findCategory(slug) {
  return getCategorySummaries().find((c) => c.slug === slug) || null;
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const category = findCategory(slug);
  if (!category) return { title: 'Category Not Found' };
  return {
    title: category.name,
    description: `Browse ${category.name} textbooks and video courses on EduVault.`,
  };
}

export default async function CategoryDetailRoute({ params }) {
  const { slug } = await params;
  const category = findCategory(slug);
  if (!category) notFound();

  const categoryResources = getCardBooks().filter((b) => matchesCategory(b, slug));
  const categoryVideos = getSlimVideos().filter((v) => videoMatchesCategory(v, slug));

  return (
    <CategoryClient
      title={category.name}
      categoryResources={categoryResources}
      categoryVideos={categoryVideos}
    />
  );
}
