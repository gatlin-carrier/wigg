import type { CommunityContributionIdentity } from '../community/contributions';
import { getCoverUrl } from '../openlibrary/books';
import { normalizeRatingTo10 } from '../ratings/ratings';
import { getImageUrl } from '../tmdb/images';
import { formatRuntime } from '../wigg/format';
import type { ClickScaleId } from '../wigg/clickSummary';

/** The kinds of title with a 2.0 page. Each is rated on its own scale. */
/** The kinds the phone app's title pages read so far (manga and podcasts are web-only for now). */
export type TitleKind = Extract<ClickScaleId, 'game' | 'movie' | 'tv' | 'book'>;

/** One title's details, the same shape whatever the source. */
export interface TitleDetails {
  kind: TitleKind;
  title: string;
  year?: string;
  cover?: string;
  overview?: string;
  genres: string[];
  /** Runtime for a movie, seasons for a show. */
  length?: string;
  /** Seconds, saved with a rating as wigg.app does (per episode for a show). */
  durationSec?: number;
  score?: { label: string; value10: number };
  link?: { label: string; url: string };
  /** How the community's ratings for this title are found. */
  community: CommunityContributionIdentity;
}

/** Where each kind of title is read from; each app passes its own callers. */
export interface TitleDetailsSources {
  /** A TMDB path such as /movie/27205, through WIGG's tmdb function. */
  tmdb: (path: string) => Promise<unknown>;
  /** WIGG's fetch-game-details function for an IGDB id. */
  game: (id: string) => Promise<unknown>;
  /** An Open Library work, as /works/OL…W.json returns it. */
  book: (workKey: string) => Promise<unknown>;
}

/** Turns a search result's address (/media/game/119133) into the kind and id. */
export function titleKindFromUrl(url: string): { kind: TitleKind; id: string } | null {
  const match = url.match(/^\/media\/(game|tmdb|tmdb-movie|tmdb-tv|openlibrary)\/(.+)$/);
  if (!match) return null;
  const [, source, rawId] = match;
  const id = decodeURIComponent(rawId);
  if (source === 'game') return { kind: 'game', id };
  if (source === 'tmdb-tv') return { kind: 'tv', id };
  if (source === 'openlibrary') return { kind: 'book', id };
  return { kind: 'movie', id };
}

type Loose = Record<string, unknown>;
const record = (value: unknown): Loose => (value && typeof value === 'object' ? (value as Loose) : {});
const text = (value: unknown) => (typeof value === 'string' && value ? value : undefined);
const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;

function genreNames(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((g) => (typeof g === 'string' ? g : text(record(g).name)))
    .filter((name): name is string => Boolean(name))
    .slice(0, 3);
}

async function loadTmdb(sources: TitleDetailsSources, kind: 'movie' | 'tv', id: string): Promise<TitleDetails> {
  const p = record(await sources.tmdb(`/${kind}/${id}`));
  const title = text(kind === 'tv' ? p.name : p.title) ?? 'Untitled';
  const runtime = kind === 'movie' ? p.runtime : undefined;
  const episodeMinutes = Array.isArray(p.episode_run_time) ? p.episode_run_time[0] : undefined;
  const minutes = kind === 'movie' ? runtime : episodeMinutes;
  const seasons = p.number_of_seasons;
  const score = normalizeRatingTo10(p.vote_average, { source: 'tmdb' });
  return {
    kind,
    title,
    year: text(kind === 'tv' ? p.first_air_date : p.release_date)?.slice(0, 4),
    cover: getImageUrl(text(p.poster_path), 'w342'),
    overview: text(p.overview),
    genres: genreNames(p.genres),
    length:
      kind === 'tv'
        ? typeof seasons === 'number' && seasons > 0
          ? plural(seasons, 'season')
          : undefined
        : typeof runtime === 'number' && runtime > 0
          ? formatRuntime(runtime)
          : undefined,
    durationSec: typeof minutes === 'number' && minutes > 0 ? Math.round(minutes * 60) : undefined,
    score: score !== undefined && score > 0 ? { label: 'TMDB user score', value10: score } : undefined,
    link: { label: 'View on TMDB', url: `https://www.themoviedb.org/${kind}/${id}` },
    community: { type: kind, title, externalId: id },
  };
}

async function loadGame(sources: TitleDetailsSources, id: string): Promise<TitleDetails> {
  const payload = record(await sources.game(id));
  const g = 'game' in payload ? record(payload.game) : payload;
  const title = text(g.name) ?? id;
  const critic = normalizeRatingTo10(g.rating, { source: 'game' });
  return {
    kind: 'game',
    title,
    year: text(g.releaseDate)?.slice(0, 4),
    cover: text(g.cover),
    overview: text(g.summary),
    genres: genreNames(g.genres),
    score: critic !== undefined && critic > 0 ? { label: 'IGDB rating', value10: critic } : undefined,
    link: text(g.url) ? { label: 'View on IGDB', url: text(g.url)! } : undefined,
    // Same identity as wigg.app's game page, so both read the same ratings.
    community: { type: 'game', title, externalId: id },
  };
}

async function loadBook(sources: TitleDetailsSources, id: string): Promise<TitleDetails> {
  const key = id.startsWith('/works/') ? id : `/works/${id}`;
  const w = record(await sources.book(key));
  const title = text(w.title) ?? 'Untitled';
  const covers = Array.isArray(w.covers) ? w.covers : [];
  const description = text(w.description) ?? text(record(w.description).value);
  const published = w.first_publish_date ?? w.first_publish_year;
  return {
    kind: 'book',
    title,
    year: published !== undefined ? String(published).match(/\d{4}/)?.[0] : undefined,
    cover: getCoverUrl(typeof covers[0] === 'number' ? covers[0] : undefined, 'L'),
    overview: description,
    genres: genreNames(w.subjects ?? w.subject),
    link: { label: 'View on Open Library', url: `https://openlibrary.org${key}` },
    community: { type: 'book', title, externalId: id },
  };
}

/** Reads one title's details from its own source. */
export function loadTitleDetails(sources: TitleDetailsSources, kind: TitleKind, id: string): Promise<TitleDetails> {
  if (kind === 'game') return loadGame(sources, id);
  if (kind === 'book') return loadBook(sources, id);
  return loadTmdb(sources, kind, id);
}
