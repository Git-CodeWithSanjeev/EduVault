'use client';

import { Library } from '@/views/Library';
import { useSaved } from '@/hooks/useSavedItems';

export function LibraryClient({ items, stats = {} }) {
  const { saved, toggle } = useSaved();
  return <Library items={items} stats={stats} saved={saved} toggle={toggle} />;
}
