import { beforeEach, describe, expect, it } from 'vitest';
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { server } from '@/data/mocks/setup';
import { AuthProvider } from '@/hooks/useAuth';
import { HeaderProvider } from '@/contexts/HeaderContext';
import GlobalHeader from '@/components/layout/GlobalHeader';
import SearchPage from '../Search';

const FUNCTIONS = 'https://test.supabase.co/functions/v1';

type ProviderFixtures = {
  games?: Array<Record<string, unknown>>;
  tmdbResults?: Array<Record<string, unknown>>;
  docs?: Array<Record<string, unknown>>;
  manga?: Array<Record<string, unknown>>;
  podcasts?: Array<Record<string, unknown>>;
};

function mockProviders(fixtures: ProviderFixtures = {}) {
  const { games = [], tmdbResults = [], docs = [], manga = [], podcasts = [] } = fixtures;
  const counts = { games: 0, tmdb: 0, books: 0, smart: 0, manga: 0, mangadex: 0, podcasts: 0 };

  server.use(
    http.get(`${FUNCTIONS}/tmdb/genre/:kind/list`, () =>
      HttpResponse.json({ genres: [] }),
    ),
    http.get(`${FUNCTIONS}/tmdb/search/multi`, () => {
      counts.tmdb += 1;
      return HttpResponse.json({ page: 1, results: tmdbResults });
    }),
    http.post(`${FUNCTIONS}/search-games`, () => {
      counts.games += 1;
      return HttpResponse.json({ games });
    }),
    http.get('https://openlibrary.org/search.json', () => {
      counts.books += 1;
      return HttpResponse.json({ docs });
    }),
    http.post(`${FUNCTIONS}/smart-search`, () => {
      counts.smart += 1;
      return HttpResponse.json({
        decision: { mode: 'disambiguate', confidence: 0, why: ['No results found'] },
        primary: {
          title_id: 'empty:unknown:1',
          display_title: 'No match',
          type: 'movie',
          providers: {},
        },
        alternatives: [],
      });
    }),
    http.get(`${FUNCTIONS}/catalog/manga/search`, () => {
      counts.mangadex += 1;
      return HttpResponse.json({ results: manga });
    }),
    http.get(`${FUNCTIONS}/catalog/podcasts/search`, () => {
      counts.podcasts += 1;
      return HttpResponse.json({ results: podcasts });
    }),
    http.post('https://graphql.anilist.co', () => {
      counts.manga += 1;
      return HttpResponse.json({ data: { Page: { media: [] } } });
    }),
  );

  return counts;
}

function LocationProbe() {
  const location = useLocation();
  return <div data-testid="location-probe">{location.pathname + location.search}</div>;
}

function renderSearch(initialEntry = '/search?ff=wigg-2-0') {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });

  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <AuthProvider>
          <HeaderProvider>
            <Routes>
              <Route
                path="/search"
                element={
                  <>
                    <SearchPage />
                    <LocationProbe />
                  </>
                }
              />
              <Route path="/media/:source/:id" element={<LocationProbe />} />
            </Routes>
          </HeaderProvider>
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );

  return { user: userEvent.setup(), queryClient };
}

describe('2.0 search results (/search behind wigg-2-0 flag)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('renders a search-first 2.0 surface with exact query in heading and searchbox when flag is on', async () => {
    mockProviders();
    renderSearch('/search?q=Elden%20Ring&ff=wigg-2-0');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Results for "Elden Ring"' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('searchbox', { name: 'Search for a title' })).toHaveValue('Elden Ring');
    expect(
      screen.queryByRole('button', { name: /Add WIGG point/i }),
    ).not.toBeInTheDocument();
  });

  it('turns a category shortcut into a ready search for that category', async () => {
    const counts = mockProviders();
    renderSearch('/search?type=games&ff=wigg-2-0');

    expect(await screen.findByRole('heading', { level: 1, name: 'Search games' })).toBeInTheDocument();
    const input = screen.getByRole('searchbox', { name: 'Search for a title' });
    expect(input).toHaveAttribute('placeholder', 'Search games…');
    expect(input).toHaveFocus();
    expect(screen.getByText("Type a game's title to see when players say it gets good.")).toBeInTheDocument();
    expect(counts.games + counts.tmdb + counts.books).toBe(0);
  });

  it('keeps the category when you search from it', async () => {
    mockProviders();
    const user = userEvent.setup();
    renderSearch('/search?type=books&ff=wigg-2-0');

    const input = await screen.findByRole('searchbox', { name: 'Search for a title' });
    expect(input).toHaveAttribute('placeholder', 'Search books…');
    await user.type(input, 'Dune{enter}');

    await screen.findByRole('heading', { level: 1, name: 'Results for "Dune"' });
    const probeUrl = new URL(screen.getByTestId('location-probe').textContent!, 'http://localhost');
    expect(probeUrl.searchParams.get('type')).toBe('books');
  });

  it('does not grab focus away when results are already showing', async () => {
    mockProviders();
    renderSearch('/search?q=Elden%20Ring&ff=wigg-2-0');

    await screen.findByRole('heading', { level: 1, name: 'Results for "Elden Ring"' });
    expect(screen.getByRole('searchbox', { name: 'Search for a title' })).not.toHaveFocus();
  });

  it('puts original Elden Ring game in Best match ahead of Nightreign, unrelated movie, and book', async () => {
    mockProviders({
      games: [
        { id: 250001, name: 'Elden Ring Nightreign', cover: null, rating: 78, releaseDate: 2025 },
        { id: 1942, name: 'Elden Ring', cover: null, rating: 96, releaseDate: 2022 },
        { id: 250002, name: 'Elden Ring: Shadow of the Erdtree', cover: null, rating: 90, releaseDate: 2024 },
      ],
      tmdbResults: [
        { id: 88001, media_type: 'movie', title: 'Elden Ring', release_date: '2024-06-01', vote_average: 5.5 },
      ],
      docs: [
        { key: '/works/OL88002W', title: 'Elden Ring: Official Strategy Guide', first_publish_year: 2022 },
      ],
    });
    renderSearch('/search?q=Elden%20Ring&ff=wigg-2-0');

    const bestMatch = await screen.findByRole('region', { name: 'Best match' });
    const bestLink = within(bestMatch).getByRole('link');
    expect(bestLink).toHaveAttribute('href', '/media/game/1942');
    expect(within(bestMatch).getByText('Game')).toBeInTheDocument();
    expect(within(bestMatch).queryByText(/Nightreign/)).not.toBeInTheDocument();

    const nightreignLinks = await screen.findAllByRole('link', { name: /Nightreign/ });
    expect(nightreignLinks.length).toBeGreaterThan(0);
    expect(nightreignLinks[0]).toHaveAttribute('href', '/media/game/250001');
  });

  it('puts Grand Theft Auto V game ahead of the 1997 book for Grand Theft Auto V: Story Mode', async () => {
    mockProviders({
      games: [
        { id: 300001, name: 'Grand Theft Auto', cover: null, rating: 85, releaseDate: 1997 },
        { id: 1020, name: 'Grand Theft Auto V', cover: null, rating: 94, releaseDate: 2013 },
      ],
      tmdbResults: [
        { id: 88010, media_type: 'movie', title: 'Grand Theft Auto', release_date: '1977-08-01', vote_average: 5.9 },
      ],
      docs: [
        { key: '/works/OL1997W', title: 'Grand Theft Auto', first_publish_year: 1997 },
      ],
    });
    renderSearch('/search?q=Grand%20Theft%20Auto%20V%3A%20Story%20Mode&ff=wigg-2-0');

    const bestMatch = await screen.findByRole('region', { name: 'Best match' });
    await waitFor(() =>
      expect(within(bestMatch).getByRole('link')).toHaveAttribute('href', '/media/game/1020'),
    );
    expect(within(bestMatch).getByText('Game')).toBeInTheDocument();
  });

  it('puts Hollow Knight: Silksong ahead of Hollow Knight for pilot search', async () => {
    mockProviders({
      games: [
        { id: 1044, name: 'Hollow Knight', cover: null, rating: 90, releaseDate: 2017 },
        { id: 270001, name: 'Hollow Knight: Silksong', cover: null, rating: 92, releaseDate: 2025 },
      ],
      tmdbResults: [],
      docs: [],
    });
    renderSearch('/search?q=Hollow%20Knight%3A%20Silksong&ff=wigg-2-0');

    const bestMatch = await screen.findByRole('region', { name: 'Best match' });
    expect(within(bestMatch).getByRole('link')).toHaveAttribute('href', '/media/game/270001');
  });

  it('resolves a near-exact typo to the close title before unrelated partial matches', async () => {
    mockProviders({
      games: [
        { id: 1942, name: 'Elden Ring', cover: null, rating: 96, releaseDate: 2022 },
      ],
      tmdbResults: [],
      docs: [
        { key: '/works/OLRINGW', title: 'Ring of Rings and Other Tales', first_publish_year: 1980 },
      ],
    });
    renderSearch('/search?q=Eldan%20Ring&ff=wigg-2-0');

    const bestMatch = await screen.findByRole('region', { name: 'Best match' });
    expect(within(bestMatch).getByRole('link')).toHaveAttribute('href', '/media/game/1942');
  });

  it('recovers a typo from a shorter provider query without showing unrelated games', async () => {
    mockProviders();
    server.use(
      http.post(`${FUNCTIONS}/search-games`, async ({ request }) => {
        const { q } = await request.json() as { q: string };
        const games = q === 'Eldan Ring' ? [] : [
          { id: 99, name: 'Ring of Fire' },
          { id: 1942, name: 'Elden Ring' },
        ];
        return HttpResponse.json({ games });
      }),
    );
    renderSearch('/search?q=Eldan%20Ring');
    const best = await screen.findByRole('region', { name: 'Best match' });
    expect(within(best).getByRole('link')).toHaveAttribute('href', '/media/game/1942');
    expect(screen.queryByText('Ring of Fire')).not.toBeInTheDocument();
  });

  it('offers Games-first type filters and restricts results and provider calls when type=games', async () => {
    const counts = mockProviders({
      games: [{ id: 1942, name: 'Elden Ring', cover: null, rating: 96, releaseDate: 2022 }],
      tmdbResults: [
        { id: 88001, media_type: 'movie', title: 'Elden Ring Movie Cut', release_date: '2024-01-01' },
      ],
      docs: [
        { key: '/works/OL8801W', title: 'Elden Ring Lore Book', first_publish_year: 2022 },
      ],
    });
    renderSearch('/search?q=Elden%20Ring&type=games&ff=wigg-2-0');

    const filters = screen.getByRole('navigation', { name: 'Filter by type' });
    expect(within(filters).getAllByRole('link').map((el) => el.textContent)).toEqual([
      'All',
      'Games',
      'TV',
      'Movies',
      'Books',
      'Manga',
      'Podcasts',
    ]);

    const bestMatch = await screen.findByRole('region', { name: 'Best match' });
    expect(within(bestMatch).getByRole('link')).toHaveAttribute('href', '/media/game/1942');
    expect(screen.queryByText('Elden Ring Movie Cut')).not.toBeInTheDocument();
    expect(screen.queryByText('Elden Ring Lore Book')).not.toBeInTheDocument();
    expect(counts.games).toBeGreaterThan(0);
    expect(counts.tmdb).toBe(0);
    expect(counts.books).toBe(0);
    expect(counts.mangadex).toBe(0);
    expect(counts.podcasts).toBe(0);

    expect(within(filters).getByRole('link', { name: 'Games' })).toHaveAttribute('aria-current', 'page');
    const tvHref = within(filters).getByRole('link', { name: 'TV' }).getAttribute('href')!;
    const tvUrl = new URL(tvHref, 'http://localhost');
    expect(tvUrl.pathname).toBe('/search');
    expect(tvUrl.searchParams.get('type')).toBe('tv');
    expect(tvUrl.searchParams.get('q')).toBe('Elden Ring');
    expect(tvUrl.searchParams.get('ff')).toBe('wigg-2-0');
  });

  it('calls only TV providers for type=tv and filters mixed TV/movie payloads to TV', async () => {
    const counts = mockProviders({
      games: [{ id: 1942, name: 'Elden Ring', cover: null, rating: 96, releaseDate: 2022 }],
      tmdbResults: [
        { id: 55001, media_type: 'tv', name: 'Elden Ring Chronicles', first_air_date: '2025-01-01' },
        { id: 88001, media_type: 'movie', title: 'Elden Ring Movie Cut', release_date: '2024-01-01' },
      ],
      docs: [
        { key: '/works/OL8801W', title: 'Elden Ring Lore Book', first_publish_year: 2022 },
      ],
    });
    renderSearch('/search?q=Elden%20Ring&type=tv&ff=wigg-2-0');

    const bestMatch = await screen.findByRole('region', { name: 'Best match' });
    expect(within(bestMatch).getByRole('link')).toHaveAttribute('href', '/media/tmdb-tv/55001');
    expect(screen.queryByRole('link', { name: /Elden Ring Movie Cut/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Elden Ring Lore Book/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Elden Ring Chronicles.*Game/ })).not.toBeInTheDocument();
    expect(counts.tmdb).toBeGreaterThan(0);
    expect(counts.games).toBe(0);
    expect(counts.books).toBe(0);
  });

  it('updates type via filter links while preserving q and ff in the URL', async () => {
    mockProviders({
      games: [{ id: 1942, name: 'Elden Ring', cover: null, rating: 96, releaseDate: 2022 }],
    });
    const { user } = renderSearch('/search?q=Elden%20Ring&ff=wigg-2-0');

    await screen.findByRole('region', { name: 'Best match' });
    const filters = screen.getByRole('navigation', { name: 'Filter by type' });

    await user.click(within(filters).getByRole('link', { name: 'Games' }));

    const readProbe = () => new URL(screen.getByTestId('location-probe').textContent!, 'http://localhost');
    await waitFor(() => expect(readProbe().searchParams.get('type')).toBe('games'));
    expect(readProbe().searchParams.get('q')).toBe('Elden Ring');
    expect(readProbe().searchParams.get('ff')).toBe('wigg-2-0');

    await user.click(within(filters).getByRole('link', { name: 'All' }));
    await waitFor(() => expect(readProbe().searchParams.get('type')).toBeNull());
    expect(readProbe().searchParams.get('q')).toBe('Elden Ring');
    expect(readProbe().searchParams.get('ff')).toBe('wigg-2-0');
  });

  it('never renders an older query results after a new query is submitted before they resolve', async () => {
    const deferreds: Array<{ source: string; query: string; resolve: () => void }> = [];

    server.use(
      http.post(`${FUNCTIONS}/search-games`, async ({ request }) => {
        const body = (await request.json()) as { q?: string };
        const query = String(body.q ?? '');
        return new Promise<Response>((resolve) => {
          deferreds.push({
            source: 'games',
            query,
            resolve: () =>
              resolve(
                HttpResponse.json({
                  games: [{ id: query === 'Alpha Quest' ? 111 : 222, name: `${query} Game`, rating: 90, releaseDate: 2024 }],
                }),
              ),
          });
        });
      }),
      http.get(`${FUNCTIONS}/tmdb/search/multi`, ({ request }) => {
        const query = new URL(request.url).searchParams.get('query') ?? '';
        return new Promise<Response>((resolve) => {
          deferreds.push({
            source: 'tmdb',
            query,
            resolve: () => resolve(HttpResponse.json({ page: 1, results: [] })),
          });
        });
      }),
      http.get('https://openlibrary.org/search.json', ({ request }) => {
        const query = new URL(request.url).searchParams.get('q') ?? '';
        return new Promise<Response>((resolve) => {
          deferreds.push({
            source: 'books',
            query,
            resolve: () => resolve(HttpResponse.json({ docs: [] })),
          });
        });
      }),
    );

    const { user } = renderSearch('/search?q=Alpha%20Quest&ff=wigg-2-0');

    const searchInput = screen.getByRole('searchbox', { name: 'Search for a title' });
    await waitFor(() => expect(deferreds.filter((d) => d.query === 'Alpha Quest').length).toBe(3));

    await user.clear(searchInput);
    await user.type(searchInput, 'Beta Quest');
    await user.click(screen.getByRole('button', { name: 'Search' }));

    await screen.findByRole('heading', { level: 1, name: 'Results for "Beta Quest"' });
    expect(screen.queryByRole('link', { name: /Alpha/ })).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toBeInTheDocument();

    await act(async () => {
      for (const d of deferreds.filter((d) => d.query === 'Alpha Quest')) d.resolve();
    });

    expect(screen.queryByRole('link', { name: /Alpha/ })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Beta Quest');

    await act(async () => {
      for (const d of deferreds.filter((d) => d.query === 'Beta Quest')) d.resolve();
    });

    const betaLink = await screen.findByRole('link', { name: /Beta Quest Game/ });
    expect(betaLink).toHaveAttribute('href', '/media/game/222');
    expect(screen.queryByRole('link', { name: /Alpha/ })).not.toBeInTheDocument();
  });

  it('removes already-mounted previous results immediately when a new query is submitted', async () => {
    const counts = mockProviders({
      games: [{ id: 111, name: 'Alpha Quest Game', rating: 90, releaseDate: 2024 }],
    });
    const { user } = renderSearch('/search?q=Alpha%20Quest&ff=wigg-2-0');

    await screen.findByRole('link', { name: /Alpha Quest Game/ });

    // Override handlers so the next query stays in flight.
    let resolveBeta: (() => void) | undefined;
    server.use(
      http.post(`${FUNCTIONS}/search-games`, async ({ request }) => {
        const body = (await request.json()) as { q?: string };
        if (body.q !== 'Beta Quest') {
          return HttpResponse.json({ games: [] });
        }
        return new Promise<Response>((resolve) => {
          resolveBeta = () =>
            resolve(
              HttpResponse.json({
                games: [{ id: 222, name: 'Beta Quest Game', rating: 88, releaseDate: 2025 }],
              }),
            );
        });
      }),
    );

    const searchInput = screen.getByRole('searchbox', { name: 'Search for a title' });
    await user.clear(searchInput);
    await user.type(searchInput, 'Beta Quest');
    await user.click(screen.getByRole('button', { name: 'Search' }));

    await screen.findByRole('heading', { level: 1, name: 'Results for "Beta Quest"' });
    expect(screen.queryByRole('link', { name: /Alpha Quest Game/ })).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(counts.games).toBeGreaterThan(0);

    resolveBeta?.();
    expect(await screen.findByRole('link', { name: /Beta Quest Game/ })).toHaveAttribute('href', '/media/game/222');
  });

  it.each([
    '/search?ff=wigg-2-0',
    '/search?q=&ff=wigg-2-0',
    '/search?q=%20%20%20&ff=wigg-2-0',
  ])('treats empty or whitespace query as no query without calling providers (%s)', async (entry) => {
    const counts = mockProviders();
    renderSearch(entry);

    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
    expect(screen.getByRole('searchbox', { name: 'Search for a title' })).toBeEnabled();
    expect(
      screen.getByText(/type the title of a game, show, movie, book, manga or podcast to see when people say it gets good/i),
    ).toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();

    await waitFor(() => {
      expect(counts).toEqual({ games: 0, tmdb: 0, books: 0, smart: 0, manga: 0, mangadex: 0, podcasts: 0 });
    });
  });

  it('shows a distinct no-results state with recovery and never renders echoed nonsense as a suggestion', async () => {
    mockProviders();
    const { user } = renderSearch('/search?q=zzqxy%20nonsense%209917&ff=wigg-2-0');

    expect(
      await screen.findByRole('heading', { name: 'No results for "zzqxy nonsense 9917"' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /zzqxy/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /zzqxy/i })).not.toBeInTheDocument();

    const clearLink = screen.getByRole('link', { name: 'Clear search' });
    await user.click(clearLink);

    await waitFor(() => {
      const probeUrl = new URL(
        screen.getByTestId('location-probe').textContent!,
        'http://localhost',
      );
      expect(probeUrl.searchParams.get('q')).toBeNull();
      expect(probeUrl.searchParams.get('ff')).toBe('wigg-2-0');
    });
    expect(
      screen.getByText(/type the title of a game, show, movie, book, manga or podcast to see when people say it gets good/i),
    ).toBeInTheDocument();
  });

  it('shows an error recovery alert instead of a false no-results message and recovers via Try again', async () => {
    let shouldFail = true;
    server.use(
      http.get(`${FUNCTIONS}/tmdb/search/multi`, () =>
        shouldFail
          ? HttpResponse.json({ error: 'down' }, { status: 502 })
          : HttpResponse.json({ page: 1, results: [] }),
      ),
      http.post(`${FUNCTIONS}/search-games`, () =>
        shouldFail
          ? HttpResponse.json({ error: 'down' }, { status: 500 })
          : HttpResponse.json({
              games: [{ id: 1942, name: 'Elden Ring', cover: null, rating: 96, releaseDate: 2022 }],
            }),
      ),
      http.get('https://openlibrary.org/search.json', () =>
        shouldFail
          ? HttpResponse.json({ error: 'down' }, { status: 503 })
          : HttpResponse.json({ docs: [] }),
      ),
    );

    const { user } = renderSearch('/search?q=Elden%20Ring&ff=wigg-2-0');

    await screen.findByRole('alert');
    expect(screen.queryByRole('heading', { name: /No results for/ })).not.toBeInTheDocument();

    shouldFail = false;
    await user.click(screen.getByRole('button', { name: 'Try again' }));

    const bestMatch = await screen.findByRole('region', { name: 'Best match' });
    expect(within(bestMatch).getByRole('link')).toHaveAttribute('href', '/media/game/1942');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('shows available results and promotes the recovered game after retry', async () => {
    const user = userEvent.setup();
    let offline = true;
    mockProviders({
      tmdbResults: [
        { id: 88001, media_type: 'movie', title: 'Elden Ring', release_date: '2024-01-01', vote_average: 6 },
      ],
    });
    server.use(
      http.post(`${FUNCTIONS}/search-games`, () =>
        offline
          ? HttpResponse.json({ error: 'games down' }, { status: 500 })
          : HttpResponse.json({ games: [{ id: 1942, name: 'Elden Ring', rating: 96, releaseDate: 2022 }] }),
      ),
    );
    renderSearch('/search?q=Elden%20Ring&ff=wigg-2-0');

    await screen.findByRole('link', { name: /Elden Ring/ });
    expect(
      screen.getByRole('link', { name: /Elden Ring/ }).getAttribute('href'),
    ).toBe('/media/tmdb/88001');
    expect(screen.getByRole('status')).toHaveTextContent('Games unavailable');
    offline = false;
    await user.click(screen.getByRole('button', { name: 'Retry missing results' }));
    await waitFor(() => {
      const best = screen.getByRole('region', { name: 'Best match' });
      expect(within(best).getByRole('link')).toHaveAttribute('href', '/media/game/1942');
    });
    expect(screen.queryByText(/Games unavailable/)).not.toBeInTheDocument();
  });

  it('drops items missing destination ids and never calls smart-search for echoed suggestions', async () => {
    const counts = mockProviders({
      games: [
        { name: 'Elden Ring Nameless Bootleg', rating: 20 },
        { id: 1942, name: 'Elden Ring', rating: 96, releaseDate: 2022 },
      ],
      tmdbResults: [{ media_type: 'movie', title: 'Elden Ring' }],
      docs: [{ title: 'Elden Ring' }],
    });
    renderSearch('/search?q=Elden%20Ring&ff=wigg-2-0');

    const bestMatch = await screen.findByRole('region', { name: 'Best match' });
    expect(within(bestMatch).getByRole('link')).toHaveAttribute('href', '/media/game/1942');
    expect(screen.queryByText('Elden Ring Nameless Bootleg')).not.toBeInTheDocument();
    expect(screen.queryAllByRole('button', { name: /Elden Ring/ })).toHaveLength(0);
    expect(screen.queryAllByRole('button', { name: /Add WIGG point/i })).toHaveLength(0);
    expect(counts.smart).toBe(0);
  });

  it('supports keyboard Tab order through search, filters, and result links, opening with Enter', async () => {
    mockProviders({
      games: [
        { id: 1942, name: 'Elden Ring', cover: null, rating: 96, releaseDate: 2022 },
        { id: 250001, name: 'Elden Ring Nightreign', cover: null, rating: 78, releaseDate: 2025 },
      ],
    });
    const { user } = renderSearch('/search?q=Elden%20Ring&ff=wigg-2-0');

    const bestMatch = await screen.findByRole('region', { name: 'Best match' });
    const bestLink = within(bestMatch).getByRole('link');
    const nightreignLink = screen.getByRole('link', { name: /Nightreign/ });

    await user.tab();
    expect(screen.getByRole('searchbox', { name: 'Search for a title' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Search' })).toHaveFocus();

    const filters = screen.getByRole('navigation', { name: 'Filter by type' });
    for (const label of ['All', 'Games', 'TV', 'Movies', 'Books', 'Manga', 'Podcasts']) {
      await user.tab();
      expect(within(filters).getByRole('link', { name: label })).toHaveFocus();
    }

    await user.tab();
    expect(bestLink).toHaveFocus();
    await user.tab();
    expect(nightreignLink).toHaveFocus();

    bestLink.focus();
    await user.keyboard('{Enter}');
    expect(screen.getByTestId('location-probe')).toHaveTextContent('/media/game/1942');
  });

  it('finds manga from MangaDex and podcasts, linking to their 2.0 pages', async () => {
    const counts = mockProviders({
      manga: [{ id: 'a1c7c817-4e59-43b7-9365-09675a149a6f', title: 'One Piece', year: 1997, authors: [], genres: [] }],
      podcasts: [{ id: '1435522024', title: 'One Piece Podcast', genres: [], latestEpisodeAt: '2026-12-01T00:00:00Z' }],
    });
    renderSearch('/search?q=One%20Piece&ff=wigg-2-0');

    const bestMatch = await screen.findByRole('region', { name: 'Best match' });
    expect(within(bestMatch).getByRole('link')).toHaveAttribute(
      'href',
      '/media/mangadex/a1c7c817-4e59-43b7-9365-09675a149a6f',
    );
    expect(within(bestMatch).getByText('Manga')).toBeInTheDocument();
    expect(within(bestMatch).getByText('MangaDex')).toBeInTheDocument();
    const more = screen.getByRole('region', { name: 'More results' });
    expect(within(more).getByRole('link', { name: /One Piece Podcast/ })).toHaveAttribute('href', '/media/podcast/1435522024');
    expect(counts.mangadex).toBe(1);
    expect(counts.podcasts).toBe(1);
  });

  it('searches only MangaDex for type=manga', async () => {
    const counts = mockProviders({
      manga: [{ id: 'a1c7c817-4e59-43b7-9365-09675a149a6f', title: 'One Piece', authors: [], genres: [] }],
    });
    renderSearch('/search?q=One%20Piece&type=manga&ff=wigg-2-0');

    expect(await screen.findByRole('heading', { level: 1, name: 'Results for "One Piece"' })).toBeInTheDocument();
    await screen.findByRole('region', { name: 'Best match' });
    expect(counts.mangadex).toBe(1);
    expect(counts.games + counts.tmdb + counts.books + counts.podcasts).toBe(0);
  });

  it('labels cards with both provider and media type', async () => {
    mockProviders({
      games: [{ id: 1942, name: 'Elden Ring', rating: 96, releaseDate: 2022 }],
      tmdbResults: [
        { id: 55001, media_type: 'tv', name: 'Elden Ring Chronicles', first_air_date: '2025-01-01' },
      ],
      docs: [{ key: '/works/OL1W', title: 'Elden Ring Lore Book', first_publish_year: 2022 }],
    });
    renderSearch('/search?q=Elden%20Ring&ff=wigg-2-0');

    const bestMatch = await screen.findByRole('region', { name: 'Best match' });
    expect(within(bestMatch).getByText('Game')).toBeInTheDocument();
    expect(within(bestMatch).getByText('IGDB')).toBeInTheDocument();

    const moreResults = screen.getByRole('region', { name: 'More results' });
    expect(within(moreResults).getByText('TMDB')).toBeInTheDocument();
    expect(within(moreResults).getByText('Open Library')).toBeInTheDocument();
  });

  it('preserves ff=wigg-2-0 when submitting from the site header search on /search', async () => {
    mockProviders({
      games: [{ id: 1942, name: 'Elden Ring', rating: 96, releaseDate: 2022 }],
    });
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const user = userEvent.setup();

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/search?ff=wigg-2-0']}>
          <AuthProvider>
            <HeaderProvider>
              <GlobalHeader />
              <SearchPage />
              <LocationProbe />
            </HeaderProvider>
          </AuthProvider>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    const headerInput = screen.getAllByLabelText('Search the WIGG catalog')[0];
    await user.type(headerInput, 'Elden Ring{enter}');

    await screen.findByRole('heading', { level: 1, name: 'Results for "Elden Ring"' });
    const probeUrl = new URL(screen.getByTestId('location-probe').textContent!, 'http://localhost');
    expect(probeUrl.pathname).toBe('/search');
    expect(probeUrl.searchParams.get('q')).toBe('Elden Ring');
    expect(probeUrl.searchParams.get('ff')).toBe('wigg-2-0');
  });

  it('shows the 2.0 results on a later URL with no ff once 2.0 was turned on', async () => {
    mockProviders();
    renderSearch('/search?q=Elden%20Ring&ff=wigg-2-0');
    await screen.findByRole('heading', { level: 1, name: 'Results for "Elden Ring"' });
    cleanup();

    renderSearch('/search?q=Silksong');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Results for "Silksong"' }),
    ).toBeInTheDocument();
  });

  it('goes back to the old search after ff=-wigg-2-0', async () => {
    mockProviders();
    renderSearch('/search?q=Elden%20Ring&ff=wigg-2-0');
    await screen.findByRole('heading', { level: 1, name: 'Results for "Elden Ring"' });
    cleanup();

    renderSearch('/search?q=Elden%20Ring&ff=-wigg-2-0');

    await waitFor(() =>
      expect(
        screen.queryByRole('heading', { level: 1, name: 'Results for "Elden Ring"' }),
      ).not.toBeInTheDocument(),
    );
  });
});
