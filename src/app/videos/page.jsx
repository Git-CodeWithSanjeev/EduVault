import { VideoHub } from '@/views/Videos';
import { getSlimBooks, getSlimVideos } from '@/lib/catalog-server';

export const metadata = {
  title: 'Video Courses',
  description: 'Watch free structured video courses for school, college, and competitive exams.',
};

export default function VideosRoute() {
  return <VideoHub videos={getSlimVideos()} books={getSlimBooks()} />;
}
