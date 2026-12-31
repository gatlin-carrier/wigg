import { supabase } from '@/integrations/supabase/client';
import {
  fetchCommunityContributions as fetchWithClient,
  type CommunityContributionIdentity,
  type CommunityContributionsResult,
} from '@shared/community/contributions';

// The reading itself lives in packages/shared, so the phone app shows the same answer.
export {
  formatContributionPosition,
  type CommunityContributionIdentity,
  type CommunityContributionPoint,
  type CommunityContributionsResult,
} from '@shared/community/contributions';

export function fetchCommunityContributions(
  identity: CommunityContributionIdentity,
  options: { limit?: number; includeReports?: boolean } = {},
): Promise<CommunityContributionsResult> {
  return fetchWithClient(supabase, identity, options);
}
