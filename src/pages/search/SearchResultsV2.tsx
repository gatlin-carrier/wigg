import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { useQuery } from '@tanstack/react-query';
import { usePageHeader } from '@/contexts/HeaderContext';
import { supabase } from '@/integrations/supabase/client';
import { searchMulti } from '@/integrations/tmdb/client';
import { searchBooks } from '@/integrations/openlibrary/client';
import { rankSearchResults, TYPE_LABELS, type SearchResultItem } from '@/lib/search/rankSearchResults';
import { mapBookResults, mapGameResults, mapTmdbResults } from '@/lib/search/mapProviderResults';

type FilterType = 'all' | 'games' | 'tv' | 'movies' | 'books';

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
};

const FILTER_OPTIONS: Array<{ value: FilterType; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'games', label: 'Games' },
  { value: 'tv', label: 'TV' },
  { value: 'movies', label: 'Movies' },
  { value: 'books', label: 'Books' },
];

function ResultCard({ item, featured = false }: { item: SearchResultItem; featured?: boolean }) {
  return (
    <Link
      to={item.url}
      className={`flex items-center rounded-xl border border-border bg-card transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
        featured ? 'gap-4 rounded-2xl p-4' : 'h-full gap-3 p-3'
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
    rawType === 'games' || rawType === 'tv' || rawType === 'movies' || rawType === 'books'
      ? rawType
      : 'all';

  const category = activeType === 'all' ? undefined : CATEGORY_COPY[activeType];

  const isGamesEnabled = hasQuery && (activeType === 'all' || activeType === 'games');
  const isTmdbEnabled = hasQuery && (activeType === 'all' || activeType === 'tv' || activeType === 'movies');
  const isBooksEnabled = hasQuery && (activeType === 'all' || activeType === 'books');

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
      return Array.isArray(data?.games) ? data.games : [];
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

  const isInitialLoading =
    (isGamesEnabled && gamesQuery.isLoading) ||
    (isTmdbEnabled && tmdbQuery.isLoading) ||
    (isBooksEnabled && booksQuery.isLoading);

  const activeQueries = [
    ...(isGamesEnabled ? [gamesQuery] : []),
    ...(isTmdbEnabled ? [tmdbQuery] : []),
    ...(isBooksEnabled ? [booksQuery] : []),
  ];
  const failedCount = activeQueries.filter((query) => query.isError).length;

  const handleRetry = () => {
    if (isGamesEnabled && gamesQuery.isError) void gamesQuery.refetch();
    if (isTmdbEnabled && tmdbQuery.isError) void tmdbQuery.refetch();
    if (isBooksEnabled && booksQuery.isError) void booksQuery.refetch();
  };

  const rankedItems = useMemo(() => {
    if (!hasQuery || isInitialLoading) return [];

    const gameItems = isGamesEnabled ? mapGameResults(gamesQuery.data) : [];
    const tmdbFilter = activeType === 'tv' ? 'tv' : activeType === 'movies' ? 'movies' : 'all';
    const tmdbItems = isTmdbEnabled ? mapTmdbResults(tmdbQuery.data?.results, tmdbFilter) : [];
    const bookItems = isBooksEnabled ? mapBookResults(booksQuery.data) : [];

    return rankSearchResults([...gameItems, ...tmdbItems, ...bookItems], trimmedQuery);
  }, [
    gamesQuery.data,
    tmdbQuery.data,
    booksQuery.data,
    hasQuery,
    isInitialLoading,
    trimmedQuery,
    isGamesEnabled,
    isTmdbEnabled,
    isBooksEnabled,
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
      <form
        role="search"
        aria-label="Title search"
        onSubmit={handleSubmit}
        className="mt-4 flex items-center gap-1 rounded-2xl border border-border bg-card p-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] transition-colors focus-within:border-transparent focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 focus-within:ring-offset-background"
      >
        <label htmlFor="wigg2-results-search" className="sr-only">
          Search for a title
        </label>
        <input
          id="wigg2-results-search"
          type="search"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          placeholder={category?.placeholder ?? 'Search titles…'}
          // Arriving from a category shortcut with nothing typed: open the keyboard right away.
          autoFocus={!hasQuery}
          className="h-11 min-w-0 flex-1 rounded-lg bg-transparent px-3 text-base text-foreground placeholder:text-muted-foreground focus-visible:outline-none [&::-webkit-search-cancel-button]:hidden"
        />
        <Button
          type="submit"
          size="lg"
          className="min-h-11 shrink-0 rounded-xl bg-purple-600 px-5 font-semibold text-white hover:bg-purple-500"
        >
          Search
        </Button>
      </form>

      <nav aria-label="Filter by type" className="mt-4 flex flex-wrap items-center gap-2">
        {FILTER_OPTIONS.map((option) => {
          const active = option.value === activeType;
          return (
            <Link
              key={option.value}
              to={filterHref(option.value)}
              aria-current={active ? 'page' : undefined}
              className={`inline-flex min-h-11 items-center justify-center rounded-full border px-4 font-mono text-xs font-medium transition-colors sm:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                active
                  ? 'border-purple-600 bg-purple-600 text-white'
                  : 'border-border bg-background text-foreground hover:bg-muted'
              }`}
            >{option.label}</Link>
          );
        })}
      </nav>

      {!hasQuery && (
        <section aria-label="Start a search" className="mt-6 rounded-2xl border border-border bg-card p-5">
          <p className="text-base text-foreground">
            {category?.prompt ?? 'Type a game, show, movie, or book title to see when players say it gets good.'}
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
          <Button
            type="button"
            onClick={handleRetry}
            className="mt-4 min-h-11 bg-purple-600 text-white hover:bg-purple-500"
          >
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

      {bestMatch && (
        <section aria-label="Best match" className="mt-6">
          <h2 className="flex items-center gap-2 font-mono text-xs uppercase tracking-[0.2em] text-muted-foreground">
            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[#f3c13a]" />
            Best match
          </h2>
          <div className="mt-2 rounded-2xl bg-gradient-to-r from-[#b794f6] via-[#c084fc] to-[#e879f9] p-px shadow-[0_18px_40px_-24px_rgba(192,132,252,0.7)]">
            <ResultCard item={bestMatch} featured />
          </div>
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
