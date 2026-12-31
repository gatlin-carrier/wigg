import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { CoverImage } from '@/components/media/CoverImage';
import type { MediaSearchResult } from '@/components/media/MediaSearch';
import { usePageHeader } from '@/contexts/HeaderContext';
import { supabase } from '@/integrations/supabase/client';
import { fetchCommunityContributions } from '@/lib/api/services/communityContributions';
import { formatRating10, normalizeRatingTo10 } from '@/lib/ratings';
import { clickHeadline, summarizeClicks, type ClickSummary, type ClickView } from '@/lib/wigg/clickSummary';
import { formatDuration } from '@/lib/wigg/format';

/** What fetch-game-details returns for one IGDB game. */
interface GameDetailsPayload {
  id?: number | string;
  name?: string;
  cover?: string | null;
  summary?: string | null;
  rating?: number | null;
  releaseDate?: string | null;
  genres?: string[];
  platforms?: string[];
  url?: string | null;
}

/** Enough ratings to read the shape, without loading every row of a popular game. */
const RATINGS_TO_READ = 1000;

const VIEWS: Array<{ value: ClickView; label: string }> = [
  { value: 'overall', label: 'Overall' },
  { value: 'gameplay', label: 'Gameplay' },
  { value: 'story', label: 'Story' },
];

function plural(count: number, word: string) {
  return `${count} ${word}${count === 1 ? '' : 's'}`;
}

async function fetchGame(id: string): Promise<GameDetailsPayload> {
  const { data, error } = await supabase.functions.invoke('fetch-game-details', {
    body: { id: Number(id) },
  });
  if (error) throw error;
  const payload = (data ?? null) as { game?: GameDetailsPayload } | GameDetailsPayload | null;
  if (!payload) throw new Error('Game not found');
  return 'game' in payload && payload.game ? payload.game : (payload as GameDetailsPayload);
}

function ClickRanges({ summary }: { summary: ClickSummary }) {
  const most = Math.max(1, ...summary.buckets.map(bucket => bucket.count));
  return (
    <ol aria-label="When it clicked for players" className="mt-5 grid h-40 grid-cols-7 items-end gap-2">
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
                bucket.count === 0 ? 'bg-muted' : isAnswer ? 'bg-[var(--wz-pink)]' : 'bg-[var(--wz-ink)]'
              }`}
              style={{ height: bucket.count === 0 ? '6px' : `${height}%` }}
            />
            <span
              aria-hidden="true"
              data-tick
              className={`font-mono text-[10px] ${isAnswer ? 'font-bold text-foreground' : 'text-muted-foreground'}`}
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
    summary.stillPlayingCount > 0 ? `${summary.stillPlayingCount} still playing` : null,
  ].filter(Boolean);
  if (parts.length === 0) return null;
  return <p className="mt-3 text-sm text-muted-foreground">{parts.join(' · ')}</p>;
}

function AnswerBody({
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
  if (isLoading) {
    return (
      <div role="status" className="mt-3 space-y-2">
        <span className="sr-only">Loading what players said…</span>
        <Skeleton className="h-10 w-2/3 rounded-md" />
        <Skeleton className="h-4 w-1/2 rounded-md" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="mt-3">
        <p className="text-base text-foreground">We couldn&apos;t load what players said.</p>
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
    summary.timedCount < summary.count ? ` (${summary.timedCount} with a play time)` : '';
  const detail =
    summary.halfwaySec !== undefined
      ? `Half of ${plural(summary.count, 'rating')}${timedNote} say it clicked by ${formatDuration(summary.halfwaySec)}.`
      : `Half of ${plural(summary.timedCount, 'player')} who said when it clicked put it here or sooner.`;
  return (
    <div className="mt-2">
      <p className="font-display text-4xl leading-tight sm:text-5xl">
        <mark className="wz-highlight">{clickHeadline(summary.bucketId!)}</mark>
      </p>
      <p className="mt-2 text-sm text-muted-foreground">{detail}</p>
      <ClickRanges summary={summary} />
      <OtherAnswers summary={summary} />
    </div>
  );
}

export default function GameDetailsV2() {
  const { id = '' } = useParams<{ id: string }>();
  const navigate = useNavigate();

  usePageHeader({
    title: undefined,
    subtitle: undefined,
    showBackButton: true,
    showHomeButton: true,
  });

  const gameQuery = useQuery({
    queryKey: ['media-details', 'game', id],
    queryFn: () => fetchGame(id),
    enabled: Boolean(id),
  });
  const game = gameQuery.data;
  const title = game?.name ?? game?.id?.toString() ?? '';

  const communityQuery = useQuery({
    queryKey: ['community-contributions', 'game', title, id, RATINGS_TO_READ, 'with-reports'],
    queryFn: () =>
      fetchCommunityContributions(
        { type: 'game', title, externalId: id },
        { limit: RATINGS_TO_READ, includeReports: true },
      ),
    enabled: Boolean(game && title && id),
  });

  const [view, setView] = useState<ClickView>('overall');
  const reports = communityQuery.data?.reports ?? [];
  // Story and Gameplay views only once 2.0 answers say which one they are about.
  const hasAspectData = reports.length > 0;
  const summary = useMemo(
    () =>
      summarizeClicks({
        points: communityQuery.data?.points ?? [],
        pointCount: communityQuery.data?.count ?? 0,
        reports: communityQuery.data?.reports ?? [],
        view: hasAspectData ? view : 'overall',
      }),
    [communityQuery.data, view, hasAspectData],
  );

  const year = game?.releaseDate ? String(game.releaseDate).slice(0, 4) : undefined;
  const critic = normalizeRatingTo10(game?.rating, { source: 'game' });

  const addWiggMedia = useMemo<MediaSearchResult | null>(() => {
    if (!game || !title) return null;
    // Same shape as the current page sends, so ratings land on the same catalog row.
    return {
      id: `game:${id}`,
      title,
      type: 'game',
      year: year ? Number.parseInt(year, 10) : undefined,
      coverImage: game.cover ?? undefined,
      description: game.summary ?? undefined,
      externalIds: { search_title: title },
    };
  }, [game, id, title, year]);

  if (gameQuery.isLoading) {
    return (
      <div className="container mx-auto max-w-2xl px-4 py-6">
        <div className="flex gap-4">
          <Skeleton className="h-28 w-20 rounded-lg" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-24 rounded-md" />
            <Skeleton className="h-8 w-3/4 rounded-md" />
          </div>
        </div>
        <Skeleton className="mt-6 h-40 w-full rounded-2xl" />
      </div>
    );
  }

  if (gameQuery.isError || !game) {
    return (
      <div className="container mx-auto max-w-2xl px-4 py-6">
        <div role="alert" className="rounded-2xl border border-border bg-card p-5">
          <h1 className="text-lg font-semibold text-foreground">We couldn&apos;t load this game</h1>
          <p className="mt-1 text-sm text-muted-foreground">Check your connection and try again.</p>
          <Button type="button" variant="outline" className="mt-3 min-h-11" onClick={() => void gameQuery.refetch()}>
            Try again
          </Button>
        </div>
      </div>
    );
  }

  const meta = ['Game', year].filter(Boolean).join(' · ');
  const platforms = (game.platforms ?? []).slice(0, 3).join(' · ');

  return (
    <article className="container mx-auto max-w-2xl px-4 py-5 font-sans">
      <header className="flex items-start gap-4">
        <CoverImage
          src={game.cover}
          alt={`${title} cover`}
          className="h-32 w-24 shrink-0 rounded-xl border-2 border-[var(--wz-ink)] object-cover shadow-[4px_4px_0_var(--wz-ink)]"
          width="80"
          height="112"
          decoding="async"
        />
        <div className="min-w-0 pt-1">
          <p className="font-mono text-xs uppercase tracking-wider text-muted-foreground">{meta}</p>
          <h1 className="mt-1 font-display text-3xl leading-tight text-foreground sm:text-4xl">{title}</h1>
          {platforms && <p className="mt-1 text-xs text-muted-foreground">{platforms}</p>}
        </div>
      </header>

      <section
        aria-labelledby="game-answer-heading"
        className="wz-card mt-6 p-5"
      >
        <h2
          id="game-answer-heading"
          className="font-mono text-xs uppercase tracking-wider text-muted-foreground"
        >
          When does it get good?
        </h2>
        {hasAspectData && !communityQuery.isError && (
          <div role="group" aria-label="Show answers for" className="mt-3 inline-flex rounded-full border-2 border-[var(--wz-ink)] p-0.5">
            {VIEWS.map(option => {
              const selected = option.value === view;
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setView(option.value)}
                  className={`min-h-9 rounded-full px-3.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                    selected ? 'bg-[var(--wz-ink)] text-[var(--wz-navy)]' : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        )}
        <AnswerBody
          summary={summary}
          isLoading={communityQuery.isLoading}
          isError={communityQuery.isError}
          onRetry={() => void communityQuery.refetch()}
        />
        <Button
          type="button"
          size="lg"
          disabled={!addWiggMedia}
          onClick={() => navigate('/add-wigg', { state: { media: addWiggMedia } })}
          className="wz-cta mt-6 min-h-14 w-full text-lg focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          When did it click for you?
        </Button>
      </section>

      <section aria-labelledby="game-about-heading" className="mt-8">
        <h2 id="game-about-heading" className="text-base font-medium text-foreground">
          About this game
        </h2>
        {game.summary && (
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{game.summary}</p>
        )}
        {(game.genres?.length ?? 0) > 0 && (
          <ul aria-label="Genres" className="mt-3 flex flex-wrap gap-2">
            {game.genres!.map(genre => (
              <li key={genre} className="rounded-full border-[1.5px] border-[var(--wz-ink)] px-3 py-1 font-mono text-xs text-foreground">
                {genre}
              </li>
            ))}
          </ul>
        )}
        <dl className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm">
          {critic !== undefined && (
            <div>
              <dt className="text-xs text-muted-foreground">IGDB critic score</dt>
              <dd className="font-medium text-foreground">{`${formatRating10(critic)}/10`}</dd>
            </div>
          )}
          {game.url && (
            <div>
              <dt className="sr-only">More about this game</dt>
              <dd>
                <a
                  href={game.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-1 text-sm text-foreground underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  View on IGDB
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </dd>
            </div>
          )}
        </dl>
      </section>
    </article>
  );
}
