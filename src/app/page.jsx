import { Home } from '@/views/Home';
import { getCardBooks, getSlimVideos, getCatalogStats } from '@/lib/catalog-server';

export const metadata = {
  title: { absolute: 'EduVault — Free Books & Study Material' },
};

export default function Page() {
  const books = getCardBooks();
  const videos = getSlimVideos();
  const stats = getCatalogStats();
  return <Home books={books} videos={videos} stats={stats} />;
}
