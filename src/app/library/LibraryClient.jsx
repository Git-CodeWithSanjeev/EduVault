'use client';

import { Library } from '@/views/Library';
import { useSaved } from '@/hooks/useSavedItems';

export function LibraryClient({ items, stats = {}, initialSearch = {} }) {
  const { saved, toggle } = useSaved();
  return <Library items={items} stats={stats} saved={saved} toggle={toggle} initialSearch={initialSearch} />;
}
