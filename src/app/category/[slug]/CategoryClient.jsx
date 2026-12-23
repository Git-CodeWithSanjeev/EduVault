'use client';

import { CategoryView } from '@/views/Category';
import { useSaved } from '@/hooks/useSavedItems';

export function CategoryClient(props) {
  const { saved, toggle } = useSaved();
  return <CategoryView {...props} saved={saved} toggle={toggle} />;
}
