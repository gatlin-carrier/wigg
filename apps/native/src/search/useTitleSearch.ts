import { useCallback, useEffect, useState } from 'react';
import type { SearchResultItem } from '@shared/search/rankSearchResults';
import type { TitleFilter, TitleSearchResult } from '@shared/search/searchTitles';

export type SearchTitles = (query: string, filter: TitleFilter) => Promise<TitleSearchResult>;

type State =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'done'; items: SearchResultItem[]; failedCount: number };

/** Runs a title search whenever the query or filter changes, keeping only the newest answer. */
export function useTitleSearch(search: SearchTitles, query: string, filter: TitleFilter) {
  const [state, setState] = useState<State>({ status: 'idle' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const q = query.trim();
    if (!q) {
      setState({ status: 'idle' });
      return;
    }
    let current = true;
    setState({ status: 'loading' });
    search(q, filter)
      .then((result) => {
        if (current) setState({ status: 'done', ...result });
      })
      .catch(() => {
        if (current) setState({ status: 'done', items: [], failedCount: 1 });
      });
    return () => {
      current = false;
    };
  }, [search, query, filter, attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { state, retry };
}
