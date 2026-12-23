'use client';

import { useEffect, useState } from 'react';
import { buildSearchIndex } from '@/lib/catalog';

let indexPromise = null;
let cachedIndex = null;

function loadSearchIndex() {
  if (cachedIndex) return Promise.resolve(cachedIndex);
  if (!indexPromise) {
    indexPromise = fetch('/api/catalog')
      .then((res) => {
        if (!res.ok) throw new Error(`Catalog request failed (${res.status})`);
        return res.json();
      })
      .then((data) => {
        cachedIndex = buildSearchIndex(Array.isArray(data?.results) ? data.results : []);
        return cachedIndex;
      })
      .catch((err) => {
        indexPromise = null;
        throw err;
      });
  }
  return indexPromise;
}

/** Lazily loads the slim search index the first time search is opened. */
export function useSearchIndex(enabled) {
  const [state, setState] = useState(() => ({
    index: cachedIndex || [],
    status: cachedIndex ? 'ready' : 'idle',
  }));

  useEffect(() => {
    if (!enabled || cachedIndex) {
      if (cachedIndex) setState({ index: cachedIndex, status: 'ready' });
      return undefined;
    }
    let active = true;
    setState((prev) => ({ ...prev, status: 'loading' }));
    loadSearchIndex()
      .then((index) => {
        if (active) setState({ index, status: 'ready' });
      })
      .catch(() => {
        if (active) setState({ index: [], status: 'error' });
      });
    return () => {
      active = false;
    };
  }, [enabled]);

  return state;
}
