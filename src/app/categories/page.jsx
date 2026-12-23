import { Categories } from '@/views/Categories';
import { getCategorySummaries } from '@/lib/catalog-server';

export const metadata = {
  title: 'Categories',
  description: 'Browse EduVault textbooks and video courses by learning path.',
};

export default function CategoriesRoute() {
  return <Categories categories={getCategorySummaries()} />;
}
