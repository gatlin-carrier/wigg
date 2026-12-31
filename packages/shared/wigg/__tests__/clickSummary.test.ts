import { describe, expect, it } from 'vitest';
import {
  CLICK_BUCKETS,
  MIN_RATINGS_FOR_ANSWER,
  clickHeadline,
  clickScale,
  clickScaleFor,
  isAnyClickBucketId,
  summarizeClickPoints,
  summarizeClicks,
} from '../clickSummary';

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

describe('summarizeClicks with 2.0 answers', () => {
  const report = (
    aspect: 'gameplay' | 'story' | 'both',
    outcome: 'clicked' | 'never' | 'still_playing',
    click_range: '1-3h' | '5-10h' | '20h+' | null = null,
  ) => ({ aspect, outcome, click_range });

  it('mixes ranges with older exact times and answers with a range only', () => {
    const summary = summarizeClicks({
      points: [sec(2 * HOUR)],
      pointCount: 1,
      reports: [report('both', 'clicked', '1-3h'), report('gameplay', 'clicked', '5-10h')],
    });
    expect(summary.status).toBe('answer');
    expect(summary.count).toBe(3);
    expect(summary.bucketId).toBe('1-3h');
    expect(summary.halfwaySec).toBeUndefined();
  });

  it('counts never and still playing apart from the time answer', () => {
    const summary = summarizeClicks({
      reports: [
        report('both', 'never'),
        report('both', 'still_playing'),
        report('story', 'clicked', '20h+'),
      ],
    });
    expect(summary.count).toBe(3);
    expect(summary.timedCount).toBe(1);
    expect(summary.neverCount).toBe(1);
    expect(summary.stillPlayingCount).toBe(1);
    expect(summary.status).toBe('early');
  });

  it('shows story answers in the story view, with "both" counted in each', () => {
    const reports = [
      report('story', 'clicked', '20h+'),
      report('story', 'clicked', '20h+'),
      report('both', 'clicked', '5-10h'),
      report('gameplay', 'clicked', '1-3h'),
    ];
    const story = summarizeClicks({ reports, view: 'story', points: [sec(60)], pointCount: 1 });
    expect(story.count).toBe(3);
    expect(story.bucketId).toBe('20h+');

    const gameplay = summarizeClicks({ reports, view: 'gameplay' });
    expect(gameplay.count).toBe(2);
    expect(gameplay.status).toBe('early');
  });

  it('never turns a never-clicked answer into a time', () => {
    const summary = summarizeClicks({
      reports: [report('both', 'never'), report('both', 'never'), report('both', 'never')],
    });
    expect(summary.timedCount).toBe(0);
    expect(summary.buckets.every(bucket => bucket.count === 0)).toBe(true);
    expect(summary.status).toBe('early');
  });
});

describe('click scales for movies, TV and books', () => {
  it('reads a movie in minutes, so the answer fits a two-hour film', () => {
    const summary = summarizeClicks({
      scale: 'movie',
      points: [sec(12 * 60), sec(20 * 60), sec(20 * 60), sec(60 * 60)],
      pointCount: 4,
    });
    expect(summary.status).toBe('answer');
    expect(summary.bucketId).toBe('min-20-30');
    expect(clickHeadline(summary.bucketId!, 'movie')).toBe('20–30 minutes in');
    expect(summary.halfwayText).toBe('20m');
    expect(summary.buckets.map(bucket => bucket.short)).toEqual([
      'now', '10–20', '20–30', '30–45', '45–60', '60–90', '90+',
    ]);
  });

  it('reads TV by episode number, using the episode an older rating was logged on', () => {
    const episode = (unit: number) => ({ pos_kind: 'percent' as const, pos_value: 50, unit_kind: 'episode', unit_number: unit });
    const summary = summarizeClicks({
      scale: 'tv',
      points: [episode(1), episode(3), episode(3), episode(8)],
      pointCount: 4,
    });
    expect(summary.status).toBe('answer');
    expect(summary.bucketId).toBe('ep-3-4');
    expect(clickHeadline(summary.bucketId!, 'tv')).toBe('By episodes 3–4');
    expect(summary.halfwayText).toBe('episode 3');
  });

  it('leaves TV ratings without an episode out of the time answer instead of guessing', () => {
    const summary = summarizeClicks({
      scale: 'tv',
      points: [{ pos_kind: 'percent', pos_value: 40 }, { pos_kind: 'sec', pos_value: 600 }],
      pointCount: 2,
    });
    expect(summary.count).toBe(2);
    expect(summary.timedCount).toBe(0);
  });

  it('reads a book by how far through it the reader was', () => {
    const percent = (value: number) => ({ pos_kind: 'percent' as const, pos_value: value });
    const summary = summarizeClicks({
      scale: 'book',
      points: [percent(3), percent(15), percent(20), percent(70)],
      pointCount: 4,
    });
    expect(summary.bucketId).toBe('pct-10-25');
    expect(clickHeadline(summary.bucketId!, 'book')).toBe('10–25% of the way in');
    expect(summary.halfwayText).toBe('the 15% mark');
  });

  it('counts 2.0 answers only on the scale they were given for', () => {
    const summary = summarizeClicks({
      scale: 'movie',
      reports: [
        { aspect: 'both', outcome: 'clicked', click_range: 'min-0-10' },
        { aspect: 'both', outcome: 'clicked', click_range: '1-3h' },
        { aspect: 'both', outcome: 'never', click_range: null },
      ],
    });
    expect(summary.count).toBe(3);
    expect(summary.timedCount).toBe(1);
    expect(summary.neverCount).toBe(1);
  });

  it('keeps games on the hour ranges by default', () => {
    expect(clickScale('game').buckets.map(bucket => bucket.id)).toEqual(CLICK_BUCKETS.map(bucket => bucket.id));
    expect(isAnyClickBucketId('ep-21+')).toBe(true);
    expect(isAnyClickBucketId('nope')).toBe(false);
  });
});

describe('click scales for manga and podcasts', () => {
  it('reads a manga by chapter, with 2.0 answers on chapter ranges', () => {
    const summary = summarizeClicks({
      scale: 'manga',
      reports: [
        { aspect: 'both', outcome: 'clicked', click_range: 'ch-6-10' },
        { aspect: 'both', outcome: 'clicked', click_range: 'ch-6-10' },
        { aspect: 'both', outcome: 'clicked', click_range: 'ch-26-50' },
        { aspect: 'both', outcome: 'clicked', click_range: 'ep-3-4' },
      ],
    });
    expect(summary.status).toBe('answer');
    expect(summary.timedCount).toBe(3);
    expect(summary.bucketId).toBe('ch-6-10');
    expect(clickHeadline(summary.bucketId!, 'manga')).toBe('By chapters 6–10');
    expect(summary.buckets.map(bucket => bucket.short)).toEqual([
      'ch 1', '2–5', '6–10', '11–25', '26–50', '51–100', '101+',
    ]);
  });

  it('places older manga ratings by the chapter they were logged on', () => {
    const chapter = (unit: number) => ({ pos_kind: 'percent' as const, pos_value: 50, unit_kind: 'chapter', unit_number: unit });
    const summary = summarizeClicks({ scale: 'manga', points: [chapter(1), chapter(12), chapter(15)], pointCount: 3 });
    expect(summary.bucketId).toBe('ch-11-25');
    expect(summary.halfwayText).toBe('chapter 12');
  });

  it('reads a podcast by episode, on the same ranges as TV', () => {
    expect(clickScale('podcast').buckets.map(bucket => bucket.id)).toEqual(clickScale('tv').buckets.map(bucket => bucket.id));
    expect(clickScaleFor('podcast')).toBe('podcast');
    expect(clickScaleFor('manga')).toBe('manga');
    expect(clickScaleFor('webtoon')).toBeUndefined();
    expect(isAnyClickBucketId('ch-101+')).toBe(true);
  });
});
