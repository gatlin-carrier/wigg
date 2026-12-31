import type { TitleFilter } from '@shared/search/searchTitles';

export const FILTERS: Array<{ value: TitleFilter; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'games', label: 'Games' },
  { value: 'tv', label: 'TV' },
  { value: 'movies', label: 'Movies' },
  { value: 'books', label: 'Books' },
];

export function toFilter(value: unknown): TitleFilter {
  return FILTERS.some((f) => f.value === value) ? (value as TitleFilter) : 'all';
}
