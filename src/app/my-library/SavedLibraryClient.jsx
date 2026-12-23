'use client';

import { SavedPage } from '@/views/SavedLibrary';
import { useSaved } from '@/hooks/useSavedItems';

export function SavedClient({ items, videos }) {
  const { saved, toggle } = useSaved();
  return <SavedPage items={items} videos={videos} saved={saved} toggle={toggle} />;
}
