import { SavedClient } from './SavedLibraryClient';
import { getSlimBooks, getSlimVideos } from '@/lib/catalog-server';

export const metadata = {
  title: 'My Library',
  description: 'Your saved textbooks and video courses on EduVault.',
};

export default function SavedRoute() {
  return <SavedClient items={getSlimBooks()} videos={getSlimVideos()} />;
}
