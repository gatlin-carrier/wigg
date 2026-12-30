import { supabase } from '@/integrations/supabase/client';
import { Constants, type Enums, type Json } from '@/integrations/supabase/types';
import type { RatedUnit } from '@/lib/wigg/unitPosition';
import { createApiResponse, createApiError } from '../base';

type SpoilerLevel = 'none' | 'light' | 'heavy';

const STORED_SPOILER = { none: '0', light: '1', heavy: '2' } as const;

interface SaveWiggRatingParams {
  mediaId: string;
  userId: string;
  unit: RatedUnit;
  value: number;
  /** How far through the title the unit is, from 0 to 100 */
  percent: number;
  tags: string[];
  spoilerLevel: SpoilerLevel;
}

interface SaveMediaParams {
  type: string;
  title: string;
  year?: number | null;
  duration?: number;
  chapterCount?: number;
  externalIds?: Json;
}

const isStoredMediaType = (type: string): type is Enums<'media_type'> =>
  Constants.public.Enums.media_type.some((stored) => stored === type);

export const wiggPersistenceService = {
  /** Saves a rating for one episode or chapter. Rating it again replaces the first one. */
  saveWiggRating: async (params: SaveWiggRatingParams) => {
    const { error } = await supabase.from('wigg_points').upsert({
      media_id: params.mediaId,
      user_id: params.userId,
      unit_kind: params.unit.kind,
      unit_season: params.unit.season,
      unit_number: params.unit.number,
      pos_kind: 'percent',
      pos_value: params.percent,
      tags: [`rating_${params.value}`, ...params.tags],
      spoiler: STORED_SPOILER[params.spoilerLevel]
    }, { onConflict: 'user_id,media_id,unit_season,unit_number' });

    if (error) {
      return createApiError(error.message);
    }

    return createApiResponse(null);
  },

  saveMoment: async (params: {
    mediaId: string;
    episodeId?: string;
    userId: string;
    anchorType: 'timestamp' | 'page' | 'panel';
    anchorValue: number;
    whyTags: string[];
    notes?: string;
    spoilerLevel: SpoilerLevel;
  }) => {
    const { error } = await supabase.from('wigg_points').insert({
      media_id: params.mediaId,
      episode_id: params.episodeId || null,
      user_id: params.userId,
      pos_kind: params.anchorType === 'timestamp' ? 'sec' : 'page',
      pos_value: params.anchorValue,
      tags: params.whyTags,
      reason_short: params.notes || undefined,
      spoiler: STORED_SPOILER[params.spoilerLevel]
    });

    if (error) {
      return createApiError(error.message);
    }

    return createApiResponse(null);
  },

  saveMediaToDatabase: async (params: SaveMediaParams) => {
    // The database has no manga or webtoon type yet, so it would refuse these.
    if (!isStoredMediaType(params.type)) {
      return createApiError(`WIGG can't save ${params.type} titles yet.`);
    }

    const { data: mediaId, error } = await supabase.rpc("upsert_media", {
      p_type: params.type,
      p_title: params.title,
      p_year: params.year ?? null,
      p_duration_sec: params.duration,
      p_pages: params.chapterCount,
      p_external_ids: params.externalIds
    });

    if (error) {
      return createApiError(error.message);
    }

    return createApiResponse(mediaId);
  }
};