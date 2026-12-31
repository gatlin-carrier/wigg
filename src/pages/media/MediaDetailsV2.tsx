import { useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Chip } from '@/components/wigg2/Chip';
import { CoverImage } from '@/components/media/CoverImage';
import type { MediaSearchResult } from '@/components/media/MediaSearch';
import { usePageHeader } from '@/contexts/HeaderContext';
import { getImageUrl, getMovieDetails, getTvDetails } from '@/integrations/tmdb/client';
import { fetchWorkDetails } from '@/integrations/openlibrary/client';
import { getManga, getPodcast, mangaCoverUrl } from '@/integrations/catalog/client';
import { fetchCommunityContributions } from '@/lib/api/services/communityContributions';
import { formatRating10, normalizeRatingTo10 } from '@shared/ratings/ratings';
import { summarizeClicks } from '@shared/wigg/clickSummary';
import { formatRuntime } from '@shared/wigg/format';
import { ClickAnswer } from './ClickAnswer';
import type { MediaDetailsV2Source } from './mediaDetailsV2Sources';

type Kind = 'movie' | 'tv' | 'book' | 'manga' | 'podcast';

const KIND_WORDS: Record<Kind, { label: string; about: string; noun: string }> = {
  movie: { label: 'Movie', about: 'About this movie', noun: 'movie' },
  tv: { label: 'TV', about: 'About this show', noun: 'show' },
  book: { label: 'Book', about: 'About this book', noun: 'book' },
  manga: { label: 'Manga', about: 'About this manga', noun: 'manga' },
  podcast: { label: 'Podcast', about: 'About this podcast', noun: 'podcast' },
};

/** One title's details, the same shape whatever the source. */
interface TitleDetails {
  title: string;
  year?: string;
  cover?: string;
  overview?: string;
  genres: string[];
  /** Runtime for a movie, seasons for a show. */
  length?: string;
  /** Seconds, sent with the rating like the current page does (per episode for a show). */
  durationSec?: number;
  score?: { label: string; value10: number };
  link?: { label: string; url: string };
  /** Who made it, shown under the title (a manga's author, a podcast's publisher). */
  byline?: string;
  /** A line crediting the data source, where its terms ask for one. */
  credit?: string;
}

/** Loosely typed TMDB and Open Library payloads; only the fields read here. */
interface TmdbTitlePayload {
  id?: number;
  title?: string;
  name?: string;
  release_date?: string;
  first_air_date?: string;
  runtime?: number | null;
  episode_run_time?: number[];
  number_of_seasons?: number;
  poster_path?: string | null;
  overview?: string | null;
  genres?: Array<{ name?: string }>;
  vote_average?: number | null;
}

interface OpenLibraryWorkPayload {
  key?: string;
  title?: string;
  first_publish_date?: string | number;
  cover_url?: string;
  description?: string;
  subjects?: string[];
}

function kindOf(source: MediaDetailsV2Source): Kind {
  if (source === 'tmdb-tv') return 'tv';
  if (source === 'openlibrary') return 'book';
  if (source === 'mangadex') return 'manga';
  if (source === 'podcast') return 'podcast';
  return 'movie';
}

function plural(count: number, word: string) {
  return `${count} ${word}${count === 1 ? '' : 's'}`;
}

const MANGA_STATUS: Record<string, string> = {
  ongoing: 'Ongoing',
  completed: 'Finished',
  hiatus: 'On hiatus',
  cancelled: 'Cancelled',
};

async function fetchTitle(kind: Kind, id: string): Promise<TitleDetails> {
  if (kind === 'manga') {
    const manga = await getManga(id);
    const chapters = manga.lastChapter ? plural(manga.lastChapter, 'chapter') : undefined;
    return {
      title: manga.title,
      year: manga.year ? String(manga.year) : undefined,
      cover: mangaCoverUrl(manga),
      overview: manga.description,
      genres: manga.genres,
      length: [chapters, manga.status ? MANGA_STATUS[manga.status] : undefined].filter(Boolean).join(', ') || undefined,
      byline: manga.authors.length ? manga.authors.join(', ') : undefined,
      link: { label: 'View on MangaDex', url: `https://mangadex.org/title/${encodeURIComponent(manga.id)}` },
      credit: 'Manga details from MangaDex.',
    };
  }
  if (kind === 'podcast') {
    const show = await getPodcast(id);
    return {
      title: show.title,
      cover: show.artwork,
      genres: show.genres,
      length: show.episodeCount ? plural(show.episodeCount, 'episode') : undefined,
      byline: show.publisher,
      link: show.url ? { label: 'View on Apple Podcasts', url: show.url } : undefined,
    };
  }
  if (kind === 'book') {
    const work = (await fetchWorkDetails(id)) as OpenLibraryWorkPayload;
    return {
      title: work.title ?? 'Untitled',
      year: work.first_publish_date ? String(work.first_publish_date).match(/\d{4}/)?.[0] : undefined,
      cover: work.cover_url,
      overview: work.description,
      genres: (work.subjects ?? []).slice(0, 3),
      link: work.key ? { label: 'View on Open Library', url: `https://openlibrary.org${work.key}` } : undefined,
    };
  }

  const payload = (kind === 'tv' ? await getTvDetails(Number(id)) : await getMovieDetails(Number(id))) as TmdbTitlePayload;
  const minutes =
    kind === 'movie'
      ? payload.runtime ?? undefined
      : Array.isArray(payload.episode_run_time)
        ? payload.episode_run_time[0]
        : undefined;
  const score = normalizeRatingTo10(payload.vote_average, { source: 'tmdb' });
  const seasons = payload.number_of_seasons;
  return {
    title: (kind === 'tv' ? payload.name : payload.title) ?? 'Untitled',
    year: (kind === 'tv' ? payload.first_air_date : payload.release_date)?.slice(0, 4) || undefined,
    cover: getImageUrl(payload.poster_path, 'w342'),
    overview: payload.overview ?? undefined,
    genres: (payload.genres ?? []).map(genre => genre.name).filter((name): name is string => Boolean(name)).slice(0, 3),
    length:
      kind === 'tv'
        ? typeof seasons === 'number' && seasons > 0
          ? plural(seasons, 'season')
          : undefined
        : typeof minutes === 'number' && minutes > 0
          ? formatRuntime(minutes)
          : undefined,
    durationSec: typeof minutes === 'number' && minutes > 0 ? Math.round(minutes * 60) : undefined,
    score: score !== undefined && score > 0 ? { label: 'TMDB user score', value10: score } : undefined,
    link: { label: 'View on TMDB', url: `https://www.themoviedb.org/${kind === 'tv' ? 'tv' : 'movie'}/${id}` },
  };
}

/** The 2.0 page for a movie, show, book, manga or podcast: when it gets good first, then what it is. */
export default function MediaDetailsV2() {
  const { source, id = '' } = useParams<{ source: MediaDetailsV2Source; id: string }>();
  const navigate = useNavigate();
  const kind = kindOf(source ?? 'tmdb');
  const words = KIND_WORDS[kind];

  usePageHeader({
    title: undefined,
    subtitle: undefined,
    showBackButton: true,
    showHomeButton: true,
  });

  const titleQuery = useQuery({
    queryKey: ['media-details-v2', source, id],
    queryFn: () => fetchTitle(kind, id),
    enabled: Boolean(id),
  });
  const details = titleQuery.data;
  const title = details?.title ?? '';

  const communityQuery = useQuery({
    queryKey: ['community-contributions', kind, title, id, 1000, 'with-reports'],
    queryFn: () =>
      fetchCommunityContributions({ type: kind, title, externalId: id }, { limit: 1000, includeReports: true }),
    enabled: Boolean(details && title && id),
  });

  const summary = useMemo(
    () =>
      summarizeClicks({
        scale: kind,
        points: communityQuery.data?.points ?? [],
        pointCount: communityQuery.data?.count ?? 0,
        reports: communityQuery.data?.reports ?? [],
      }),
    [communityQuery.data, kind],
  );

  const addWiggMedia = useMemo<MediaSearchResult | null>(() => {
    if (!details || !title || !source) return null;
    // Same shape as the current page sends, so ratings land on the same catalog row.
    const externalIds: NonNullable<MediaSearchResult['externalIds']> = {};
    if (kind === 'book') {
      externalIds.openlibrary_id = id;
    } else if (kind === 'manga') {
      externalIds.mangadex_id = id;
    } else if (kind === 'podcast') {
      externalIds.itunes_id = Number(id);
    } else if (!Number.isNaN(Number(id))) {
      externalIds.tmdb_id = Number(id);
      if (kind === 'movie') externalIds.tmdb_media_type = 'movie';
    }
    return {
      id: `${source}:${id}`,
      title,
      type: kind,
      year: details.year ? Number.parseInt(details.year, 10) : undefined,
      coverImage: details.cover,
      description: details.overview,
      duration: details.durationSec,
      externalIds: Object.keys(externalIds).length ? externalIds : undefined,
    };
  }, [details, id, kind, source, title]);

  if (titleQuery.isLoading) {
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

  if (titleQuery.isError || !details) {
    return (
      <div className="container mx-auto max-w-2xl px-4 py-6">
        <div role="alert" className="rounded-2xl border border-border bg-card p-5">
          <h1 className="text-lg font-semibold text-foreground">{`We couldn't load this ${words.noun}`}</h1>
          <p className="mt-1 text-sm text-muted-foreground">Check your connection and try again.</p>
          <Button type="button" variant="outline" className="mt-3 min-h-11" onClick={() => void titleQuery.refetch()}>
            Try again
          </Button>
        </div>
      </div>
    );
  }

  const meta = [words.label, details.year, details.length].filter(Boolean).join(' · ');

  return (
    <article className="container mx-auto max-w-2xl px-4 py-5 font-sans">
      <header className="flex items-start gap-4">
        <CoverImage
          src={details.cover}
          alt={`${title} cover`}
          className="h-32 w-24 shrink-0 rounded-xl border-2 border-wz-ink object-cover shadow-pop-ink"
          width="80"
          height="112"
          decoding="async"
        />
        <div className="min-w-0 pt-1">
          <p className="font-mono text-xs uppercase tracking-wider text-muted-foreground">{meta}</p>
          <h1 className="mt-1 font-display text-3xl leading-tight text-foreground sm:text-4xl">{title}</h1>
          {details.byline && <p className="mt-1 text-sm text-muted-foreground">{details.byline}</p>}
        </div>
      </header>

      <Card variant="pop" asChild>
        <section aria-labelledby="title-answer-heading" className="mt-6 p-5">
          <h2
            id="title-answer-heading"
            className="font-mono text-xs uppercase tracking-wider text-muted-foreground"
          >
            When does it get good?
          </h2>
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

      <section aria-labelledby="title-about-heading" className="mt-8">
        <h2 id="title-about-heading" className="text-base font-medium text-foreground">
          {words.about}
        </h2>
        {details.overview && (
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{details.overview}</p>
        )}
        {details.genres.length > 0 && (
          <ul aria-label="Genres" className="mt-3 flex flex-wrap gap-2">
            {details.genres.map(genre => (
              <Chip asChild key={genre}>
                <li>{genre}</li>
              </Chip>
            ))}
          </ul>
        )}
        <dl className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm">
          {details.score && (
            <div>
              <dt className="text-xs text-muted-foreground">{details.score.label}</dt>
              <dd className="font-medium text-foreground">{`${formatRating10(details.score.value10)}/10`}</dd>
            </div>
          )}
          {details.link && (
            <div>
              <dt className="sr-only">{`More about this ${words.noun}`}</dt>
              <dd>
                <a
                  href={details.link.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-1 text-sm text-foreground underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {details.link.label}
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </dd>
            </div>
          )}
        </dl>
        {details.credit && <p className="mt-4 text-xs text-muted-foreground">{details.credit}</p>}
      </section>
    </article>
  );
}
