import { describe, expect, it, vi } from 'vitest';
import { loadTitleDetails, titleKindFromUrl, type TitleDetailsSources } from '../titleDetails';

const sources = (overrides: Partial<TitleDetailsSources> = {}): TitleDetailsSources => ({
  tmdb: vi.fn(async (path: string) =>
    path.startsWith('/tv/')
      ? { id: 1399, name: 'Game of Thrones', first_air_date: '2011-04-17', number_of_seasons: 8, episode_run_time: [57], poster_path: '/got.jpg', overview: 'Seven noble families.', genres: [{ name: 'Drama' }], vote_average: 8.4 }
      : { id: 27205, title: 'Inception', release_date: '2010-07-15', runtime: 148, poster_path: '/inception.jpg', overview: 'A thief who steals secrets.', genres: [{ name: 'Action' }, { name: 'Sci-Fi' }], vote_average: 8.4 }
  ),
  game: vi.fn(async () => ({ id: 119133, name: 'Elden Ring', cover: 'https://images.igdb.com/er.jpg', summary: 'Rise, Tarnished.', releaseDate: '2022-02-25', genres: ['RPG'], rating: 95, url: 'https://www.igdb.com/games/elden-ring' })),
  book: vi.fn(async () => ({ key: '/works/OL27482W', title: 'The Hobbit', first_publish_date: 'September 21, 1937', covers: [6979861], description: { value: 'A hobbit goes on an adventure.' }, subjects: ['Fantasy', 'Dragons', 'Dwarves', 'Elves'] })),
  ...overrides,
});

describe('titleKindFromUrl', () => {
  it('reads the kind and id from a search result address', () => {
    expect(titleKindFromUrl('/media/game/119133')).toEqual({ kind: 'game', id: '119133' });
    expect(titleKindFromUrl('/media/tmdb/27205')).toEqual({ kind: 'movie', id: '27205' });
    expect(titleKindFromUrl('/media/tmdb-tv/1399')).toEqual({ kind: 'tv', id: '1399' });
    expect(titleKindFromUrl('/media/openlibrary/%2Fworks%2FOL27482W')).toEqual({ kind: 'book', id: '/works/OL27482W' });
    expect(titleKindFromUrl('/somewhere/else')).toBeNull();
  });
});

describe('loadTitleDetails', () => {
  it('reads a movie from TMDB', async () => {
    const s = sources();
    const movie = await loadTitleDetails(s, 'movie', '27205');

    expect(s.tmdb).toHaveBeenCalledWith('/movie/27205');
    expect(movie).toMatchObject({
      title: 'Inception',
      year: '2010',
      cover: 'https://image.tmdb.org/t/p/w342/inception.jpg',
      genres: ['Action', 'Sci-Fi'],
      length: '2h 28m',
      durationSec: 8880,
      score: { label: 'TMDB user score', value10: 8.4 },
      link: { label: 'View on TMDB', url: 'https://www.themoviedb.org/movie/27205' },
      community: { type: 'movie', title: 'Inception', externalId: '27205' },
    });
  });

  it('reads a show from TMDB, with its seasons', async () => {
    const show = await loadTitleDetails(sources(), 'tv', '1399');
    expect(show).toMatchObject({ title: 'Game of Thrones', year: '2011', length: '8 seasons', durationSec: 3420, community: { type: 'tv' } });
  });

  it('reads a game from IGDB through WIGG', async () => {
    const game = await loadTitleDetails(sources(), 'game', '119133');
    expect(game).toMatchObject({
      title: 'Elden Ring',
      year: '2022',
      cover: 'https://images.igdb.com/er.jpg',
      overview: 'Rise, Tarnished.',
      community: { type: 'game', title: 'Elden Ring', externalId: '119133' },
    });
  });

  it('reads a book from Open Library', async () => {
    const book = await loadTitleDetails(sources(), 'book', '/works/OL27482W');
    expect(book).toMatchObject({
      title: 'The Hobbit',
      year: '1937',
      cover: 'https://covers.openlibrary.org/b/id/6979861-L.jpg',
      overview: 'A hobbit goes on an adventure.',
      genres: ['Fantasy', 'Dragons', 'Dwarves'],
      link: { label: 'View on Open Library', url: 'https://openlibrary.org/works/OL27482W' },
      community: { type: 'book', title: 'The Hobbit', externalId: '/works/OL27482W' },
    });
  });
});
