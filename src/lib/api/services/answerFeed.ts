import { supabase } from '@/integrations/supabase/client';
import type { Enums } from '@/integrations/supabase/types';
import { formatContributionPosition } from '@/lib/api/services/communityContributions';
import {
  clickBucketOfPoint,
  clickHeadline,
  clickScaleFor,
  isAnyClickBucketId,
  type ClickOutcome,
} from '@shared/wigg/clickSummary';

export type FeedMediaType = 'movie' | 'tv' | 'game' | 'book' | 'manga' | 'podcast';

/** One answer in the feed, from the 2.0 flow or an older rating, in words. */
export interface FeedAnswer {
  id: string;
  createdAt: string;
  username?: string;
  title: string;
  type: Enums<'media_type'>;
  /** The title's 2.0 page, when the catalog row says which source it came from. */
  href?: string;
  /** "20–30 minutes in", "Still playing", "Never clicked". */
  answer: string;
  /** Whether `answer` names when it clicked, so the page can mark it. */
  clicked: boolean;
  note?: string;
  spoiler: boolean;
}

interface MediaRow {
  title: string;
  type: Enums<'media_type'>;
  external_ids: unknown;
}

interface ProfileRow {
  username: string | null;
}

const STILL: Record<string, string> = {
  game: 'Still playing',
  movie: 'Still watching',
  tv: 'Still watching',
  book: 'Still reading',
  manga: 'Still reading',
  podcast: 'Still listening',
};

/** Rows to read from each table; the feed shows the newest of both. */
const FEED_SIZE = 40;

function externalIdsOf(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

/** The 2.0 page for a catalog row, from the id of the source it came from. */
export function titlePagePathFor(type: string, externalIds: unknown): string | undefined {
  const ids = externalIdsOf(externalIds);
  const id = (key: string) => {
    const value = ids[key];
    return value === undefined || value === null || value === '' ? undefined : encodeURIComponent(String(value));
  };
  if (type === 'movie' && id('tmdb_id')) return `/media/tmdb/${id('tmdb_id')}`;
  if (type === 'tv' && id('tmdb_id')) return `/media/tmdb-tv/${id('tmdb_id')}`;
  if (type === 'book' && id('openlibrary_id')) return `/media/openlibrary/${id('openlibrary_id')}`;
  if (type === 'game' && id('igdb_id')) return `/media/game/${id('igdb_id')}`;
  if (type === 'manga' && id('mangadex_id')) return `/media/mangadex/${id('mangadex_id')}`;
  if (type === 'podcast' && id('itunes_id')) return `/media/podcast/${id('itunes_id')}`;
  return undefined;
}

/** Older ratings saved a made-up note like "Gets good at 1h 0m - Rating: 0"; it repeats the answer. */
const GENERATED_NOTE = /^Gets good at .+ - Rating: \d+$/;

function realNote(note: string | null | undefined): string | undefined {
  const trimmed = note?.trim();
  return trimmed && !GENERATED_NOTE.test(trimmed) ? trimmed : undefined;
}

function reportAnswer(type: string, outcome: ClickOutcome, range: unknown): { answer: string; clicked: boolean } {
  if (outcome === 'never') return { answer: 'Never clicked', clicked: false };
  if (outcome === 'still_playing') return { answer: STILL[type] ?? 'Still going', clicked: false };
  const scale = clickScaleFor(type);
  if (scale && isAnyClickBucketId(range)) return { answer: clickHeadline(range, scale), clicked: true };
  return { answer: 'Clicked', clicked: true };
}

function pointAnswer(
  type: string,
  point: { pos_kind: Enums<'pos_type'>; pos_value: number; unit_kind: string | null; unit_number: number | null },
): string {
  const scale = clickScaleFor(type);
  const bucket = scale ? clickBucketOfPoint(scale, point) : undefined;
  if (scale && bucket) return clickHeadline(bucket, scale);
  return `Clicked at ${formatContributionPosition({ id: '', pos_kind: point.pos_kind, pos_value: point.pos_value })}`;
}

/**
 * The newest answers on WIGG, 2.0 answers and older ratings together, newest first.
 * With a user id, only that person's answers.
 */
export async function fetchAnswerFeed(
  options: { type?: FeedMediaType; userId?: string } = {},
): Promise<FeedAnswer[]> {
  const { type, userId } = options;
  let reportsQuery = supabase
    .from('click_reports')
    .select('id,outcome,click_range,note,spoiler,created_at,media!inner(title,type,external_ids),profiles!inner(username)')
    .order('created_at', { ascending: false })
    .limit(FEED_SIZE);
  let pointsQuery = supabase
    .from('wigg_points')
    .select('id,pos_kind,pos_value,unit_kind,unit_number,reason_short,spoiler,created_at,media!inner(title,type,external_ids),profiles!inner(username)')
    .order('created_at', { ascending: false })
    .limit(FEED_SIZE);
  if (type) {
    reportsQuery = reportsQuery.eq('media.type', type);
    pointsQuery = pointsQuery.eq('media.type', type);
  }
  if (userId) {
    reportsQuery = reportsQuery.eq('user_id', userId);
    pointsQuery = pointsQuery.eq('user_id', userId);
  }

  const [reports, points] = await Promise.all([reportsQuery, pointsQuery]);
  if (reports.error) throw reports.error;
  if (points.error) throw points.error;

  const fromReports: FeedAnswer[] = (reports.data ?? []).map(row => {
    const media = row.media as unknown as MediaRow;
    const profile = row.profiles as unknown as ProfileRow | null;
    return {
      id: `report:${row.id}`,
      createdAt: row.created_at,
      username: profile?.username ?? undefined,
      title: media.title,
      type: media.type,
      href: titlePagePathFor(media.type, media.external_ids),
      ...reportAnswer(media.type, row.outcome as ClickOutcome, row.click_range),
      note: row.note ?? undefined,
      spoiler: row.spoiler !== '0',
    };
  });

  const fromPoints: FeedAnswer[] = (points.data ?? []).map(row => {
    const media = row.media as unknown as MediaRow;
    const profile = row.profiles as unknown as ProfileRow | null;
    return {
      id: `point:${row.id}`,
      createdAt: row.created_at,
      username: profile?.username ?? undefined,
      title: media.title,
      type: media.type,
      href: titlePagePathFor(media.type, media.external_ids),
      answer: pointAnswer(media.type, {
        pos_kind: row.pos_kind,
        pos_value: Number(row.pos_value),
        unit_kind: row.unit_kind,
        unit_number: row.unit_number,
      }),
      clicked: true,
      note: realNote(row.reason_short),
      spoiler: row.spoiler !== '0',
    };
  });

  return [...fromReports, ...fromPoints]
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    .slice(0, FEED_SIZE);
}
