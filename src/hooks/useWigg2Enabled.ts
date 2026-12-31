import { useLocation } from 'react-router-dom';
import { isFeatureFlagEnabled } from '@/lib/featureFlags';

/** True on any page while the WIGG 2.0 flag is on (it stays on once a link turns it on). */
export function useWigg2Enabled(): boolean {
  const location = useLocation();
  return isFeatureFlagEnabled('wigg-2-0', { search: location.search });
}
