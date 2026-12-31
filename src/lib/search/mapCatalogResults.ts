import { mangaCoverUrl, type CatalogManga, type CatalogPodcast } from '@/integrations/catalog/client';
import type { SearchResultItem } from '@shared/search/rankSearchResults';

// Manga (MangaDex) and podcasts (Apple) come from WIGG's own catalog function,
// which only the website calls so far, so their mapping stays out of packages/shared.

export function mapMangaResults(raw: CatalogManga[] | undefined): SearchResultItem[] {
  if (!Array.isArray(raw)) return [];
  // MangaDex returns results most relevant first; keep that order as a small popularity nudge.
  return raw
    .filter(manga => manga?.id && manga.title)
    .map((manga, index) => ({
      id: manga.id,
      title: manga.title,
      type: 'manga' as const,
      providerLabel: 'MangaDex',
      url: `/media/mangadex/${encodeURIComponent(manga.id)}`,
      imageUrl: mangaCoverUrl(manga),
      year: manga.year,
      popularity: Math.max(0, 40 - index * 2),
    }));
}

export function mapPodcastResults(raw: CatalogPodcast[] | undefined): SearchResultItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(show => show?.id && show.title)
    .map((show, index) => ({
      id: show.id,
      title: show.title,
      type: 'podcast' as const,
      providerLabel: 'Apple Podcasts',
      url: `/media/podcast/${encodeURIComponent(show.id)}`,
      imageUrl: show.artwork,
      year: show.latestEpisodeAt ? show.latestEpisodeAt.slice(0, 4) : undefined,
      popularity: Math.max(0, 40 - index * 2),
    }));
}
