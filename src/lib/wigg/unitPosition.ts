export interface RatedUnit {
  kind: 'episode' | 'chapter' | 'issue';
  /** 1 for anything without seasons */
  season: number;
  number: number;
}

export interface SeasonLength {
  season_number: number;
  episode_count?: number;
}

/**
 * How far through the whole title an episode or chapter is, from 0 to 100.
 * Uses the length of every season when they're known, otherwise the length of the list on screen.
 */
export function percentThroughTitle(unit: RatedUnit, seasons: SeasonLength[], unitsOnScreen: number): number {
  const real = seasons.filter((season) => season.season_number > 0); // season 0 holds specials
  const episodesIn = (list: SeasonLength[]) => list.reduce((sum, season) => sum + (season.episode_count ?? 0), 0);

  const position = episodesIn(real.filter((season) => season.season_number < unit.season)) + unit.number;
  const total = Math.max(episodesIn(real) || unitsOnScreen, position);
  return Math.round((position / total) * 100_000) / 1000;
}

/** What each rating from 0 to 3 is called */
export const RATING_NAMES = ['zzz', 'good', 'better', 'peak'];

/** For example "Season 2, episode 4: better" */
export function describeRating(unit: RatedUnit, value: number): string {
  const name = unit.season > 1 ? `Season ${unit.season}, ${unit.kind} ${unit.number}` : `${unit.kind} ${unit.number}`;
  return `${name.charAt(0).toUpperCase()}${name.slice(1)}: ${RATING_NAMES[value]}`;
}
