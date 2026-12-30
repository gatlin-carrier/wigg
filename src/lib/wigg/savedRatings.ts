import type { Tables } from '@/integrations/supabase/types';
import type { SwipeValue } from '@/components/wigg/SwipeRating';
import type { SessionStats } from '@/components/wigg/SessionRecap';
import { describeRating, RATING_NAMES, type RatedUnit } from './unitPosition';

export type SavedPoint = Pick<
  Tables<'wigg_points'>,
  'id' | 'tags' | 'reason_short' | 'unit_kind' | 'unit_season' | 'unit_number'
>;

export interface SavedRating {
  id: string;
  value: SwipeValue;
  /** For example "Season 2, episode 4: better" or "Gets good at 1h 10m: peak" */
  label: string;
  /** Only for ratings of an episode or chapter */
  unit?: RatedUnit;
}

const toValue = (text: string | undefined) => (text ? (Number(text) as SwipeValue) : undefined);

/** Reads a stored point back as a rating. Points that aren't ratings, such as moments, give null. */
export function toSavedRating(point: SavedPoint): SavedRating | null {
  if (point.unit_kind && point.unit_season && point.unit_number) {
    const value = toValue(point.tags.map((tag) => /^rating_([0-3])$/.exec(tag)?.[1]).find(Boolean));
    if (value === undefined) return null;
    const unit = { kind: point.unit_kind as RatedUnit['kind'], season: point.unit_season, number: point.unit_number };
    return { id: point.id, value, unit, label: describeRating(unit, value) };
  }

  // Films and games keep the rating at the end of their note
  const [, note, rating] = /^(.+) - Rating: ([0-3])$/.exec(point.reason_short ?? '') ?? [];
  const value = toValue(rating);
  return value === undefined ? null : { id: point.id, value, label: `${note}: ${RATING_NAMES[value]}` };
}

/** How many of each rating there are, for the graphs. */
export function countRatings(ratings: SwipeValue[]): SessionStats {
  const count = (value: SwipeValue) => ratings.filter((rating) => rating === value).length;
  return { n: ratings.length, skip: count(0), ok: count(1), good: count(2), peak: count(3) };
}
