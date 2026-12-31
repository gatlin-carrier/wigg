import type { Enums } from '@/integrations/supabase/types';

/** Fewer timed ratings than this and the game page says it's too early to call. */
export const MIN_RATINGS_FOR_ANSWER = 3;

export type ClickBucketId =
  | 'immediately'
  | 'first-hour'
  | '1-3h'
  | '3-5h'
  | '5-10h'
  | '10-20h'
  | '20h+';

interface ClickBucketDefinition {
  id: ClickBucketId;
  /** Label in the distribution, matching the rating flow's choices (#79). */
  label: string;
  /** Headline when this range is the answer. */
  headline: string;
  /** Upper bound in seconds, exclusive. */
  below: number;
}

const HOUR = 3600;

export const CLICK_BUCKETS: readonly ClickBucketDefinition[] = [
  { id: 'immediately', label: 'Immediately', headline: 'Right away', below: 10 * 60 },
  { id: 'first-hour', label: 'Within the first hour', headline: 'In the first hour', below: HOUR },
  { id: '1-3h', label: '1–3 hours', headline: '1–3 hours in', below: 3 * HOUR },
  { id: '3-5h', label: '3–5 hours', headline: '3–5 hours in', below: 5 * HOUR },
  { id: '5-10h', label: '5–10 hours', headline: '5–10 hours in', below: 10 * HOUR },
  { id: '10-20h', label: '10–20 hours', headline: '10–20 hours in', below: 20 * HOUR },
  { id: '20h+', label: '20+ hours', headline: 'After 20+ hours', below: Number.POSITIVE_INFINITY },
];

export interface ClickPoint {
  pos_kind: Enums<'pos_type'>;
  pos_value: number;
}

export interface ClickSummary {
  /** 'none': nobody rated. 'early': too few timed ratings to answer. 'answer': enough to answer. */
  status: 'none' | 'early' | 'answer';
  /** Every rating for the title, as the database counts them. */
  count: number;
  /** Ratings with a play time, the only ones a time answer can use. */
  timedCount: number;
  /** Half of the timed ratings say it clicked by this many seconds. Only with an answer. */
  halfwaySec?: number;
  /** The range holding halfwaySec. Only with an answer. */
  bucketId?: ClickBucketId;
  buckets: Array<{ id: ClickBucketId; label: string; count: number }>;
}

function bucketFor(seconds: number): ClickBucketDefinition {
  return CLICK_BUCKETS.find(bucket => seconds < bucket.below) ?? CLICK_BUCKETS[CLICK_BUCKETS.length - 1];
}

export function clickHeadline(bucketId: ClickBucketId): string {
  return CLICK_BUCKETS.find(bucket => bucket.id === bucketId)?.headline ?? '';
}

/**
 * Turns a game's ratings into "when does it get good": only real play times count,
 * and with too few of them there is no answer rather than a guess.
 */
export function summarizeClickPoints(points: readonly ClickPoint[], totalCount: number): ClickSummary {
  const times = points
    .filter(point => point.pos_kind === 'sec' && Number.isFinite(point.pos_value) && point.pos_value >= 0)
    .map(point => point.pos_value)
    .sort((a, b) => a - b);

  const counts = new Map<ClickBucketId, number>();
  for (const seconds of times) {
    const id = bucketFor(seconds).id;
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }

  const count = Math.max(totalCount, points.length);
  const buckets = CLICK_BUCKETS.map(bucket => ({
    id: bucket.id,
    label: bucket.label,
    count: counts.get(bucket.id) ?? 0,
  }));

  if (count === 0) return { status: 'none', count: 0, timedCount: 0, buckets };
  if (times.length < MIN_RATINGS_FOR_ANSWER) {
    return { status: 'early', count, timedCount: times.length, buckets };
  }

  // The smallest time that at least half of the ratings are at or below.
  const halfwaySec = times[Math.ceil(times.length / 2) - 1];
  return {
    status: 'answer',
    count,
    timedCount: times.length,
    halfwaySec,
    bucketId: bucketFor(halfwaySec).id,
    buckets,
  };
}
