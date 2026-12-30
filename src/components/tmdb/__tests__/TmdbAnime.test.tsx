import { Suspense } from 'react';
import { describe, it, expect, vi, beforeAll, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { server } from '@/data/mocks/setup';
import TmdbAnime from '../TmdbAnime';

const navigate = vi.hoisted(() => vi.fn());

vi.mock('react-router-dom', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-router-dom')>()),
  useNavigate: () => navigate,
}));

vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ user: { id: 'test-user' } }),
}));

beforeAll(() => {
  class MockObserver {
    observe() {}
    disconnect() {}
    unobserve() {}
  }
  vi.stubGlobal('IntersectionObserver', MockObserver);
});

const inLanguage = (english: object, japanese: object) =>
  ({ request }: { request: Request }) =>
    HttpResponse.json({ results: [new URL(request.url).searchParams.get('language') === 'en-US' ? english : japanese] });

const show = { id: 209867, original_name: '葬送のフリーレン', first_air_date: '2023-09-29', genre_ids: [16], popularity: 90 };
const film = { id: 372058, original_title: '君の名は。', release_date: '2016-08-26', genre_ids: [16], popularity: 50 };

function renderRow() {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <Suspense fallback="Loading">
          <TmdbAnime />
        </Suspense>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('TmdbAnime', () => {
  beforeEach(() => {
    navigate.mockClear();
    server.use(
      http.get('*/functions/v1/tmdb/discover/tv', inLanguage(
        { ...show, name: "Frieren: Beyond Journey's End" },
        { ...show, name: '葬送のフリーレン' },
      )),
      http.get('*/functions/v1/tmdb/discover/movie', inLanguage(
        { ...film, title: 'Your Name.' },
        { ...film, title: '君の名は。' },
      )),
      http.get('*/functions/v1/tmdb/genre/*/list', () => HttpResponse.json({ genres: [{ id: 16, name: 'Animation' }] })),
    );
  });

  // upsert_media finds a title's existing ratings by type + title + year, so these three
  // values have to stay the way the AniList row saved them
  it.each([
    ["Frieren: Beyond Journey's End (葬送のフリーレン)", '2023', { source: 'tmdb-tv', id: '209867' }],
    ['Your Name. (君の名は。)', '2016', { source: 'tmdb', id: '372058' }],
  ])('rates %s as anime, under the same title and year as before', async (title, year, ids) => {
    renderRow();
    const heading = await screen.findByRole('heading', { name: title });
    const addButtons = screen.getAllByRole('button', { name: 'Add WIGG point' });
    const index = screen.getAllByRole('heading', { name: /\(/ }).indexOf(heading);

    await userEvent.click(addButtons[index]);

    expect(navigate).toHaveBeenCalledWith('/add-wigg', {
      state: { media: expect.objectContaining({ ...ids, title, year, type: 'anime' }) },
    });
  });

  it('opens the TMDB details page and tells it the title is anime', async () => {
    renderRow();

    await userEvent.click(await screen.findByText('Your Name. (君の名は。)'));

    expect(navigate).toHaveBeenCalledWith('/media/tmdb/372058', { state: { mediaType: 'anime' } });
  });

  it('still shows the row when only the genre lists fail', async () => {
    server.use(http.get('*/functions/v1/tmdb/genre/*/list', () => new HttpResponse(null, { status: 503 })));
    renderRow();

    expect(await screen.findByText('Your Name. (君の名は。)')).toBeInTheDocument();
  });
});
