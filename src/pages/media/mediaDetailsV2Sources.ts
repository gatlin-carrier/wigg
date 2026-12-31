/** The sources with a 2.0 movie, TV or book page. Games have their own page. */
export type MediaDetailsV2Source = 'tmdb' | 'tmdb-movie' | 'tmdb-tv' | 'openlibrary';

export function isMediaDetailsV2Source(source: string | undefined): source is MediaDetailsV2Source {
  return source === 'tmdb' || source === 'tmdb-movie' || source === 'tmdb-tv' || source === 'openlibrary';
}
