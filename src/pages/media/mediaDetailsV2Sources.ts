/** The sources with a 2.0 title page other than games, which have their own page. */
export const MEDIA_DETAILS_V2_SOURCES = ['tmdb', 'tmdb-movie', 'tmdb-tv', 'openlibrary', 'mangadex', 'podcast'] as const;

export type MediaDetailsV2Source = (typeof MEDIA_DETAILS_V2_SOURCES)[number];

export function isMediaDetailsV2Source(source: string | undefined): source is MediaDetailsV2Source {
  return MEDIA_DETAILS_V2_SOURCES.some(known => known === source);
}
