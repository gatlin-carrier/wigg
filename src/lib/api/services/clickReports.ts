import { supabase } from '@/integrations/supabase/client';
import type { Enums } from '@/integrations/supabase/types';
import type { AnyClickBucketId, ClickAspect, ClickOutcome } from '@shared/wigg/clickSummary';

export interface SaveClickReportParams {
  userId: string;
  mediaId: string;
  aspect: ClickAspect;
  outcome: ClickOutcome;
  /** Only when outcome is 'clicked'. */
  range: AnyClickBucketId | null;
  note?: string;
  spoiler: Enums<'spoiler_level'>;
}

/** One answer per person, title and aspect: answering again replaces the earlier one. */
export async function saveClickReport(params: SaveClickReportParams): Promise<void> {
  const note = params.note?.trim();
  const { error } = await supabase.from('click_reports').upsert(
    {
      user_id: params.userId,
      media_id: params.mediaId,
      aspect: params.aspect,
      outcome: params.outcome,
      click_range: params.outcome === 'clicked' ? params.range : null,
      note: note ? note.slice(0, 280) : null,
      spoiler: params.spoiler,
    },
    { onConflict: 'user_id,media_id,aspect' },
  );
  if (error) throw error;
}
