import React, { useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import MediaTile from '@/components/media/MediaTile';
import { MediaTileSkeletonRow } from '@/components/media/MediaTileSkeleton';
import { useTmdbSearch, useTmdbMovieGenres, useTmdbTvGenres } from '@/integrations/tmdb/hooks';
import { useOpenLibrarySearch } from '@/integrations/openlibrary/searchHooks';
import { Button } from '@/components/ui/button';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { usePageHeader } from '@/contexts/HeaderContext';
import { usePodcastSearch } from '@/integrations/podcast-search/hooks';
import { useGameSearch } from '@/integrations/games/hooks';
import { useAnilistMangaSearch } from '@/integrations/anilist/hooks';
import { useSmartSearch } from '@/integrations/smart-search/hooks';
import type { SmartSearchInput, EntityCard } from '@/integrations/smart-search/types';

function isAnime(item: { genre_ids?: number[]; original_language?: string; origin_country?: string[] }, movieGenres: Record<number,string>, tvGenres: Record<number,string>) {
  const ids: number[] = item.genre_ids || [];
  const names = ids.map(id => movieGenres[id] || tvGenres[id]).filter(Boolean).map((s) => s.toLowerCase());
  const lang = (item.original_language || '').toLowerCase();
  const countries: string[] = item.origin_country || [];
  return names.includes('animation') && (lang === 'ja' || countries.includes('JP'));
}

// Keep cards mounted as results from other providers arrive.
const CollapsibleSection = ({
  id,
  title,
  count,
  collapsedSections,
  toggleSection,
  children,
}: {
  id: string;
  title: string;
  count?: number;
  collapsedSections: ReadonlySet<string>;
  toggleSection: (id: string) => void;
  children: React.ReactNode;
}) => {
  const isCollapsed = collapsedSections.has(id);

  return (
    <section id={id} className="space-y-3 mb-8">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-medium">{title}</h2>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => toggleSection(id)}
          className="flex items-center gap-2 text-gray-600 hover:text-gray-900"
        >
          <span className="text-sm">{count} result{count !== 1 ? 's' : ''}</span>
          {isCollapsed ? (
            <ChevronDown className="h-4 w-4" />
          ) : (
            <ChevronUp className="h-4 w-4" />
          )}
        </Button>
      </div>
      {!isCollapsed && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
          {children}
        </div>
      )}
    </section>
  );
};

const categories = { games: 'Games', tv: 'TV', movies: 'Movies', books: 'Books', anime: 'Anime', manga: 'Manga', podcasts: 'Podcasts' };
type Category = keyof typeof categories;
const types = Object.keys(categories) as Category[];

function normalize(value: string) {
  return value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

export default function SearchPage() {
  const [params] = useSearchParams();
  // Reset debounced provider hooks before painting a different query.
  return <Results key={params.get('q') ?? ''} />;
}

function Results() {
  const [sp, setSp] = useSearchParams();
  const navigate = useNavigate();
  const q = sp.get('q') || '';
  const trimmedQuery = q.trim();
  const hasQuery = trimmedQuery.length > 0;
  
  const active = types.find(id => sp.get('type') === id);
  const modern = !!active || !hasQuery || sp.get('ff')?.split(',').includes('wigg-2-0');
  const [draft, setDraft] = useState(q);
  function search(value: string, category?: Category) {
    const next = new URLSearchParams(sp);
    next.set('ff', 'wigg-2-0');
    if (value.trim()) next.set('q', value);
    else next.delete('q');
    if (category) next.set('type', category);
    else next.delete('type');
    setSp(next);
  }

  // Configure global header for this page
  usePageHeader({
    title: "Search Results",
    subtitle: q ? `Results for "${q}"` : undefined,
    showBackButton: true,
    showHomeButton: true,
  });
  
  // Collapse state management
  const [collapsedSections, setCollapsedSections] = useState<Set<string>>(new Set());
  
  const toggleSection = (sectionId: string) => {
    setCollapsedSections(prev => {
      const newSet = new Set(prev);
      if (newSet.has(sectionId)) {
        newSet.delete(sectionId);
      } else {
        newSet.add(sectionId);
      }
      return newSet;
    });
  };

  const { data: tmdb, isLoading: isTmdbLoading, isError: failedTmdb, isFetching: isTmdbFetching } = useTmdbSearch(q, 'multi');
  const { data: books, isLoading: isBooksLoading, isError: failedBooks, isFetching: isBooksFetching } = useOpenLibrarySearch(q);
  const { data: movieGenres = {} } = useTmdbMovieGenres();
  const { data: tvGenres = {} } = useTmdbTvGenres();
  const { data: podcast, isLoading: isPodcastLoading, isError: failedPodcast, isFetching: isPodcastFetching } = usePodcastSearch(q);
  const { data: gameResults = [], isLoading: isGamesLoading, isError: failedGames, isFetching: isGamesFetching } = useGameSearch(q);
  const { data: mangaResults = [], isLoading: isMangaLoading, isError: failedManga, isFetching: isMangaFetching } = useAnilistMangaSearch(q);
  const needle = normalize(q);
  function score(title = '') {
    const name = normalize(title);
    if (!needle || !name) return 0;
    if (name === needle) return 3;
    if (needle.startsWith(name + ' ')) return 2;
    return name.startsWith(needle + ' ') ? 1 : 0;
  }
  function rank<T>(rows: readonly T[], title: (item: T) => string | undefined) {
    return modern ? [...rows].sort((a, b) => score(title(b)) - score(title(a))) : rows;
  }
  const games = rank(gameResults as Array<{ id: number; name: string }>, g => g.name);
  const booksList = rank(books ?? [], b => b.title);

  const locale = typeof navigator !== 'undefined' ? (navigator.language || 'en-US') : 'en-US';
  const ssInput: SmartSearchInput = { user_query: trimmedQuery || q, locale, market: (locale.split('-')[1] || 'US').toUpperCase(), user_profile: { last_vertical: 'tv' }, cost_budget: { max_providers: 3, allow_fallbacks: true } };
  const { data: smartResolved } = useSmartSearch(ssInput, hasQuery && !modern);

  const tv = rank((tmdb?.results || []).filter((r) => (r.media_type === 'tv')), r => r.title ?? r.name);
  const movies = rank((tmdb?.results || []).filter((r) => (r.media_type === 'movie')), r => r.title ?? r.name);
  const anime = rank((tmdb?.results || []).filter((r) => isAnime(r as any, movieGenres, tvGenres)), r => r.title ?? r.name);
  const showTvSkeleton = hasQuery && tv.length === 0 && (isTmdbLoading || isTmdbFetching);
  const showAnimeSkeleton = hasQuery && anime.length === 0 && (isTmdbLoading || isTmdbFetching);
  const showMoviesSkeleton = hasQuery && movies.length === 0 && (isTmdbLoading || isTmdbFetching);
  const showBookSkeleton = hasQuery && booksList.length === 0 && (isBooksLoading || isBooksFetching);
  const showGameSkeleton = hasQuery && games.length === 0 && (isGamesLoading || isGamesFetching);
  const showMangaSkeleton = hasQuery && mangaResults.length === 0 && (isMangaLoading || isMangaFetching);
  const showPodcastSkeleton = hasQuery && !podcast?.resolved && (isPodcastLoading || isPodcastFetching);

  function entityToUrl(e: EntityCard): string | undefined {
    const p: any = e.providers || {};
    switch (e.type) {
      case 'tv':
        if (p.tmdb?.id) return `/media/tmdb-tv/${p.tmdb.id}`;
        break;
      case 'movie':
        if (p.tmdb?.id) return `/media/tmdb/${p.tmdb.id}`;
        break;
      case 'book':
        if (p.openlibrary?.id || p.openlibrary?.key) return `/media/openlibrary/${encodeURIComponent(p.openlibrary.id || p.openlibrary.key)}`;
        break;
      case 'anime':
        if (p.anilist?.id) return `/media/anilist/${p.anilist.id}`;
        break;
      case 'manga':
        if (p.anilist?.id) return `/media/anilist-manga/${p.anilist.id}`;
        break;
      case 'game':
        if (p.igdb?.id) return `/media/game/${p.igdb.id}`;
        break;
      case 'podcast':
        return undefined;
    }
    return undefined;
  }

  const sectionProps = { collapsedSections, toggleSection };

  const sections = {
    tv: (
      showTvSkeleton ? (
        <CollapsibleSection {...sectionProps} id="tv" title="TV">
          <MediaTileSkeletonRow
            count={10}
            containerClassName="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3"
            itemClassName="w-full"
          />
        </CollapsibleSection>
      ) : tv.length > 0 && (
        <CollapsibleSection {...sectionProps} id="tv" title="TV" count={tv.length}>
          {tv.slice(0,40).map((r) => {
            const title = r.name ?? 'Untitled';
            const poster = r.poster_path ? `https://image.tmdb.org/t/p/w342${r.poster_path}` : undefined;
            const year = (r.first_air_date || '').slice(0, 4);
            const rating = typeof r.vote_average === 'number' ? `${r.vote_average.toFixed(1)}/10` : undefined;
            return (
              <MediaTile key={`tv-${r.id}`} title={title} imageUrl={poster} year={year} ratingLabel={rating} onClick={() => navigate(`/media/tmdb-tv/${r.id}`)}
                mediaData={{ source: 'tmdb-tv', id: String(r.id), title, type: 'tv', posterUrl: poster, year }}
              />
            );
          })}
        </CollapsibleSection>
      )
    ),
    anime: (
      showAnimeSkeleton ? (
        <CollapsibleSection {...sectionProps} id="anime" title="Anime">
          <MediaTileSkeletonRow
            count={10}
            containerClassName="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3"
            itemClassName="w-full"
          />
        </CollapsibleSection>
      ) : anime.length > 0 && (
        <CollapsibleSection {...sectionProps} id="anime" title="Anime" count={anime.length}>
          {anime.slice(0,40).map((r) => {
            const title = r.title ?? r.name ?? 'Untitled';
            const poster = r.poster_path ? `https://image.tmdb.org/t/p/w342${r.poster_path}` : undefined;
            const year = (r.release_date || r.first_air_date || '').slice(0, 4);
            const rating = typeof r.vote_average === 'number' ? `${r.vote_average.toFixed(1)}/10` : undefined;
            return (
              <MediaTile key={`anime-${r.media_type}-${r.id}`} title={title} imageUrl={poster} year={year} ratingLabel={rating} onClick={() => navigate(`/media/tmdb${r.media_type === 'tv' ? '-tv' : ''}/${r.id}`)}
                mediaData={{
                  source: r.media_type === 'tv' ? 'tmdb-tv' : 'tmdb',
                  id: String(r.id),
                  title,
                  type: r.media_type === 'tv' ? 'tv' : 'movie',
                  posterUrl: poster,
                  year
                }}
              />
            );
          })}
        </CollapsibleSection>
      )
    ),
    movies: (
      showMoviesSkeleton ? (
        <CollapsibleSection {...sectionProps} id="movies" title="Movies">
          <MediaTileSkeletonRow
            count={10}
            containerClassName="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3"
            itemClassName="w-full"
          />
        </CollapsibleSection>
      ) : movies.length > 0 && (
        <CollapsibleSection {...sectionProps} id="movies" title="Movies" count={movies.length}>
          {movies.slice(0,40).map((r) => {
            const title = r.title ?? 'Untitled';
            const poster = r.poster_path ? `https://image.tmdb.org/t/p/w342${r.poster_path}` : undefined;
            const year = (r.release_date || '').slice(0, 4);
            const rating = typeof r.vote_average === 'number' ? `${r.vote_average.toFixed(1)}/10` : undefined;
            return (
              <MediaTile key={`movie-${r.id}`} title={title} imageUrl={poster} year={year} ratingLabel={rating} onClick={() => navigate(`/media/tmdb/${r.id}`)}
                mediaData={{ source: 'tmdb', id: String(r.id), title, type: 'movie', posterUrl: poster, year }}
              />
            );
          })}
        </CollapsibleSection>
      )
    ),
    books: (
      showBookSkeleton ? (
        <CollapsibleSection {...sectionProps} id="books" title="Books">
          <MediaTileSkeletonRow
            count={10}
            containerClassName="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3"
            itemClassName="w-full"
          />
        </CollapsibleSection>
      ) : booksList.length > 0 && (
        <CollapsibleSection {...sectionProps} id="books" title="Books" count={booksList.length}>
          {booksList.slice(0,40).map((b) => (
            <MediaTile 
              key={`book-${b.id}`} 
              title={b.title} 
              imageUrl={b.cover_url} 
              year={b.year} 
              tags={b.genre ? [b.genre] : []}
              onClick={() => navigate(`/media/openlibrary/${encodeURIComponent(b.id)}`)}
              mediaData={{ source: 'openlibrary', id: String(b.id), title: b.title, type: 'book', posterUrl: b.cover_url, year: b.year }}
            />
          ))}
        </CollapsibleSection>
      )
    ),
    games: (
      showGameSkeleton ? (
        <CollapsibleSection {...sectionProps} id="games" title="Games">
          <MediaTileSkeletonRow
            count={10}
            containerClassName="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3"
            itemClassName="w-full"
          />
        </CollapsibleSection>
      ) : games.length > 0 && (
        <CollapsibleSection {...sectionProps} id="games" title="Games" count={games.length}>
          {games.slice(0,40).map((g: any) => (
            <MediaTile
              key={`game-${g.id}`}
              title={g.name}
              imageUrl={g.cover}
              year={g.releaseDate}
              ratingLabel={typeof g.rating === 'number' ? `${g.rating}/100` : undefined}
              onClick={() => navigate(`/media/game/${g.id}`)}
              mediaData={{ source: 'game', id: String(g.id), title: g.name, type: 'game', posterUrl: g.cover, year: g.releaseDate }}
            />
          ))}
        </CollapsibleSection>
      )
    ),
    manga: (
      showMangaSkeleton ? (
        <CollapsibleSection {...sectionProps} id="manga" title="Manga">
          <MediaTileSkeletonRow
            count={10}
            containerClassName="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3"
            itemClassName="w-full"
          />
        </CollapsibleSection>
      ) : mangaResults.length > 0 && (
        <CollapsibleSection {...sectionProps} id="manga" title="Manga" count={mangaResults.length}>
          {mangaResults.slice(0,40).map((m: any) => {
            const title = m?.title?.english || m?.title?.romaji || m?.title?.native || 'Untitled';
            const cover = m?.coverImage?.extraLarge || m?.coverImage?.large || undefined;
            const year = m?.startDate?.year || undefined;
            const rating = typeof m?.averageScore === 'number' ? `${(m.averageScore / 10).toFixed(1)}/10` : undefined;
            const tags: string[] = Array.isArray(m?.genres) ? (m.genres as string[]).slice(0, 2) : [];
            return (
              <MediaTile
                key={`manga-${m.id}`}
                title={title}
                imageUrl={cover}
                year={year}
                ratingLabel={rating}
                tags={tags}
                onClick={() => navigate(`/media/anilist-manga/${m.id}`)}
                mediaData={{ source: 'anilist-manga', id: String(m.id), title, type: 'manga', posterUrl: cover, year }}
              />
            );
          })}
        </CollapsibleSection>
      )
    ),
    podcasts: (
      showPodcastSkeleton ? (
        <CollapsibleSection {...sectionProps} id="podcasts" title="Podcasts">
          <MediaTileSkeletonRow
            count={6}
            containerClassName="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3"
            itemClassName="w-full"
          />
        </CollapsibleSection>
      ) : podcast?.resolved && (
        <CollapsibleSection {...sectionProps} id="podcasts" title="Podcasts" count={1 + (podcast.resolved.alternatives?.length || 0)}>
          {(() => {
            const tiles: Array<{ key: string; title: string; imageUrl?: string; subtitle?: string }> = [];
            const main = podcast.resolved.show;
            tiles.push({ key: main.id, title: main.title, imageUrl: main.artwork?.url, subtitle: main.publisher });
            (podcast.resolved.alternatives || []).forEach((alt, i) => {
              tiles.push({ key: `alt-${i}-${alt.appleId ?? i}`, title: alt.title, imageUrl: undefined, subtitle: alt.publisher });
            });
            return tiles.map(t => (
              <MediaTile key={t.key} title={t.title} imageUrl={t.imageUrl} tags={t.subtitle ? [t.subtitle] : []} />
            ));
          })()}
        </CollapsibleSection>
      )
    ),
  };
  const counts = { tv: tv.length, anime: anime.length, movies: movies.length, books: booksList.length,
    games: games.length, manga: mangaResults.length, podcasts: podcast?.resolved ? 1 : 0 };
  const totalCount = Object.values(counts).reduce((a, b) => a + b, 0);
  const scores = {
    games: score(games[0]?.name), books: score(booksList[0]?.title),
    tv: score(tv[0]?.name), movies: score(movies[0]?.title),
    anime: score(anime[0]?.title ?? anime[0]?.name),
    manga: score(mangaResults[0]?.title?.english), podcasts: score(podcast?.resolved?.show?.title),
  };
  const pending = { tv: showTvSkeleton, anime: showAnimeSkeleton, movies: showMoviesSkeleton,
    books: showBookSkeleton, games: showGameSkeleton, manga: showMangaSkeleton, podcasts: showPodcastSkeleton };
  const failed = { tv: failedTmdb, anime: failedTmdb, movies: failedTmdb, games: failedGames,
    manga: failedManga, books: failedBooks, podcasts: failedPodcast };
  const order: Category[] = modern ? [...types].sort((a,b) => scores[b] - scores[a])
    : ['tv', 'anime', 'movies', 'books', 'games', 'manga', 'podcasts'];
  const visible = active ? [active] : order;
  const empty = visible.every(id => !counts[id] && !pending[id]);
  const label = active ? categories[active] : 'all titles';

  return (
    <div className="container mx-auto px-4 py-6 max-w-6xl">
      {modern ? (
        <div className="mb-6 rounded-2xl bg-[#141631] p-4 text-white">
          <form role="search" className="flex gap-2" onSubmit={e => {
            e.preventDefault();
            search(draft, active);
          }}>
            <input type="search" aria-label={`Search ${label}`} placeholder={`Search ${label}…`}
              value={draft} onChange={e => setDraft(e.target.value)}
              className="min-w-0 flex-1 rounded-xl border border-white/30 bg-white/5 px-3 focus-visible:outline-amber-300" />
            <Button className="min-h-11 rounded-xl bg-purple-700 text-white hover:bg-purple-800">Search</Button>
          </form>
          <div role="group" aria-label="Filter by media type" className="mt-3 flex flex-wrap gap-2">
            {[undefined, ...types].map(id => (
              <button key={id ?? 'all'} aria-pressed={active === id} onClick={() => search(q, id)}
                className="min-h-11 rounded-full border border-white/30 px-3 text-sm aria-pressed:bg-white aria-pressed:text-slate-950">
                {id ? categories[id] : 'All'}{id && counts[id] ? ` (${counts[id]})` : ''}
              </button>
            ))}
          </div>
          {!hasQuery ? <p className="mt-4">Enter a title to search {label}.</p> :
            empty && <p role="status" className="mt-4">{visible.some(id => failed[id])
              ? 'Some results could not load. Refresh to retry or try another title.'
              : 'No matches here. Try a shorter title or another category.'}</p>}
        </div>
      ) : (
        <div className="flex flex-wrap gap-2 mb-6">
          {order.filter(id => counts[id]).map(id => (
            <Button key={id} asChild variant="outline" size="sm">
              <a href={`#${id}`} onClick={() => { if (collapsedSections.has(id)) toggleSection(id); }}>
                {categories[id]} ({counts[id]})
              </a>
            </Button>
          ))}
        </div>
      )}
      {hasQuery && visible.map(id => <React.Fragment key={id}>{sections[id]}</React.Fragment>)}
      {/* Did you mean (fuzzy suggestions via Smart Search) */}
      {!modern && totalCount === 0 && smartResolved && (
        <div className="space-y-2">
          <div className="text-sm text-gray-600">Did you mean:</div>
          <div className="flex flex-col gap-2">
            {[smartResolved.primary, ...smartResolved.alternatives].slice(0,3).map((e) => {
              const url = entityToUrl(e);
              return (
                <button key={e.title_id} className="text-left text-blue-600 hover:underline" onClick={() => url ? navigate(url) : undefined}>
                  {e.display_title}{e.year_start ? ` (${e.year_start})` : ''} — {e.type}
                </button>
              );
            })}
          </div>
        </div>
      )}

    </div>
  );
}
