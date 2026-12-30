import { beforeEach, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { server } from '@/data/mocks/setup';
import MediaDetails from '../MediaDetails';

vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: null }) }));
vi.mock('@/contexts/HeaderContext', () => ({ usePageHeader: vi.fn() }));

function renderTitle(path: string) {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/media/:source/:id" element={<MediaDetails />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  server.use(
    http.get('*/functions/v1/tmdb/tv/1399', () =>
      HttpResponse.json({
        id: 1399,
        name: 'Game of Thrones',
        first_air_date: '2011-04-17',
        tagline: 'Winter is coming.',
        episode_run_time: [80],
        overview: 'Seven noble families fight for control of Westeros.',
      }),
    ),
    http.get('*/functions/v1/tmdb/tv/1399/season/1', () => HttpResponse.json({ episodes: [] })),
    http.get('*/functions/v1/tmdb/genre/movie/list', () => HttpResponse.json({ genres: [] })),
    http.get('*/rest/v1/media', () => HttpResponse.json([])),
    http.get('*/rest/v1/wigg_points', () => HttpResponse.json([])),
  );
});

it('prints the tagline once, as a tagline', async () => {
  renderTitle('/media/tmdb-tv/1399');
  await screen.findByRole('heading', { name: 'Game of Thrones' });
  // One paragraph for the phone layout and one for the desktop layout, each
  // hidden at the other size; no stray text node in the title block.
  const taglines = screen.getAllByText('Winter is coming.');
  expect(taglines).toHaveLength(2);
  for (const node of taglines) expect(node.tagName).toBe('P');
});

it('shows episode length in hours and minutes', async () => {
  renderTitle('/media/tmdb-tv/1399');
  expect(await screen.findByText('1h 20m per episode')).toBeTruthy();
});

it('says nobody has logged pacing yet instead of an invented curve', async () => {
  renderTitle('/media/tmdb-tv/1399');
  expect(await screen.findByTestId('no-community-pacing')).toBeTruthy();
  expect(screen.getByText('No community WIGGs yet.')).toBeTruthy();
  expect(screen.queryByText(/segments analyzed/)).toBeNull();
  expect(screen.queryByText(/Gets good/)).toBeNull();
});
