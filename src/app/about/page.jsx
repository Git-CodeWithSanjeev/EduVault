import { StaticInfoPage } from '@/views/InfoPage';
import { pageMeta } from '@/lib/seo';

export const metadata = pageMeta({
  title: 'About EduVault',
  description: 'EduVault is a free library of NCERT textbooks, OpenStax books, and educational video courses.',
  path: '/about',
});

export default function AboutPage() {
  return <StaticInfoPage page="/about" />;
}
