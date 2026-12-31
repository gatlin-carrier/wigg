import { describe, expect, it, vi } from 'vitest';
import { searchTitles, type TitleSearchSources } from '../searchTitles';

const sources = (overrides: Partial<TitleSearchSources> = {}): TitleSearchSources => ({
  games: vi.fn(async () => [{ id: 119133, name: 'Elden Ring', releaseDate: 2022, rating: 95 }]),
  tmdb: vi.fn(async () => ({
    results: [
      { id: 1399, media_type: 'tv', name: 'Game of Thrones', first_air_date: '2011-04-17', vote_average: 8.4 },
      { id: 27205, media_type: 'movie', title: 'Inception', release_date: '2010-07-15', vote_average: 8.4 },
    ],
  })),
  books: vi.fn(async () => [{ id: '/works/OL1W', title: 'The Hobbit', year: 1937 }]),
  ...overrides,
});

describe('searchTitles', () => {
  it('asks every source for All and ranks the closest title first', async () => {
    const s = sources();
    const result = await searchTitles(s, 'elden ring', 'all');

    expect(s.games).toHaveBeenCalledWith('elden ring');
    expect(s.tmdb).toHaveBeenCalledWith('elden ring');
    expect(s.books).toHaveBeenCalledWith('elden ring');
    expect(result.items[0]).toMatchObject({ title: 'Elden Ring', type: 'game' });
    expect(result.failedCount).toBe(0);
  });
});

describe('searchTitles filters and failures', () => {
  it('asks only TMDB for TV, and keeps only shows', async () => {
    const s = sources();
    const result = await searchTitles(s, 'game of thrones', 'tv');

    expect(s.games).not.toHaveBeenCalled();
    expect(s.books).not.toHaveBeenCalled();
    expect(result.items.map((i) => i.type)).toEqual(['tv']);
  });

  it('keeps the other sources when one fails, and counts the failure', async () => {
    const s = sources({ books: vi.fn(async () => Promise.reject(new Error('OpenLibrary 503'))) });
    const result = await searchTitles(s, 'elden ring', 'all');

    expect(result.failedCount).toBe(1);
    expect(result.items[0]?.title).toBe('Elden Ring');
  });

  it('asks nothing for an empty search', async () => {
    const s = sources();
    expect(await searchTitles(s, '   ', 'all')).toEqual({ items: [], failedCount: 0 });
    expect(s.games).not.toHaveBeenCalled();
  });
});
