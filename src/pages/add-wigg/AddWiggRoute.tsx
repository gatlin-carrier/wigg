import { useLocation, useSearchParams } from 'react-router-dom';
import { isFeatureFlagEnabled } from '@/lib/featureFlags';
import AddWigg from '../AddWigg';
import RatingFlowV2, { type RatingFlowState } from './RatingFlowV2';

/** Games get the quick 2.0 flow behind wigg-2-0; "Advanced options" and other media keep the current page. */
export default function AddWiggRoute() {
  const [searchParams] = useSearchParams();
  const state = useLocation().state as RatingFlowState | null;
  const isWigg2Enabled = isFeatureFlagEnabled('wigg-2-0', { search: searchParams.toString() });

  if (isWigg2Enabled && state?.media?.type === 'game' && !state.advanced) {
    return <RatingFlowV2 media={state.media} draft={state.clickDraft} />;
  }
  return <AddWigg />;
}
