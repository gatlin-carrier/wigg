import { clickHeadline, type ClickScaleId, type ClickSummary } from './clickSummary';

/** Who rates on each scale, for the words around the answer. */
export const CLICK_AUDIENCE: Record<ClickScaleId, { noun: string; still: string }> = {
  game: { noun: 'player', still: 'still playing' },
  movie: { noun: 'viewer', still: 'still watching' },
  tv: { noun: 'viewer', still: 'still watching' },
  book: { noun: 'reader', still: 'still reading' },
  podcast: { noun: 'listener', still: 'still listening' },
  manga: { noun: 'reader', still: 'still reading' },
};

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;

export interface ClickAnswerText {
  /** The big line: the range, "Too early to call" or "No answer yet". */
  headline: string;
  /** True when the headline is the answer itself, which the 2.0 look highlights. */
  isAnswer: boolean;
  detail: string;
  /** "2 say it never clicked · 1 still playing", when there are such answers. */
  others?: string;
  /** Whether the seven ranges are worth drawing. */
  showRanges: boolean;
}

/** The words of wigg.app's 2.0 answer card for a summary, for any screen to draw. */
export function describeClickAnswer(summary: ClickSummary): ClickAnswerText {
  const { noun, still } = CLICK_AUDIENCE[summary.scale];
  const otherParts = [
    summary.neverCount > 0 ? `${summary.neverCount} say it never clicked` : null,
    summary.stillPlayingCount > 0 ? `${summary.stillPlayingCount} ${still}` : null,
  ].filter((part): part is string => Boolean(part));
  const others = otherParts.length > 0 ? otherParts.join(' · ') : undefined;

  if (summary.status === 'none') {
    return {
      headline: 'No answer yet',
      isAnswer: false,
      detail: 'No one has said when this one clicks. Yours could be the first.',
      showRanges: false,
    };
  }

  if (summary.status === 'early') {
    return {
      headline: 'Too early to call',
      isAnswer: false,
      detail: `${plural(summary.count, 'rating')} so far. A few more and there's an answer.`,
      others,
      showRanges: summary.timedCount > 0,
    };
  }

  const timedNote =
    summary.timedCount < summary.count
      ? ` (${summary.timedCount} with a ${summary.scale === 'game' ? 'play time' : 'position'})`
      : '';
  const detail =
    summary.halfwayText !== undefined
      ? `Half of ${plural(summary.count, 'rating')}${timedNote} say it clicked by ${summary.halfwayText}.`
      : `Half of ${plural(summary.timedCount, noun)} who said when it clicked put it here or sooner.`;

  return {
    headline: clickHeadline(summary.bucketId!, summary.scale),
    isAnswer: true,
    detail,
    others,
    showRanges: true,
  };
}
