import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Chip } from '@/components/wigg2/Chip';
import { ToggleChip } from '@/components/wigg2/ToggleChip';
import { CoverImage } from '@/components/media/CoverImage';
import type { MediaSearchResult } from '@/components/media/MediaSearch';
import { usePageHeader } from '@/contexts/HeaderContext';
import { supabase } from '@/integrations/supabase/client';
import { fetchCommunityContributions } from '@/lib/api/services/communityContributions';
import { formatRating10, normalizeRatingTo10 } from '@shared/ratings/ratings';
import { summarizeClicks, type ClickView } from '@shared/wigg/clickSummary';
import { ClickAnswer } from './ClickAnswer';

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

async function fetchGame(id: string): Promise<GameDetailsPayload> {
  const { data, error } = await supabase.functions.invoke('fetch-game-details', {
    body: { id: Number(id) },
  });
  if (error) throw error;
  const payload = (data ?? null) as { game?: GameDetailsPayload } | GameDetailsPayload | null;
  if (!payload) throw new Error('Game not found');
  return 'game' in payload && payload.game ? payload.game : (payload as GameDetailsPayload);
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
          className="h-32 w-24 shrink-0 rounded-xl border-2 border-wz-ink object-cover shadow-pop-ink"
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

      <Card variant="pop" asChild>
        <section aria-labelledby="game-answer-heading" className="mt-6 p-5">
          <h2
            id="game-answer-heading"
            className="font-mono text-xs uppercase tracking-wider text-muted-foreground"
          >
            When does it get good?
          </h2>
          {hasAspectData && !communityQuery.isError && (
            <div role="group" aria-label="Show answers for" className="mt-3 inline-flex rounded-full border-2 border-wz-ink p-0.5">
              {VIEWS.map(option => (
                <ToggleChip
                  key={option.value}
                  size="sm"
                  pressed={option.value === view}
                  onClick={() => setView(option.value)}
                >
                  {option.label}
                </ToggleChip>
              ))}
            </div>
          )}
          <ClickAnswer
            summary={summary}
            isLoading={communityQuery.isLoading}
            isError={communityQuery.isError}
            onRetry={() => void communityQuery.refetch()}
          />
          <Button
            type="button"
            variant="cta"
            size="xl"
            disabled={!addWiggMedia}
            onClick={() => navigate('/add-wigg', { state: { media: addWiggMedia } })}
            className="mt-6 w-full"
          >
            When did it click for you?
          </Button>
        </section>
      </Card>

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
              <Chip asChild key={genre}>
                <li>{genre}</li>
              </Chip>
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
