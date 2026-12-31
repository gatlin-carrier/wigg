import type { Enums } from '@/integrations/supabase/types';
import { formatDuration } from './format';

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

/**
 * The scales a title can be rated on: games in hours, movies in minutes, TV and podcasts by
 * episode, books by percent, manga by chapter.
 */
export type ClickScaleId = 'game' | 'movie' | 'tv' | 'book' | 'podcast' | 'manga';

export type MovieClickBucketId =
  | 'min-0-10'
  | 'min-10-20'
  | 'min-20-30'
  | 'min-30-45'
  | 'min-45-60'
  | 'min-60-90'
  | 'min-90+';
export type TvClickBucketId = 'ep-1' | 'ep-2' | 'ep-3-4' | 'ep-5-6' | 'ep-7-10' | 'ep-11-20' | 'ep-21+';
export type BookClickBucketId =
  | 'pct-0-5'
  | 'pct-5-10'
  | 'pct-10-25'
  | 'pct-25-40'
  | 'pct-40-60'
  | 'pct-60-80'
  | 'pct-80+';
export type MangaClickBucketId = 'ch-1' | 'ch-2-5' | 'ch-6-10' | 'ch-11-25' | 'ch-26-50' | 'ch-51-100' | 'ch-101+';
/** A range on any scale. Podcasts share TV's episode ranges. */
export type AnyClickBucketId =
  | ClickBucketId
  | MovieClickBucketId
  | TvClickBucketId
  | BookClickBucketId
  | MangaClickBucketId;

export interface ClickPoint {
  pos_kind: Enums<'pos_type'>;
  pos_value: number;
  /** Older TV ratings name the episode they were logged on. */
  unit_kind?: string | null;
  unit_number?: number | null;
}

interface ScaleBucket {
  id: AnyClickBucketId;
  label: string;
  headline: string;
  short: string;
  /** Upper bound in the scale's own unit, exclusive. */
  below: number;
}

export interface ClickScale {
  id: ClickScaleId;
  buckets: readonly ScaleBucket[];
  /** The position of an older rating on this scale, or undefined when it can't be placed. */
  valueOf: (point: ClickPoint) => number | undefined;
  /** "Half of the ratings say it clicked by …" */
  formatValue: (value: number) => string;
  /** Whether the value is a play time in seconds. */
  isSeconds: boolean;
}

const MINUTE = 60;

const secondsOf = (point: ClickPoint) =>
  point.pos_kind === 'sec' && Number.isFinite(point.pos_value) && point.pos_value >= 0 ? point.pos_value : undefined;

const MOVIE_BUCKETS: readonly ScaleBucket[] = [
  { id: 'min-0-10', short: 'now', label: 'Immediately', headline: 'Right away', below: 10 * MINUTE },
  { id: 'min-10-20', short: '10–20', label: '10–20 minutes', headline: '10–20 minutes in', below: 20 * MINUTE },
  { id: 'min-20-30', short: '20–30', label: '20–30 minutes', headline: '20–30 minutes in', below: 30 * MINUTE },
  { id: 'min-30-45', short: '30–45', label: '30–45 minutes', headline: '30–45 minutes in', below: 45 * MINUTE },
  { id: 'min-45-60', short: '45–60', label: '45–60 minutes', headline: '45–60 minutes in', below: 60 * MINUTE },
  { id: 'min-60-90', short: '60–90', label: '1 hour to 90 minutes', headline: 'An hour or more in', below: 90 * MINUTE },
  { id: 'min-90+', short: '90+', label: 'After 90 minutes', headline: 'After 90 minutes', below: Number.POSITIVE_INFINITY },
];

const TV_BUCKETS: readonly ScaleBucket[] = [
  { id: 'ep-1', short: 'ep 1', label: 'The first episode', headline: 'In the first episode', below: 2 },
  { id: 'ep-2', short: '2', label: 'Episode 2', headline: 'By episode 2', below: 3 },
  { id: 'ep-3-4', short: '3–4', label: 'Episodes 3–4', headline: 'By episodes 3–4', below: 5 },
  { id: 'ep-5-6', short: '5–6', label: 'Episodes 5–6', headline: 'By episodes 5–6', below: 7 },
  { id: 'ep-7-10', short: '7–10', label: 'Episodes 7–10', headline: 'By episodes 7–10', below: 11 },
  { id: 'ep-11-20', short: '11–20', label: 'Episodes 11–20', headline: 'By episodes 11–20', below: 21 },
  { id: 'ep-21+', short: '21+', label: 'After episode 20', headline: 'After episode 20', below: Number.POSITIVE_INFINITY },
];

const BOOK_BUCKETS: readonly ScaleBucket[] = [
  { id: 'pct-0-5', short: '<5%', label: 'In the first pages', headline: 'From the first pages', below: 5 },
  { id: 'pct-5-10', short: '5–10', label: '5–10% in', headline: '5–10% of the way in', below: 10 },
  { id: 'pct-10-25', short: '10–25', label: '10–25% in', headline: '10–25% of the way in', below: 25 },
  { id: 'pct-25-40', short: '25–40', label: '25–40% in', headline: '25–40% of the way in', below: 40 },
  { id: 'pct-40-60', short: '40–60', label: 'Around halfway', headline: 'Around halfway', below: 60 },
  { id: 'pct-60-80', short: '60–80', label: '60–80% in', headline: '60–80% of the way in', below: 80 },
  { id: 'pct-80+', short: '80+', label: 'In the last fifth', headline: 'In the last fifth', below: Number.POSITIVE_INFINITY },
];

const MANGA_BUCKETS: readonly ScaleBucket[] = [
  { id: 'ch-1', short: 'ch 1', label: 'The first chapter', headline: 'In the first chapter', below: 2 },
  { id: 'ch-2-5', short: '2–5', label: 'Chapters 2–5', headline: 'By chapters 2–5', below: 6 },
  { id: 'ch-6-10', short: '6–10', label: 'Chapters 6–10', headline: 'By chapters 6–10', below: 11 },
  { id: 'ch-11-25', short: '11–25', label: 'Chapters 11–25', headline: 'By chapters 11–25', below: 26 },
  { id: 'ch-26-50', short: '26–50', label: 'Chapters 26–50', headline: 'By chapters 26–50', below: 51 },
  { id: 'ch-51-100', short: '51–100', label: 'Chapters 51–100', headline: 'By chapters 51–100', below: 101 },
  { id: 'ch-101+', short: '101+', label: 'After chapter 100', headline: 'After chapter 100', below: Number.POSITIVE_INFINITY },
];

const episodeOf = (point: ClickPoint) =>
  point.unit_kind === 'episode' && typeof point.unit_number === 'number' && point.unit_number >= 1
    ? point.unit_number
    : undefined;

const SCALES: Record<ClickScaleId, ClickScale> = {
  game: { id: 'game', buckets: CLICK_BUCKETS, valueOf: secondsOf, formatValue: formatDuration, isSeconds: true },
  movie: { id: 'movie', buckets: MOVIE_BUCKETS, valueOf: secondsOf, formatValue: formatDuration, isSeconds: true },
  tv: { id: 'tv', buckets: TV_BUCKETS, valueOf: episodeOf, formatValue: value => `episode ${value}`, isSeconds: false },
  podcast: {
    id: 'podcast',
    buckets: TV_BUCKETS,
    valueOf: episodeOf,
    formatValue: value => `episode ${value}`,
    isSeconds: false,
  },
  manga: {
    id: 'manga',
    buckets: MANGA_BUCKETS,
    valueOf: point =>
      point.unit_kind === 'chapter' && typeof point.unit_number === 'number' && point.unit_number >= 1
        ? point.unit_number
        : undefined,
    formatValue: value => `chapter ${value}`,
    isSeconds: false,
  },
  book: {
    id: 'book',
    buckets: BOOK_BUCKETS,
    valueOf: point =>
      point.pos_kind === 'percent' && Number.isFinite(point.pos_value) && point.pos_value >= 0 && point.pos_value <= 100
        ? point.pos_value
        : undefined,
    formatValue: value => `the ${Math.round(value)}% mark`,
    isSeconds: false,
  },
};

export function clickScale(id: ClickScaleId = 'game'): ClickScale {
  return SCALES[id];
}

/** Which scale a media type is rated on, or undefined for types 2.0 doesn't cover yet. */
export function clickScaleFor(type: string | undefined): ClickScaleId | undefined {
  return type === 'game' || type === 'movie' || type === 'tv' || type === 'book' || type === 'podcast' || type === 'manga'
    ? type
    : undefined;
}

export type ClickAspect = 'gameplay' | 'story' | 'both';
export type ClickOutcome = 'clicked' | 'never' | 'still_playing';
export type ClickView = 'overall' | 'gameplay' | 'story';

/** An answer from the 2.0 rating flow: a range, not a made-up exact time. */
export interface ClickReport {
  aspect: ClickAspect;
  outcome: ClickOutcome;
  click_range: AnyClickBucketId | null;
}

export function isClickBucketId(value: unknown): value is ClickBucketId {
  return CLICK_BUCKETS.some(bucket => bucket.id === value);
}

export function isAnyClickBucketId(value: unknown): value is AnyClickBucketId {
  return Object.values(SCALES).some(scale => scale.buckets.some(bucket => bucket.id === value));
}

export interface ClickSummary {
  /** 'none': nobody rated. 'early': too few timed ratings to answer. 'answer': enough to answer. */
  status: 'none' | 'early' | 'answer';
  /** The scale the ranges are on. */
  scale: ClickScaleId;
  /** Every rating and answer for the title in this view. */
  count: number;
  /** Ratings and answers that say when it clicked, the only ones a time answer can use. */
  timedCount: number;
  /** Answers saying it never clicked. */
  neverCount: number;
  /** Answers from people still playing, watching or reading. */
  stillPlayingCount: number;
  /**
   * Half of the timed ratings say it clicked by this many seconds. Only with an answer on a
   * scale of play time, and only when every timed rating has an exact time (2.0 answers are ranges).
   */
  halfwaySec?: number;
  /** The same halfway point in words ("36m", "episode 3", "the 15% mark"), on any scale. */
  halfwayText?: string;
  /** The range by which half of the timed ratings say it clicked. Only with an answer. */
  bucketId?: AnyClickBucketId;
  buckets: Array<{ id: AnyClickBucketId; label: string; short: string; count: number }>;
}

export function clickHeadline(bucketId: AnyClickBucketId, scale: ClickScaleId = 'game'): string {
  return SCALES[scale].buckets.find(bucket => bucket.id === bucketId)?.headline ?? '';
}

function reportFitsView(report: ClickReport, view: ClickView): boolean {
  if (view === 'overall') return true;
  return report.aspect === view || report.aspect === 'both';
}

export interface SummarizeClicksInput {
  /** Which scale to read the ratings on. Games by default. */
  scale?: ClickScaleId;
  /** Older WIGG points. They have no aspect, so they count only in the overall view. */
  points?: readonly ClickPoint[];
  /** The database's count of those points, which can be more than were read. */
  pointCount?: number;
  reports?: readonly ClickReport[];
  view?: ClickView;
}

/**
 * Turns a title's ratings into "when does it get good": only real positions and ranges
 * count, and with too few of them there is no answer rather than a guess.
 */
export function summarizeClicks({
  scale: scaleId = 'game',
  points = [],
  pointCount = 0,
  reports = [],
  view = 'overall',
}: SummarizeClicksInput): ClickSummary {
  const scale = SCALES[scaleId];
  const order = scale.buckets.map(bucket => bucket.id);
  const bucketIndexFor = (value: number) => {
    const index = scale.buckets.findIndex(bucket => value < bucket.below);
    return index === -1 ? scale.buckets.length - 1 : index;
  };

  const usePoints = view === 'overall';
  const values = usePoints
    ? points
        .map(point => scale.valueOf(point))
        .filter((value): value is number => value !== undefined)
        .sort((a, b) => a - b)
    : [];
  const viewReports = reports.filter(report => reportFitsView(report, view));
  const rangedReports = viewReports.filter(
    report => report.outcome === 'clicked' && report.click_range !== null && order.includes(report.click_range),
  );

  const ordinals: number[] = [
    ...values.map(bucketIndexFor),
    ...rangedReports.map(report => order.indexOf(report.click_range as AnyClickBucketId)),
  ].sort((a, b) => a - b);

  const counts = new Map<AnyClickBucketId, number>();
  for (const ordinal of ordinals) {
    const id = order[ordinal];
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  const buckets = scale.buckets.map(bucket => ({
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
  const base = { scale: scaleId, count, timedCount, neverCount, stillPlayingCount, buckets };

  if (count === 0) return { status: 'none', ...base };
  if (timedCount < MIN_RATINGS_FOR_ANSWER) return { status: 'early', ...base };

  // The smallest range (or position) that at least half of the timed ratings are at or below.
  const halfwayIndex = Math.ceil(timedCount / 2) - 1;
  const bucketId = order[ordinals[halfwayIndex]];
  const halfwayValue = rangedReports.length === 0 ? values[halfwayIndex] : undefined;
  return {
    status: 'answer',
    ...base,
    halfwaySec: scale.isSeconds ? halfwayValue : undefined,
    halfwayText: halfwayValue !== undefined ? scale.formatValue(halfwayValue) : undefined,
    bucketId,
  };
}

/** Older WIGG points only. */
export function summarizeClickPoints(points: readonly ClickPoint[], totalCount: number): ClickSummary {
  return summarizeClicks({ points, pointCount: totalCount });
}

/** The range an older rating falls in on a scale, or undefined when it can't be placed. */
export function clickBucketOfPoint(scaleId: ClickScaleId, point: ClickPoint): AnyClickBucketId | undefined {
  const scale = SCALES[scaleId];
  const value = scale.valueOf(point);
  if (value === undefined) return undefined;
  return (scale.buckets.find(bucket => value < bucket.below) ?? scale.buckets[scale.buckets.length - 1]).id;
}
