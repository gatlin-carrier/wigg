import { useLocation, useSearchParams } from 'react-router-dom';
import { isFeatureFlagEnabled } from '@/lib/featureFlags';
import { clickScaleFor } from '@shared/wigg/clickSummary';
import AddWigg from '../AddWigg';
import RatingFlowV2, { type RatingFlowState } from './RatingFlowV2';

/**
 * Games, movies, TV, books, manga and podcasts get the quick 2.0 flow behind wigg-2-0;
 * "Advanced options" and other media (like webtoons) keep the current page.
 */
export default function AddWiggRoute() {
  const [searchParams] = useSearchParams();
  const state = useLocation().state as RatingFlowState | null;
  const isWigg2Enabled = isFeatureFlagEnabled('wigg-2-0', { search: searchParams.toString() });

  if (isWigg2Enabled && state?.media && clickScaleFor(state.media.type) && !state.advanced) {
    return <RatingFlowV2 media={state.media} draft={state.clickDraft} />;
  }
  return <AddWigg />;
}
