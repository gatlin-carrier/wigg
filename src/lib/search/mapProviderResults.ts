import { getImageUrl } from '@/integrations/tmdb/client';
import type { SearchResultItem } from './rankSearchResults';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function toYear(value: unknown): string | number | undefined {
  return typeof value === 'number' || typeof value === 'string' ? value : undefined;
}

export function mapGameResults(raw: unknown): SearchResultItem[] {
  if (!Array.isArray(raw)) return [];
  const items: SearchResultItem[] = [];

  for (const entry of raw) {
    if (!isRecord(entry)) continue;
    const id = entry.id;
    const name = entry.name;
    if ((typeof id !== 'number' && typeof id !== 'string') || id === '') continue;
    if (typeof name !== 'string' || !name) continue;

    items.push({
      id: String(id),
      title: name,
      type: 'game',
      providerLabel: 'IGDB',
      url: `/media/game/${id}`,
      imageUrl: typeof entry.cover === 'string' && entry.cover ? entry.cover : undefined,
      year: toYear(entry.releaseDate),
      popularity: typeof entry.rating === 'number' ? entry.rating : 0,
    });
  }

  return items;
}

export function mapTmdbResults(
  raw: unknown,
  typeFilter: 'all' | 'tv' | 'movies',
): SearchResultItem[] {
  if (!Array.isArray(raw)) return [];
  const items: SearchResultItem[] = [];

  for (const entry of raw) {
    if (!isRecord(entry)) continue;
    const id = entry.id;
    if (id === undefined || id === null || (typeof id !== 'number' && typeof id !== 'string')) continue;
    const mediaType = entry.media_type;
    if (typeFilter === 'tv' && mediaType !== 'tv') continue;
    if (typeFilter === 'movies' && mediaType !== 'movie') continue;
    if (mediaType !== 'tv' && mediaType !== 'movie') continue;

    const isTv = mediaType === 'tv';
    const rawTitle = (isTv ? entry.name : entry.title) || entry.name || entry.title;
    const title = typeof rawTitle === 'string' && rawTitle ? rawTitle : 'Untitled';
    const date = (isTv ? entry.first_air_date : entry.release_date) || '';

    items.push({
      id: String(id),
      title,
      type: isTv ? 'tv' : 'movie',
      providerLabel: 'TMDB',
      url: `/media/${isTv ? 'tmdb-tv' : 'tmdb'}/${id}`,
      imageUrl: getImageUrl(typeof entry.poster_path === 'string' ? entry.poster_path : undefined, 'w342'),
      year: typeof date === 'string' && date ? date.slice(0, 4) : undefined,
      popularity: typeof entry.vote_average === 'number' ? entry.vote_average * 10 : 0,
    });
  }

  return items;
}

export function mapBookResults(raw: unknown): SearchResultItem[] {
  if (!Array.isArray(raw)) return [];
  const items: SearchResultItem[] = [];

  for (const entry of raw) {
    if (!isRecord(entry)) continue;
    const id = entry.id;
    const title = entry.title;
    if (!id || typeof title !== 'string' || !title) continue;

    items.push({
      id: String(id),
      title,
      type: 'book',
      providerLabel: 'Open Library',
      url: `/media/openlibrary/${encodeURIComponent(String(id))}`,
      imageUrl: typeof entry.cover_url === 'string' && entry.cover_url ? entry.cover_url : undefined,
      year: toYear(entry.year),
      popularity: 0,
    });
  }

  return items;
}
