import type { WiggClient } from '../supabase/createWiggClient';
import type { Enums } from '../supabase/database.types';
import { formatDuration } from '../wigg/format';
import { isAnyClickBucketId, type ClickReport } from '../wigg/clickSummary';

// The community's ratings for one title, read with whichever client the app made
// (the website's or the phone app's), so both show the same answer.

export interface CommunityContributionIdentity {
  type: Enums<'media_type'>;
  title: string;
  externalId: string | number;
}

export interface CommunityContributionPoint {
  id: string;
  pos_kind: Enums<'pos_type'>;
  pos_value: number;
  /** Older TV ratings name the episode they were logged on. */
  unit_kind?: string | null;
  unit_number?: number | null;
}

export interface CommunityContributionsResult {
  points: CommunityContributionPoint[];
  count: number;
  /** 2.0 "when did it click" answers. Only filled when asked for with includeReports. */
  reports?: ClickReport[];
}

/** PostgREST and Postgres codes for a table that isn't there yet. */
const MISSING_TABLE_CODES = new Set(['PGRST205', '42P01']);

async function fetchClickReports(supabase: WiggClient, mediaIds: string[]): Promise<ClickReport[]> {
  const { data, error } = await supabase
    .from('click_reports')
    .select('aspect,outcome,click_range')
    .in('media_id', mediaIds)
    .limit(5000);

  if (error) {
    // Before the click_reports migration runs there are simply no 2.0 answers yet.
    if (MISSING_TABLE_CODES.has((error as { code?: string }).code ?? '')) return [];
    throw error;
  }

  return (data ?? []).map(row => ({
    aspect: row.aspect,
    outcome: row.outcome,
    click_range: isAnyClickBucketId(row.click_range) ? row.click_range : null,
  }));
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
  podcast: 'itunes_id',
  manga: 'mangadex_id',
};

const EXTERNAL_ID_KEYS = new Set([
  'igdb_id',
  'tmdb_id',
  'anilist_id',
  'openlibrary_id',
  'podcast_guid',
  'itunes_id',
  'mangadex_id',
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
  supabase: WiggClient,
  identity: CommunityContributionIdentity,
  options: { limit?: number; includeReports?: boolean } = {},
): Promise<CommunityContributionsResult> {
  const { limit = 50, includeReports = false } = options;
  const { data: mediaRows, error: mediaError } = await supabase
    .from('media')
    .select('id,external_ids')
    .eq('type', identity.type)
    .eq('title', identity.title);

  if (mediaError) throw mediaError;

  const mediaIds = ((mediaRows ?? []) as MediaIdentityRow[])
    .filter(row => matchesMediaIdentity(row, identity))
    .map(row => row.id);
  if (mediaIds.length === 0) return { points: [], count: 0, ...(includeReports ? { reports: [] } : {}) };

  const [{ data, error, count }, reports] = await Promise.all([
    supabase
      .from('wigg_points')
      .select('id,pos_kind,pos_value,unit_kind,unit_number', { count: 'exact' })
      .in('media_id', mediaIds)
      .order('pos_value', { ascending: true })
      .limit(limit),
    includeReports ? fetchClickReports(supabase, mediaIds) : Promise.resolve(undefined),
  ]);

  if (error) throw error;

  const points = (data ?? [])
    .map(point => ({
      id: point.id,
      pos_kind: point.pos_kind,
      pos_value: Number(point.pos_value),
      unit_kind: point.unit_kind ?? null,
      unit_number: point.unit_number ?? null,
    }))
    .sort((a, b) => a.pos_value - b.pos_value);

  return { points, count: count ?? points.length, ...(reports ? { reports } : {}) };
}

export function formatContributionPosition(point: CommunityContributionPoint): string {
  if (point.pos_kind === 'percent') return `${Math.round(point.pos_value)}%`;
  if (point.pos_kind === 'page') {
    return `${point.pos_value} page${point.pos_value === 1 ? '' : 's'}`;
  }
  return formatDuration(point.pos_value);
}
