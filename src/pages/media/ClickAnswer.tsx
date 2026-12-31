import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Highlight } from '@/components/wigg2/Highlight';
import { clickHeadline, type ClickScaleId, type ClickSummary } from '@shared/wigg/clickSummary';

/** Who rates on each scale, for the words around the answer. */
const AUDIENCE: Record<ClickScaleId, { noun: string; still: string }> = {
  game: { noun: 'player', still: 'still playing' },
  movie: { noun: 'viewer', still: 'still watching' },
  tv: { noun: 'viewer', still: 'still watching' },
  book: { noun: 'reader', still: 'still reading' },
  podcast: { noun: 'listener', still: 'still listening' },
  manga: { noun: 'reader', still: 'still reading' },
};

function plural(count: number, word: string) {
  return `${count} ${word}${count === 1 ? '' : 's'}`;
}

function ClickRanges({ summary }: { summary: ClickSummary }) {
  const most = Math.max(1, ...summary.buckets.map(bucket => bucket.count));
  return (
    <ol
      aria-label={`When it clicked for ${AUDIENCE[summary.scale].noun}s`}
      className="mt-5 grid h-40 grid-cols-7 items-end gap-2"
    >
      {summary.buckets.map(bucket => {
        const isAnswer = bucket.id === summary.bucketId;
        const height = bucket.count === 0 ? 0 : Math.max(10, Math.round((bucket.count / most) * 100));
        return (
          <li
            key={bucket.id}
            aria-current={isAnswer ? 'true' : undefined}
            className="flex h-full flex-col items-center justify-end gap-1.5"
          >
            <span className="sr-only">{`${bucket.label}: `}</span>
            {bucket.count > 0 && (
              <span className="font-mono text-xs font-bold tabular-nums text-foreground">{bucket.count}</span>
            )}
            <span
              aria-hidden="true"
              className={`block w-full rounded-t-lg rounded-b-sm transition-[height] duration-500 ease-out ${
                bucket.count === 0 ? 'bg-muted' : isAnswer ? 'bg-wz-pink' : 'bg-wz-ink'
              }`}
              style={{ height: bucket.count === 0 ? '6px' : `${height}%` }}
            />
            <span
              aria-hidden="true"
              data-tick
              className={`font-mono text-2xs ${isAnswer ? 'font-bold text-foreground' : 'text-muted-foreground'}`}
            >
              {bucket.short}
            </span>
            {bucket.count === 0 && <span className="sr-only">0</span>}
          </li>
        );
      })}
    </ol>
  );
}

function OtherAnswers({ summary }: { summary: ClickSummary }) {
  const parts = [
    summary.neverCount > 0 ? `${summary.neverCount} say it never clicked` : null,
    summary.stillPlayingCount > 0 ? `${summary.stillPlayingCount} ${AUDIENCE[summary.scale].still}` : null,
  ].filter(Boolean);
  if (parts.length === 0) return null;
  return <p className="mt-3 text-sm text-muted-foreground">{parts.join(' · ')}</p>;
}

/** The answer to "When does it get good?" on a 2.0 title page, on the title's own scale. */
export function ClickAnswer({
  summary,
  isLoading,
  isError,
  onRetry,
}: {
  summary: ClickSummary;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
}) {
  const { noun } = AUDIENCE[summary.scale];

  if (isLoading) {
    return (
      <div role="status" className="mt-3 space-y-2">
        <span className="sr-only">{`Loading what ${noun}s said…`}</span>
        <Skeleton className="h-10 w-2/3 rounded-md" />
        <Skeleton className="h-4 w-1/2 rounded-md" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="mt-3">
        <p className="text-base text-foreground">{`We couldn't load what ${noun}s said.`}</p>
        <p className="mt-1 text-sm text-muted-foreground">Check your connection and try again.</p>
        <Button type="button" variant="outline" onClick={onRetry} className="mt-3 min-h-11">
          Try again
        </Button>
      </div>
    );
  }

  if (summary.status === 'none') {
    return (
      <div className="mt-2">
        <p className="font-display text-3xl text-foreground">No answer yet</p>
        <p className="mt-1 text-sm text-muted-foreground">
          No one has said when this one clicks. Yours could be the first.
        </p>
      </div>
    );
  }

  if (summary.status === 'early') {
    return (
      <div className="mt-2">
        <p className="font-display text-3xl text-foreground">Too early to call</p>
        <p className="mt-1 text-sm text-muted-foreground">
          {plural(summary.count, 'rating')} so far. A few more and there&apos;s an answer.
        </p>
        {summary.timedCount > 0 && <ClickRanges summary={summary} />}
        <OtherAnswers summary={summary} />
      </div>
    );
  }

  const timedNote =
    summary.timedCount < summary.count
      ? ` (${summary.timedCount} with a ${summary.scale === 'game' ? 'play time' : 'position'})`
      : '';
  const detail =
    summary.halfwayText !== undefined
      ? `Half of ${plural(summary.count, 'rating')}${timedNote} say it clicked by ${summary.halfwayText}.`
      : `Half of ${plural(summary.timedCount, noun)} who said when it clicked put it here or sooner.`;
  return (
    <div className="mt-2">
      <p className="font-display text-4xl leading-tight sm:text-5xl">
        <Highlight>{clickHeadline(summary.bucketId!, summary.scale)}</Highlight>
      </p>
      <p className="mt-2 text-sm text-muted-foreground">{detail}</p>
      <ClickRanges summary={summary} />
      <OtherAnswers summary={summary} />
    </div>
  );
}
