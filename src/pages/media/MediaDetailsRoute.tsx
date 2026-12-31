import { useParams, useSearchParams } from 'react-router-dom';
import { isFeatureFlagEnabled } from '@/lib/featureFlags';
import MediaDetails from '../MediaDetails';
import GameDetailsV2 from './GameDetailsV2';
import MediaDetailsV2 from './MediaDetailsV2';
import { isMediaDetailsV2Source } from './mediaDetailsV2Sources';

/**
 * With wigg-2-0 on, games, movies, TV (anime included, which comes from TMDB), books, manga and
 * podcasts get the 2.0 page. Anything else, like an old AniList link, keeps the current page.
 */
export default function MediaDetailsRoute() {
  const { source } = useParams<{ source: string }>();
  const [searchParams] = useSearchParams();
  const isWigg2Enabled = isFeatureFlagEnabled('wigg-2-0', { search: searchParams.toString() });

  if (isWigg2Enabled && source === 'game') return <GameDetailsV2 />;
  if (isWigg2Enabled && isMediaDetailsV2Source(source)) return <MediaDetailsV2 />;
  return <MediaDetails />;
}
