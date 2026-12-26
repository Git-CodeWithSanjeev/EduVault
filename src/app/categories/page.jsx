import { Categories } from '@/views/Categories';
import { JsonLd } from '@/components/JsonLd';
import { getCategorySummaries } from '@/lib/catalog-server';
import { collectionJsonLd, pageMeta } from '@/lib/seo';

export const metadata = pageMeta({
  title: 'Learning Categories',
  description: 'Browse EduVault textbooks and video courses by learning path.',
  path: '/categories',
});

export default function CategoriesRoute() {
  return (
    <>
      <JsonLd
        data={collectionJsonLd({
          name: 'EduVault learning categories',
          description: 'Browse EduVault textbooks and video courses by learning path.',
          path: '/categories',
        })}
      />
      <Categories categories={getCategorySummaries()} />
    </>
  );
}
