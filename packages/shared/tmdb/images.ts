export type TmdbImageSize = 'w92' | 'w154' | 'w185' | 'w342' | 'w500' | 'w780' | 'original';

/** A TMDB poster or backdrop address, or undefined when TMDB has no picture. */
export function getImageUrl(path?: string | null, size: TmdbImageSize = 'w342') {
  if (!path) return undefined;
  return `https://image.tmdb.org/t/p/${size}${path}`;
}
