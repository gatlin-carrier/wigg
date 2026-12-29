import { describe, expect, it } from 'vitest';
import { percentThroughTitle } from '../unitPosition';

const seasons = [
  { season_number: 0, episode_count: 40 },
  { season_number: 1, episode_count: 2 },
  { season_number: 2, episode_count: 6 },
];

describe('percentThroughTitle', () => {
  it('counts the seasons before it, but not specials', () => {
    expect(percentThroughTitle({ kind: 'episode', season: 2, number: 2 }, seasons, 2)).toBe(50);
  });

  it('uses the list on screen when season lengths are unknown', () => {
    expect(percentThroughTitle({ kind: 'chapter', season: 1, number: 3 }, [], 12)).toBe(25);
  });

  it('never goes past the end', () => {
    expect(percentThroughTitle({ kind: 'episode', season: 2, number: 9 }, seasons, 2)).toBe(100);
  });
});
