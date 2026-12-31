import { searchBooks } from '@shared/openlibrary/books';
import { searchTitles, type TitleFilter, type TitleSearchSources } from '@shared/search/searchTitles';
import { fetchTmdb } from '@shared/tmdb/fetchTmdb';
import { supabase, supabaseConfig } from './supabase';

// The same sources as wigg.app's 2.0 search: games and TMDB through WIGG's
// Supabase functions (their keys stay on the server), books from Open Library.
const sources: TitleSearchSources = {
  games: async (q) => {
    const { data, error } = await supabase.functions.invoke('search-games', { body: { q, limit: 20 } });
    if (error) throw error;
    return Array.isArray(data?.games) ? data.games : [];
  },
  tmdb: (q) =>
    fetchTmdb<{ results?: unknown }>(supabaseConfig, '/search/multi', {
      query: q,
      page: 1,
      include_adult: false,
      language: 'en-US',
    }),
  books: (q) => searchBooks(q, 20),
};

export const searchAllTitles = (query: string, filter: TitleFilter) => searchTitles(sources, query, filter);
