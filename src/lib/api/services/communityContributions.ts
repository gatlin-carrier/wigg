import { supabase } from '@/integrations/supabase/client';
import { formatDuration } from '@/lib/wigg/format';
import type { Enums } from '@/integrations/supabase/types';

export interface CommunityContributionIdentity {
  type: Enums<'media_type'>;
  title: string;
  externalId: string | number;
}

export interface CommunityContributionPoint {
  id: string;
  pos_kind: Enums<'pos_type'>;
  pos_value: number;
}

export interface CommunityContributionsResult {
  points: CommunityContributionPoint[];
  count: number;
}

interface MediaIdentityRow {
  id: string;
  external_ids: unknown;
}

const PRIMARY_EXTERNAL_KEYS: Record<Enums<'media_type'>, string> = {
  game: 'igdb_id',
  movie: 'tmdb_id',
  tv: 'tmdb_id',
  anime: 'anilist_id',
  book: 'openlibrary_id',
  podcast: 'podcast_guid',
};

const EXTERNAL_ID_KEYS = new Set([
  'igdb_id',
  'tmdb_id',
  'anilist_id',
  'openlibrary_id',
  'podcast_guid',
]);

function externalIdsOf(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

function matchesMediaIdentity(
  row: MediaIdentityRow,
  identity: CommunityContributionIdentity,
): boolean {
  const externalIds = externalIdsOf(row.external_ids);
  const primaryKey = PRIMARY_EXTERNAL_KEYS[identity.type];
  const primaryValue = externalIds[primaryKey]
    ?? (identity.type === 'game' ? externalIds.tmdb_id : undefined);

  if (primaryValue !== undefined && primaryValue !== null) {
    return String(primaryValue) === String(identity.externalId);
  }
  if (externalIds.search_title !== undefined && externalIds.search_title !== null) {
    return externalIds.search_title === identity.title;
  }
  return !Object.keys(externalIds).some(key => EXTERNAL_ID_KEYS.has(key));
}

export async function fetchCommunityContributions(
  identity: CommunityContributionIdentity,
  options: { limit?: number } = {},
): Promise<CommunityContributionsResult> {
  const { limit = 50 } = options;
  const { data: mediaRows, error: mediaError } = await supabase
    .from('media')
    .select('id,external_ids')
    .eq('type', identity.type)
    .eq('title', identity.title);

  if (mediaError) throw mediaError;

  const mediaIds = ((mediaRows ?? []) as MediaIdentityRow[])
    .filter(row => matchesMediaIdentity(row, identity))
    .map(row => row.id);
  if (mediaIds.length === 0) return { points: [], count: 0 };

  const { data, error, count } = await supabase
    .from('wigg_points')
    .select('id,pos_kind,pos_value', { count: 'exact' })
    .in('media_id', mediaIds)
    .order('pos_value', { ascending: true })
    .limit(limit);

  if (error) throw error;

  const points = (data ?? [])
    .map(point => ({
      id: point.id,
      pos_kind: point.pos_kind,
      pos_value: Number(point.pos_value),
    }))
    .sort((a, b) => a.pos_value - b.pos_value);

  return { points, count: count ?? points.length };
}

export function formatContributionPosition(point: CommunityContributionPoint): string {
  if (point.pos_kind === 'percent') return `${Math.round(point.pos_value)}%`;
  if (point.pos_kind === 'page') {
    return `${point.pos_value} page${point.pos_value === 1 ? '' : 's'}`;
  }
  return formatDuration(point.pos_value);
}
