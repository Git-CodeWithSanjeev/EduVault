import { VideoHub } from '@/views/Videos';
import { getSlimBooks, getSlimVideos } from '@/lib/catalog-server';
import { pageMeta } from '@/lib/seo';

export const metadata = pageMeta({
  title: 'Free NCERT Video Courses',
  description: 'Watch free structured video courses for Classes 1-12, college, and competitive exams.',
  path: '/videos',
});

export default function VideosRoute() {
  return <VideoHub videos={getSlimVideos()} books={getSlimBooks()} />;
}
