import { useParams, useSearchParams } from 'react-router-dom';
import { isFeatureFlagEnabled } from '@/lib/featureFlags';
import MediaDetails from '../MediaDetails';
import GameDetailsV2 from './GameDetailsV2';

/** Games get the 2.0 page behind the wigg-2-0 flag; everything else keeps the current page. */
export default function MediaDetailsRoute() {
  const { source } = useParams<{ source: string }>();
  const [searchParams] = useSearchParams();
  const isWigg2Enabled = isFeatureFlagEnabled('wigg-2-0', { search: searchParams.toString() });

  if (isWigg2Enabled && source === 'game') return <GameDetailsV2 />;
  return <MediaDetails />;
}
