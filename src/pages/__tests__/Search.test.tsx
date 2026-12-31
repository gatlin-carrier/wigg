import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { server } from '@/data/mocks/setup';
import Search from '../Search';

const FUNCTIONS = 'https://test.supabase.co/functions/v1';

vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: null }) }));
vi.mock('@/contexts/HeaderContext', () => ({ usePageHeader: () => undefined }));

const searchFor = (query: string) => {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[`/search?q=${query}&ff=-wigg-2-0`]}>
        <Routes>
          <Route path="/search" element={<Search />} />
          <Route path="/media/tmdb/603" element={<p>Film page</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return userEvent.setup();
};

describe('Search page', () => {
  beforeEach(() => {
    server.use(
      http.get(`${FUNCTIONS}/tmdb/genre/:kind/list`, () => HttpResponse.json({ genres: [] })),
      http.get(`${FUNCTIONS}/tmdb/search/multi`, () =>
        HttpResponse.json({
          page: 1,
          results: [{ id: 603, media_type: 'movie', title: 'The Matrix', release_date: '1999-03-31', vote_average: 8.2 }],
        }),
      ),
      http.get('https://openlibrary.org/search.json', () =>
        HttpResponse.json({ docs: [{ key: '/works/OL1W', title: 'A book on matrices', first_publish_year: 2001 }] }),
      ),
      http.post(`${FUNCTIONS}/:name`, () => HttpResponse.json({ results: [] })),
      http.post('https://graphql.anilist.co', () => HttpResponse.json({ data: { Page: { media: [] } } })),
    );
  });

  it('shows films and books that match, and opens the one you pick', async () => {
    const user = searchFor('matrix');

    expect(await screen.findByText('A book on matrices')).toBeInTheDocument();
    await user.click(await screen.findByText('The Matrix'));

    expect(await screen.findByText('Film page')).toBeInTheDocument();
  });

  it('still shows books when the film search is down', async () => {
    server.use(
      http.get(`${FUNCTIONS}/tmdb/search/multi`, () => HttpResponse.json({ error: 'down' }, { status: 502 })),
    );
    searchFor('matrix');

    expect(await screen.findByText('A book on matrices')).toBeInTheDocument();
    expect(screen.queryByText('The Matrix')).not.toBeInTheDocument();
  });
});
