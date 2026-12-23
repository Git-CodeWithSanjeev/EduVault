'use client';

import { Library } from '@/views/Library';
import { useSaved } from '@/hooks/useSavedItems';

export function LibraryClient({ items }) {
  const { saved, toggle } = useSaved();
  return <Library items={items} saved={saved} toggle={toggle} />;
}
