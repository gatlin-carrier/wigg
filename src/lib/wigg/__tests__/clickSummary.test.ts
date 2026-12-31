import { describe, expect, it } from 'vitest';
import { CLICK_BUCKETS, MIN_RATINGS_FOR_ANSWER, summarizeClickPoints } from '../clickSummary';

const sec = (value: number) => ({ pos_kind: 'sec' as const, pos_value: value });
const HOUR = 3600;

describe('summarizeClickPoints', () => {
  it('gives no answer when nobody has rated', () => {
    const summary = summarizeClickPoints([], 0);
    expect(summary.status).toBe('none');
    expect(summary.count).toBe(0);
    expect(summary.buckets.every(bucket => bucket.count === 0)).toBe(true);
  });

  it(`calls it too early below ${MIN_RATINGS_FOR_ANSWER} timed ratings, but still counts them`, () => {
    const summary = summarizeClickPoints([sec(2 * HOUR), sec(4 * HOUR)], 2);
    expect(summary.status).toBe('early');
    expect(summary.count).toBe(2);
    expect(summary.timedCount).toBe(2);
    expect(summary.bucketId).toBeUndefined();
  });

  it('answers with the range holding the point by which half the players say it clicked', () => {
    const summary = summarizeClickPoints(
      [sec(20 * 60), sec(90 * 60), sec(2 * HOUR), sec(6 * HOUR)],
      4,
    );
    expect(summary.status).toBe('answer');
    // Half of 4 ratings clicked by the 2nd smallest: 1h 30m
    expect(summary.halfwaySec).toBe(90 * 60);
    expect(summary.bucketId).toBe('1-3h');
  });

  it('sorts ratings into the same ranges the rating flow offers', () => {
    expect(CLICK_BUCKETS.map(bucket => bucket.label)).toEqual([
      'Immediately',
      'Within the first hour',
      '1–3 hours',
      '3–5 hours',
      '5–10 hours',
      '10–20 hours',
      '20+ hours',
    ]);
    const summary = summarizeClickPoints(
      [sec(60), sec(30 * 60), sec(HOUR), sec(4 * HOUR), sec(25 * HOUR)],
      5,
    );
    const counts = Object.fromEntries(summary.buckets.map(bucket => [bucket.id, bucket.count]));
    expect(counts).toEqual({
      immediately: 1,
      'first-hour': 1,
      '1-3h': 1,
      '3-5h': 1,
      '5-10h': 0,
      '10-20h': 0,
      '20h+': 1,
    });
  });

  it('leaves percent and page ratings out of the time answer but keeps them in the count', () => {
    const summary = summarizeClickPoints(
      [sec(HOUR), sec(HOUR), { pos_kind: 'percent', pos_value: 40 }],
      3,
    );
    expect(summary.count).toBe(3);
    expect(summary.timedCount).toBe(2);
    expect(summary.status).toBe('early');
  });

  it('ignores negative or broken positions instead of inventing a time', () => {
    const summary = summarizeClickPoints([sec(-5), sec(Number.NaN), sec(HOUR)], 3);
    expect(summary.timedCount).toBe(1);
  });

  it('trusts the database count over the number of points it sent back', () => {
    const summary = summarizeClickPoints([sec(HOUR), sec(HOUR), sec(HOUR)], 1200);
    expect(summary.count).toBe(1200);
  });
});
