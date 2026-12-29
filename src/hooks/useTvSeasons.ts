import { useQuery } from '@tanstack/react-query';
import { getTvSeasons } from '@/integrations/tmdb/client';
import type { MediaSearchResult } from '@/components/media/MediaSearch';

export interface TvSeason {
  id: number;
  name: string;
  season_number: number;
  episode_count?: number;
}

/** The seasons TMDB lists for a show, without the specials. */
export function useTvSeasons(media: MediaSearchResult | null) {
  const tmdbId = media?.type === 'tv' || media?.type === 'anime' ? media.externalIds?.tmdb_id : undefined;

  return useQuery({
    queryKey: ['tv-seasons', media?.id],
    queryFn: async (): Promise<TvSeason[]> => {
      if (!tmdbId) return [];
      const seasons: TvSeason[] = await getTvSeasons(tmdbId);
      return seasons.filter((season) => season.season_number > 0);
    },
    enabled: !!tmdbId,
    staleTime: 1000 * 60 * 60 * 24, // Season data rarely changes
  });
}
