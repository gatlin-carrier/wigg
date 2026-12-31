import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { PillLink } from '@/components/wigg2/PillLink';
import { SearchBox } from '@/components/wigg2/SearchBox';
import { useQuery } from '@tanstack/react-query';
import { usePageHeader } from '@/contexts/HeaderContext';
import { supabase } from '@/integrations/supabase/client';
import { searchMulti } from '@/integrations/tmdb/client';
import { searchBooks } from '@/integrations/openlibrary/client';
import { searchManga, searchPodcastShows } from '@/integrations/catalog/client';
import { isCloseGameTitle, normalizeTitle, rankSearchResults, TYPE_LABELS, type SearchResultItem } from '@shared/search/rankSearchResults';
import { mapBookResults, mapGameResults, mapTmdbResults } from '@shared/search/mapProviderResults';
import { mapMangaResults, mapPodcastResults } from '@/lib/search/mapCatalogResults';

type FilterType = 'all' | 'games' | 'tv' | 'movies' | 'books' | 'manga' | 'podcasts';

const CATEGORY_COPY: Record<Exclude<FilterType, 'all'>, { heading: string; placeholder: string; prompt: string }> = {
  games: {
    heading: 'Search games',
    placeholder: 'Search games…',
    prompt: "Type a game's title to see when players say it gets good.",
  },
  tv: {
    heading: 'Search TV shows',
    placeholder: 'Search TV shows…',
    prompt: "Type a show's title to see when viewers say it gets good.",
  },
  movies: {
    heading: 'Search movies',
    placeholder: 'Search movies…',
    prompt: "Type a movie's title to see when viewers say it gets good.",
  },
  books: {
    heading: 'Search books',
    placeholder: 'Search books…',
    prompt: "Type a book's title to see when readers say it gets good.",
  },
  manga: {
    heading: 'Search manga',
    placeholder: 'Search manga…',
    prompt: "Type a manga's title to see when readers say it gets good.",
  },
  podcasts: {
    heading: 'Search podcasts',
    placeholder: 'Search podcasts…',
    prompt: "Type a podcast's name to see when listeners say it gets good.",
  },
};

const FILTER_OPTIONS: Array<{ value: FilterType; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'games', label: 'Games' },
  { value: 'tv', label: 'TV' },
  { value: 'movies', label: 'Movies' },
  { value: 'books', label: 'Books' },
  { value: 'manga', label: 'Manga' },
  { value: 'podcasts', label: 'Podcasts' },
];

function ResultCard({ item, featured = false }: { item: SearchResultItem; featured?: boolean }) {
  return (
    <Link
      to={item.url}
      className={`flex items-center bg-card transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring ${
        featured ? 'gap-4 rounded-2xl p-4' : 'h-full gap-3 rounded-xl border border-border p-3'
      }`}
    >
      {item.imageUrl && (
        <img
          src={item.imageUrl}
          alt=""
          className={`shrink-0 rounded object-cover ${featured ? 'h-28 w-20 rounded-lg' : 'h-16 w-12'}`}
        />
      )}
      <div className="min-w-0">
        <p
          className={
            featured
              ? 'font-display text-2xl font-normal text-foreground sm:text-3xl'
              : 'font-medium text-foreground'
          }
        >
          {item.title}
        </p>
        <p className={`flex flex-wrap items-center gap-x-2 font-mono text-xs text-muted-foreground ${featured ? 'mt-1' : ''}`}>
          <span>{TYPE_LABELS[item.type]}</span>
          {item.year ? (
            <>
              <span aria-hidden="true">·</span>
              <span>{item.year}</span>
            </>
          ) : null}
          <span aria-hidden="true">·</span>
          <span>{item.providerLabel}</span>
        </p>
      </div>
    </Link>
  );
}

export default function SearchResultsV2() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const q = searchParams.get('q') ?? '';
  const trimmedQuery = q.trim();
  const hasQuery = trimmedQuery.length > 0;
  const rawType = searchParams.get('type');
  const activeType: FilterType =
    rawType && FILTER_OPTIONS.some(option => option.value === rawType && rawType !== 'all')
      ? (rawType as FilterType)
      : 'all';

  const category = activeType === 'all' ? undefined : CATEGORY_COPY[activeType];

  const isGamesEnabled = hasQuery && (activeType === 'all' || activeType === 'games');
  const isTmdbEnabled = hasQuery && (activeType === 'all' || activeType === 'tv' || activeType === 'movies');
  const isBooksEnabled = hasQuery && (activeType === 'all' || activeType === 'books');
  const isMangaEnabled = hasQuery && (activeType === 'all' || activeType === 'manga');
  const isPodcastsEnabled = hasQuery && (activeType === 'all' || activeType === 'podcasts');

  const filterHref = (value: FilterType): string => {
    const next = new URLSearchParams(searchParams);
    if (value === 'all') next.delete('type');
    else next.set('type', value);
    const qs = next.toString();
    return qs ? `/search?${qs}` : '/search';
  };

  usePageHeader({
    title: undefined,
    subtitle: undefined,
    showBackButton: true,
    showHomeButton: true,
  });

  const [inputValue, setInputValue] = useState(q);
  useEffect(() => {
    setInputValue(q);
  }, [q]);

  const gamesQuery = useQuery({
    queryKey: ['search-v2', 'games', trimmedQuery],
    enabled: isGamesEnabled,
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke('search-games', {
        body: { q: trimmedQuery, limit: 20 },
      });
      if (error) throw error;
      const games: Array<{ name?: string }> = Array.isArray(data?.games) ? data.games : [];
      if (games.length) return games;

      // A typo can leave the ranker with no candidates. Try at most two
      // shorter searches, then keep only close matches to the full title.
      const title = normalizeTitle(trimmedQuery);
      const words = title.split(' ');
      if (words.length < 2 || title.length < 6 || title.length > 100) return [];
      const prefix = words.length === 2 ? words[0].slice(0, 3) : words[0];
      const suffix = words.slice(-Math.min(2, words.length - 1)).join(' ');
      const queries = [...new Set([prefix, suffix])].filter(part => part.length >= 3);
      const candidates = await Promise.all(queries.map(async q => {
        const response = await supabase.functions.invoke('search-games', { body: { q, limit: 25 } });
        if (response.error || !Array.isArray(response.data?.games)) return [];
        return response.data.games as Array<{ name?: string }>;
      }));
      return candidates.flat().filter(game => game?.name && isCloseGameTitle(title, game.name));
    },
    staleTime: 1000 * 60 * 5,
    retry: false,
  });

  const tmdbQuery = useQuery({
    queryKey: ['search-v2', 'tmdb', trimmedQuery],
    enabled: isTmdbEnabled,
    queryFn: () => searchMulti(trimmedQuery),
    staleTime: 1000 * 60 * 5,
    retry: false,
  });

  const booksQuery = useQuery({
    queryKey: ['search-v2', 'books', trimmedQuery],
    enabled: isBooksEnabled,
    queryFn: () => searchBooks(trimmedQuery, 20),
    staleTime: 1000 * 60 * 5,
    retry: false,
  });

  const mangaQuery = useQuery({
    queryKey: ['search-v2', 'manga', trimmedQuery],
    enabled: isMangaEnabled,
    queryFn: () => searchManga(trimmedQuery),
    staleTime: 1000 * 60 * 5,
    retry: false,
  });

  const podcastsQuery = useQuery({
    queryKey: ['search-v2', 'podcasts', trimmedQuery],
    enabled: isPodcastsEnabled,
    queryFn: () => searchPodcastShows(trimmedQuery),
    staleTime: 1000 * 60 * 5,
    retry: false,
  });

  const isInitialLoading =
    (isGamesEnabled && gamesQuery.isLoading) ||
    (isTmdbEnabled && tmdbQuery.isLoading) ||
    (isBooksEnabled && booksQuery.isLoading) ||
    (isMangaEnabled && mangaQuery.isLoading) ||
    (isPodcastsEnabled && podcastsQuery.isLoading);

  const unavailable = [
    isGamesEnabled && gamesQuery.isError && 'Games',
    isTmdbEnabled && tmdbQuery.isError && 'TV and movies',
    isBooksEnabled && booksQuery.isError && 'Books',
    isMangaEnabled && mangaQuery.isError && 'Manga',
    isPodcastsEnabled && podcastsQuery.isError && 'Podcasts',
  ].filter(Boolean);
  const failedCount = unavailable.length;

  const handleRetry = () => {
    if (isGamesEnabled && gamesQuery.isError) void gamesQuery.refetch();
    if (isTmdbEnabled && tmdbQuery.isError) void tmdbQuery.refetch();
    if (isBooksEnabled && booksQuery.isError) void booksQuery.refetch();
    if (isMangaEnabled && mangaQuery.isError) void mangaQuery.refetch();
    if (isPodcastsEnabled && podcastsQuery.isError) void podcastsQuery.refetch();
  };

  const rankedItems = useMemo(() => {
    if (!hasQuery || isInitialLoading) return [];

    const gameItems = isGamesEnabled ? mapGameResults(gamesQuery.data) : [];
    const tmdbFilter = activeType === 'tv' ? 'tv' : activeType === 'movies' ? 'movies' : 'all';
    const tmdbItems = isTmdbEnabled ? mapTmdbResults(tmdbQuery.data?.results, tmdbFilter) : [];
    const bookItems = isBooksEnabled ? mapBookResults(booksQuery.data) : [];
    const mangaItems = isMangaEnabled ? mapMangaResults(mangaQuery.data) : [];
    const podcastItems = isPodcastsEnabled ? mapPodcastResults(podcastsQuery.data) : [];

    return rankSearchResults(
      [...gameItems, ...tmdbItems, ...bookItems, ...mangaItems, ...podcastItems],
      trimmedQuery,
    );
  }, [
    gamesQuery.data,
    tmdbQuery.data,
    booksQuery.data,
    mangaQuery.data,
    podcastsQuery.data,
    hasQuery,
    isInitialLoading,
    trimmedQuery,
    isGamesEnabled,
    isTmdbEnabled,
    isBooksEnabled,
    isMangaEnabled,
    isPodcastsEnabled,
    activeType,
  ]);

  const bestMatch = rankedItems[0];
  const otherResults = rankedItems.slice(1);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const next = new URLSearchParams(searchParams);
    if (inputValue.trim()) next.set('q', inputValue);
    else next.delete('q');
    const qs = next.toString();
    navigate(qs ? `/search?${qs}` : '/search');
  };

  return (
    <div className="container mx-auto max-w-4xl px-4 py-6 font-sans">
      <h1 className="font-display text-3xl font-normal tracking-tight text-foreground sm:text-4xl">
        {trimmedQuery ? `Results for "${q}"` : (category?.heading ?? 'Search WIGG')}
      </h1>
      <SearchBox
        id="wigg2-results-search"
        value={inputValue}
        onChange={setInputValue}
        onSubmit={handleSubmit}
        placeholder={category?.placeholder ?? 'Search titles…'}
        // Arriving from a category shortcut with nothing typed: open the keyboard right away.
        autoFocus={!hasQuery}
        className="mt-4"
      />

      <nav aria-label="Filter by type" className="mt-4 flex flex-wrap items-center gap-2">
        {FILTER_OPTIONS.map((option) => {
          const active = option.value === activeType;
          return (
            <PillLink key={option.value} to={filterHref(option.value)} active={active}>
              {option.label}
            </PillLink>
          );
        })}
      </nav>

      {!hasQuery && (
        <section aria-label="Start a search" className="mt-6 rounded-2xl border border-border bg-card p-5">
          <p className="text-base text-foreground">
            {category?.prompt ?? 'Type the title of a game, show, movie, book, manga or podcast to see when people say it gets good.'}
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            Enter a specific title above, or pick a category filter to narrow what you browse.
          </p>
        </section>
      )}

      {hasQuery && isInitialLoading && (
        <p role="status" className="mt-8 text-sm text-muted-foreground">
          Searching for "{trimmedQuery}"…
        </p>
      )}

      {hasQuery && !isInitialLoading && rankedItems.length === 0 && failedCount > 0 && (
        <div role="alert" className="mt-8 rounded-2xl border border-destructive/40 bg-card p-5">
          <p className="text-base font-medium text-foreground">
            We couldn&apos;t load search results right now.
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            A search source didn&apos;t respond. Check your connection and try again.
          </p>
          <Button type="button" variant="cta" onClick={handleRetry} className="mt-4 min-h-11 rounded-xl">
            Try again
          </Button>
        </div>
      )}

      {hasQuery && !isInitialLoading && rankedItems.length === 0 && failedCount === 0 && (
        <section aria-label="No results" className="mt-8 rounded-2xl border border-border bg-card p-5">
          <h2 className="text-lg font-semibold text-foreground">No results for &quot;{q}&quot;</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Check the spelling or try a shorter title. You can also pick another type filter.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-4">
            <Link
              to={(() => {
                const next = new URLSearchParams(searchParams);
                next.delete('q');
                const qs = next.toString();
                return qs ? `/search?${qs}` : '/search';
              })()}
              className="inline-flex min-h-11 items-center justify-center rounded-lg border border-border px-4 text-sm font-medium text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Clear search
            </Link>
          </div>
        </section>
      )}

      {bestMatch && failedCount > 0 && (
        <Card className="mt-6 flex flex-wrap items-center justify-between gap-3 p-4">
          <p role="status" className="text-sm text-foreground">
            {unavailable.join(', ')} unavailable. Showing partial results.
          </p>
          <Button type="button" variant="outline" className="min-h-11 rounded-xl" onClick={handleRetry}>
            Retry missing results
          </Button>
        </Card>
      )}

      {bestMatch && (
        <section aria-label="Best match" className="mt-6">
          <h2 className="flex items-center gap-2 font-mono text-xs uppercase tracking-[0.2em] text-muted-foreground">
            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-wz-yellow" />
            Best match
          </h2>
          <Card variant="pop" className="mt-2 overflow-hidden">
            <ResultCard item={bestMatch} featured />
          </Card>
        </section>
      )}

      {otherResults.length > 0 && (
        <section aria-label="More results" className="mt-8">
          <h2 className="text-base font-medium text-foreground">More results</h2>
          <ul className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {otherResults.map((item) => (
              <li key={item.url}>
                <ResultCard item={item} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
