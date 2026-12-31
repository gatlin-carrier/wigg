import { useLocation, useParams, useSearchParams } from 'react-router-dom';
import { isFeatureFlagEnabled } from '@/lib/featureFlags';
import MediaDetails from '../MediaDetails';
import GameDetailsV2 from './GameDetailsV2';
import MediaDetailsV2 from './MediaDetailsV2';
import { isMediaDetailsV2Source } from './mediaDetailsV2Sources';

/**
 * Behind the wigg-2-0 flag, games, movies, TV and books get the 2.0 page. Anime (from AniList,
 * or from TMDB's anime row) and anything else keeps the current page.
 */
export default function MediaDetailsRoute() {
  const { source } = useParams<{ source: string }>();
  const [searchParams] = useSearchParams();
  const isAnime = (useLocation().state as { mediaType?: string } | null)?.mediaType === 'anime';
  const isWigg2Enabled = isFeatureFlagEnabled('wigg-2-0', { search: searchParams.toString() });

  if (isWigg2Enabled && source === 'game') return <GameDetailsV2 />;
  if (isWigg2Enabled && !isAnime && isMediaDetailsV2Source(source)) return <MediaDetailsV2 />;
  return <MediaDetails />;
}
