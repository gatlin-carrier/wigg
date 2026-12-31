import { describe, expect, it } from 'vitest';
import { describeClickAnswer } from '../clickAnswerText';
import { summarizeClicks } from '../clickSummary';

describe('describeClickAnswer', () => {
  it('invites the first rating when nobody has rated', () => {
    const text = describeClickAnswer(summarizeClicks({ scale: 'movie' }));
    expect(text).toMatchObject({ headline: 'No answer yet', isAnswer: false, showRanges: false });
  });

  it('gives the range once enough people said when it clicked', () => {
    const reports = Array.from({ length: 4 }, () => ({ aspect: 'both' as const, outcome: 'clicked' as const, click_range: '1-3h' as const }));
    const text = describeClickAnswer(summarizeClicks({ scale: 'game', reports }));
    expect(text).toMatchObject({ headline: '1–3 hours in', isAnswer: true, showRanges: true });
    expect(text.detail).toBe('Half of 4 players who said when it clicked put it here or sooner.');
  });

  it('counts those who say it never clicked', () => {
    const reports = [{ aspect: 'both' as const, outcome: 'never' as const, click_range: null }];
    expect(describeClickAnswer(summarizeClicks({ scale: 'book', reports })).others).toBe('1 say it never clicked');
  });
});
