import { mapBookResults, mapGameResults, mapTmdbResults } from './mapProviderResults';
import { rankSearchResults, type SearchResultItem } from './rankSearchResults';

export type TitleFilter = 'all' | 'games' | 'tv' | 'movies' | 'books';

/**
 * Where each kind of title comes from. The website and the phone app each pass
 * their own callers (Supabase functions for games and TMDB, Open Library for books).
 */
export interface TitleSearchSources {
  games: (query: string) => Promise<unknown>;
  tmdb: (query: string) => Promise<{ results?: unknown } | undefined>;
  books: (query: string) => Promise<unknown>;
}

export interface TitleSearchResult {
  items: SearchResultItem[];
  /** How many sources failed, so a screen can offer to try again. */
  failedCount: number;
}

const usesGames = (filter: TitleFilter) => filter === 'all' || filter === 'games';
const usesTmdb = (filter: TitleFilter) => filter === 'all' || filter === 'tv' || filter === 'movies';
const usesBooks = (filter: TitleFilter) => filter === 'all' || filter === 'books';

/** Searches the sources a filter needs, side by side, and ranks the titles together. */
export async function searchTitles(
  sources: TitleSearchSources,
  query: string,
  filter: TitleFilter
): Promise<TitleSearchResult> {
  const q = query.trim();
  if (!q) return { items: [], failedCount: 0 };

  const tmdbFilter = filter === 'tv' ? 'tv' : filter === 'movies' ? 'movies' : 'all';
  const calls: Array<Promise<SearchResultItem[]>> = [];
  if (usesGames(filter)) calls.push(sources.games(q).then(mapGameResults));
  if (usesTmdb(filter)) calls.push(sources.tmdb(q).then((data) => mapTmdbResults(data?.results, tmdbFilter)));
  if (usesBooks(filter)) calls.push(sources.books(q).then(mapBookResults));

  const settled = await Promise.allSettled(calls);
  const items = settled.flatMap((r) => (r.status === 'fulfilled' ? r.value : []));
  const failedCount = settled.filter((r) => r.status === 'rejected').length;

  return { items: rankSearchResults(items, q), failedCount };
}
