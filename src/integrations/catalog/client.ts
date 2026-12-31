import { supabaseConfig } from '@/integrations/supabase/config';

/** A manga from MangaDex, as WIGG's catalog function returns it. */
export interface CatalogManga {
  id: string;
  title: string;
  year?: number;
  status?: string;
  description?: string;
  coverFile?: string;
  authors: string[];
  genres: string[];
  lastChapter?: number;
}

/** A podcast from Apple's podcast directory, as WIGG's catalog function returns it. */
export interface CatalogPodcast {
  id: string;
  title: string;
  publisher?: string;
  artwork?: string;
  genres: string[];
  episodeCount?: number;
  latestEpisodeAt?: string;
  url?: string;
}

function catalogUrl(path: string, params?: Record<string, string>): string {
  const base = supabaseConfig.url.replace(/\/$/, '');
  const qs = params ? `?${new URLSearchParams(params).toString()}` : '';
  return `${base}/functions/v1/catalog${path}${qs}`;
}

async function catalogGet<T>(path: string, params?: Record<string, string>): Promise<T> {
  const { anonKey } = supabaseConfig;
  const res = await fetch(catalogUrl(path, params), {
    headers: anonKey ? { apikey: anonKey, Authorization: `Bearer ${anonKey}` } : {},
  });
  if (!res.ok) throw new Error(`Catalog ${res.status}`);
  return res.json() as Promise<T>;
}

export async function searchManga(q: string): Promise<CatalogManga[]> {
  const data = await catalogGet<{ results?: CatalogManga[] }>('/manga/search', { q });
  return Array.isArray(data.results) ? data.results : [];
}

export async function getManga(id: string): Promise<CatalogManga> {
  const data = await catalogGet<{ manga?: CatalogManga }>(`/manga/${encodeURIComponent(id)}`);
  if (!data.manga?.id) throw new Error('Manga not found');
  return data.manga;
}

/** MangaDex asks apps not to hotlink its covers, so they come through WIGG's function. */
export function mangaCoverUrl(manga: Pick<CatalogManga, 'id' | 'coverFile'>): string | undefined {
  if (!manga.coverFile) return undefined;
  return catalogUrl(`/manga-cover/${encodeURIComponent(manga.id)}/${encodeURIComponent(manga.coverFile)}`);
}

export async function searchPodcastShows(q: string): Promise<CatalogPodcast[]> {
  const data = await catalogGet<{ results?: CatalogPodcast[] }>('/podcasts/search', { q });
  return Array.isArray(data.results) ? data.results : [];
}

export async function getPodcast(id: string): Promise<CatalogPodcast> {
  const data = await catalogGet<{ podcast?: CatalogPodcast }>(`/podcasts/${encodeURIComponent(id)}`);
  if (!data.podcast?.id) throw new Error('Podcast not found');
  return data.podcast;
}
