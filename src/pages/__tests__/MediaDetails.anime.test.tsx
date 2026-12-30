import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { server } from '@/data/mocks/setup';
import MediaDetails from '../MediaDetails';

vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ user: null }),
}));

vi.mock('@/contexts/HeaderContext', () => ({
  usePageHeader: vi.fn(),
}));

function AddWiggProbe() {
  return <pre data-testid="media">{JSON.stringify(useLocation().state.media)}</pre>;
}

async function wiggItFrom(entry: { pathname: string; state?: object }) {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[entry]}>
        <Routes>
          <Route path="/media/:source/:id" element={<MediaDetails />} />
          <Route path="/add-wigg" element={<AddWiggProbe />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  await userEvent.click(await screen.findByRole('button', { name: 'WIGG it' }));
  return waitFor(() => JSON.parse(screen.getByTestId('media').textContent!));
}

describe('MediaDetails for anime from TMDB', () => {
  beforeEach(() => {
    server.use(
      http.get('*/functions/v1/tmdb/movie/372058', () =>
        HttpResponse.json({ id: 372058, title: 'Your Name.', release_date: '2016-08-26', runtime: 106 }),
      ),
      http.get('*/functions/v1/tmdb/tv/209867', () =>
        HttpResponse.json({ id: 209867, name: "Frieren: Beyond Journey's End", first_air_date: '2023-09-29' }),
      ),
      http.get('*/functions/v1/tmdb/tv/209867/season/1', () => HttpResponse.json({ episodes: [] })),
      http.get('*/functions/v1/tmdb/genre/movie/list', () => HttpResponse.json({ genres: [] })),
      http.get('*/rest/v1/media', () => HttpResponse.json([])),
      http.get('*/rest/v1/wigg_points', () => HttpResponse.json([])),
    );
  });

  it('keeps the anime type for a show opened from the anime row', async () => {
    const media = await wiggItFrom({ pathname: '/media/tmdb-tv/209867', state: { mediaType: 'anime' } });

    expect(media).toMatchObject({ type: 'anime', title: "Frieren: Beyond Journey's End", year: 2023 });
  });

  it('marks an anime film as a film, so its id is not used to load a show', async () => {
    const media = await wiggItFrom({ pathname: '/media/tmdb/372058', state: { mediaType: 'anime' } });

    expect(media).toMatchObject({ type: 'anime', externalIds: { tmdb_id: 372058, tmdb_media_type: 'movie' } });
  });

  it('leaves titles opened from anywhere else as they were', async () => {
    const media = await wiggItFrom({ pathname: '/media/tmdb-tv/209867' });

    expect(media).toMatchObject({ type: 'tv' });
  });
});
