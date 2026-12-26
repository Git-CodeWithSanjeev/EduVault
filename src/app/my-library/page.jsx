import { SavedClient } from './SavedLibraryClient';
import { getSlimBooks, getSlimVideos } from '@/lib/catalog-server';
import { pageMeta } from '@/lib/seo';

export const metadata = pageMeta({
  title: 'My Library',
  description: 'Your saved textbooks and video courses on EduVault.',
  path: '/my-library',
  noIndex: true,
});

export default function SavedRoute() {
  return <SavedClient items={getSlimBooks()} videos={getSlimVideos()} />;
}
