import { Home } from '@/views/Home';
import { JsonLd } from '@/components/JsonLd';
import { getCardBooks, getSlimVideos, getCatalogStats } from '@/lib/catalog-server';
import { pageMeta, websiteJsonLd } from '@/lib/seo';

const stats = getCatalogStats();

export const metadata = pageMeta({
  title: 'EduVault — Free NCERT Books PDF, OpenStax & Video Courses',
  description: `EduVault is a free library with ${stats.ncertTextbooks} NCERT textbooks, OpenStax books, and ${stats.videos} video courses for Classes 1-12 and college.`,
  path: '/',
  absoluteTitle: true,
});

export default function Page() {
  const books = getCardBooks();
  const videos = getSlimVideos();
  return (
    <>
      <JsonLd data={websiteJsonLd(stats)} />
      <Home books={books} videos={videos} stats={stats} />
    </>
  );
}
