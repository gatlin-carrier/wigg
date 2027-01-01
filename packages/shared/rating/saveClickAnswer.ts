import type { WiggClient } from '../supabase/createWiggClient';
import type { Json } from '../supabase/database.types';
import type { TitleDetails } from '../titles/titleDetails';
import type { AnyClickBucketId, ClickAspect, ClickOutcome } from '../wigg/clickSummary';

/** A range, or the two answers that aren't a range. */
export type ClickAnswerChoice = AnyClickBucketId | 'never' | 'still_playing';

export interface SaveClickAnswerParams {
  userId: string;
  details: TitleDetails;
  aspect: ClickAspect;
  answer: ClickAnswerChoice;
  note?: string;
  /** Omit both fields when the client does not edit notes. */
  spoiler?: boolean;
}

export function outcomeOf(answer: ClickAnswerChoice): ClickOutcome {
  return answer === 'never' || answer === 'still_playing' ? answer : 'clicked';
}

/**
 * The catalog row a title's rating goes on, named exactly as wigg.app's 2.0 pages
 * name it, so a rating from the phone lands on the same title as one from the web.
 */
export function mediaRecordFor(details: TitleDetails) {
  const id = details.community.externalId;
  const numericId = Number(id);
  const externalIds: Record<string, string | number> =
    details.kind === 'game'
      ? { search_title: details.title }
      : details.kind === 'book'
        ? { openlibrary_id: String(id) }
        : Number.isNaN(numericId)
          ? {}
          : details.kind === 'movie'
            ? { tmdb_id: numericId, tmdb_media_type: 'movie' }
            : { tmdb_id: numericId };

  return {
    type: details.kind,
    title: details.title,
    year: details.year ? Number.parseInt(details.year, 10) : undefined,
    duration: details.durationSec,
    externalIds,
  };
}

/** Saves one answer per person, title and aspect; answering again replaces the earlier one. */
export async function saveClickAnswer(client: WiggClient, params: SaveClickAnswerParams): Promise<void> {
  const media = mediaRecordFor(params.details);
  const { data: mediaId, error: mediaError } = await client.rpc('upsert_media', {
    p_type: media.type,
    p_title: media.title,
    p_year: media.year ?? null,
    p_duration_sec: media.duration,
    p_pages: undefined,
    p_external_ids: (Object.keys(media.externalIds).length ? media.externalIds : undefined) as Json | undefined,
  });
  if (mediaError) throw new Error(mediaError.message);
  if (!mediaId) throw new Error('The title could not be saved.');

  const outcome = outcomeOf(params.answer);
  const note = params.note?.trim();
  const { error } = await client.from('click_reports').upsert(
    {
      user_id: params.userId,
      media_id: mediaId,
      aspect: params.aspect,
      outcome,
      click_range: outcome === 'clicked' ? (params.answer as AnyClickBucketId) : null,
      // PostgREST only updates sent columns on conflict. Keep notes authored on the website.
      ...(params.note === undefined && params.spoiler === undefined
        ? {}
        : { note: note ? note.slice(0, 280) : null, spoiler: params.spoiler ? '1' as const : '0' as const }),
    },
    { onConflict: 'user_id,media_id,aspect' }
  );
  if (error) throw error;
}
