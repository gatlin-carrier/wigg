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
  /** A few characters for a chart's axis or a slider's ticks. */
  short: string;
  /** Upper bound in seconds, exclusive. */
  below: number;
}

const HOUR = 3600;

export const CLICK_BUCKETS: readonly ClickBucketDefinition[] = [
  { id: 'immediately', short: 'now', label: 'Immediately', headline: 'Right away', below: 10 * 60 },
  { id: 'first-hour', short: '<1h', label: 'Within the first hour', headline: 'In the first hour', below: HOUR },
  { id: '1-3h', short: '1–3', label: '1–3 hours', headline: '1–3 hours in', below: 3 * HOUR },
  { id: '3-5h', short: '3–5', label: '3–5 hours', headline: '3–5 hours in', below: 5 * HOUR },
  { id: '5-10h', short: '5–10', label: '5–10 hours', headline: '5–10 hours in', below: 10 * HOUR },
  { id: '10-20h', short: '10–20', label: '10–20 hours', headline: '10–20 hours in', below: 20 * HOUR },
  { id: '20h+', short: '20+', label: '20+ hours', headline: 'After 20+ hours', below: Number.POSITIVE_INFINITY },
];

export interface ClickPoint {
  pos_kind: Enums<'pos_type'>;
  pos_value: number;
}

export type ClickAspect = 'gameplay' | 'story' | 'both';
export type ClickOutcome = 'clicked' | 'never' | 'still_playing';
export type ClickView = 'overall' | 'gameplay' | 'story';

/** An answer from the 2.0 rating flow: a range, not a made-up exact time. */
export interface ClickReport {
  aspect: ClickAspect;
  outcome: ClickOutcome;
  click_range: ClickBucketId | null;
}

export function isClickBucketId(value: unknown): value is ClickBucketId {
  return CLICK_BUCKETS.some(bucket => bucket.id === value);
}

export interface ClickSummary {
  /** 'none': nobody rated. 'early': too few timed ratings to answer. 'answer': enough to answer. */
  status: 'none' | 'early' | 'answer';
  /** Every rating and answer for the title in this view. */
  count: number;
  /** Ratings and answers that say when it clicked, the only ones a time answer can use. */
  timedCount: number;
  /** Answers saying it never clicked. */
  neverCount: number;
  /** Answers from people still playing. */
  stillPlayingCount: number;
  /**
   * Half of the timed ratings say it clicked by this many seconds. Only with an answer,
   * and only when every timed rating has an exact time (2.0 answers are ranges).
   */
  halfwaySec?: number;
  /** The range by which half of the timed ratings say it clicked. Only with an answer. */
  bucketId?: ClickBucketId;
  buckets: Array<{ id: ClickBucketId; label: string; short: string; count: number }>;
}

function bucketFor(seconds: number): ClickBucketDefinition {
  return CLICK_BUCKETS.find(bucket => seconds < bucket.below) ?? CLICK_BUCKETS[CLICK_BUCKETS.length - 1];
}

export function clickHeadline(bucketId: ClickBucketId): string {
  return CLICK_BUCKETS.find(bucket => bucket.id === bucketId)?.headline ?? '';
}

function reportFitsView(report: ClickReport, view: ClickView): boolean {
  if (view === 'overall') return true;
  return report.aspect === view || report.aspect === 'both';
}

export interface SummarizeClicksInput {
  /** Older WIGG points. They have no aspect, so they count only in the overall view. */
  points?: readonly ClickPoint[];
  /** The database's count of those points, which can be more than were read. */
  pointCount?: number;
  reports?: readonly ClickReport[];
  view?: ClickView;
}

/**
 * Turns a game's ratings into "when does it get good": only real play times and
 * ranges count, and with too few of them there is no answer rather than a guess.
 */
export function summarizeClicks({
  points = [],
  pointCount = 0,
  reports = [],
  view = 'overall',
}: SummarizeClicksInput): ClickSummary {
  const usePoints = view === 'overall';
  const times = usePoints
    ? points
        .filter(point => point.pos_kind === 'sec' && Number.isFinite(point.pos_value) && point.pos_value >= 0)
        .map(point => point.pos_value)
        .sort((a, b) => a - b)
    : [];
  const viewReports = reports.filter(report => reportFitsView(report, view));
  const rangedReports = viewReports.filter(
    report => report.outcome === 'clicked' && isClickBucketId(report.click_range),
  );

  const order = CLICK_BUCKETS.map(bucket => bucket.id);
  const ordinals: number[] = [
    ...times.map(seconds => order.indexOf(bucketFor(seconds).id)),
    ...rangedReports.map(report => order.indexOf(report.click_range as ClickBucketId)),
  ].sort((a, b) => a - b);

  const counts = new Map<ClickBucketId, number>();
  for (const ordinal of ordinals) {
    const id = order[ordinal];
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  const buckets = CLICK_BUCKETS.map(bucket => ({
    id: bucket.id,
    label: bucket.label,
    short: bucket.short,
    count: counts.get(bucket.id) ?? 0,
  }));

  const neverCount = viewReports.filter(report => report.outcome === 'never').length;
  const stillPlayingCount = viewReports.filter(report => report.outcome === 'still_playing').length;
  const pointTotal = usePoints ? Math.max(pointCount, points.length) : 0;
  const count = pointTotal + viewReports.length;
  const timedCount = ordinals.length;
  const base = { count, timedCount, neverCount, stillPlayingCount, buckets };

  if (count === 0) return { status: 'none', ...base };
  if (timedCount < MIN_RATINGS_FOR_ANSWER) return { status: 'early', ...base };

  // The smallest range (or time) that at least half of the timed ratings are at or below.
  const halfwayIndex = Math.ceil(timedCount / 2) - 1;
  const bucketId = order[ordinals[halfwayIndex]];
  const halfwaySec = rangedReports.length === 0 ? times[halfwayIndex] : undefined;
  return { status: 'answer', ...base, halfwaySec, bucketId };
}

/** Older WIGG points only. */
export function summarizeClickPoints(points: readonly ClickPoint[], totalCount: number): ClickSummary {
  return summarizeClicks({ points, pointCount: totalCount });
}
