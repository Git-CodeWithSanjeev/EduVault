'use client';

import { Detail } from '@/views/ResourceDetail';
import { useSaved } from '@/hooks/useSavedItems';

export function ResourceClient({ book }) {
  const { saved, toggle } = useSaved();
  return <Detail book={book} saved={saved} toggle={toggle} />;
}
