import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { server } from '@/data/mocks/setup';
import { HeaderProvider } from '@/contexts/HeaderContext';
import MediaDetails from '../MediaDetails';

const MEDIA_WITH_WIGGS = '9853b00c-1f90-4e3a-9c2c-99abfc732c79';
const DUPLICATE_MEDIA = 'cf6c6167-2374-4f90-90f8-cedaff7dbc6a';
const DIFFERENT_GAME_MEDIA = '00000000-0000-0000-0000-000000000099';

const mediaRows = [
  {
    id: MEDIA_WITH_WIGGS,
    type: 'game',
    title: 'Grand Theft Auto V: Story Mode',
    year: 2022,
    external_ids: { tmdb_id: '239060' },
  },
  {
    id: DUPLICATE_MEDIA,
    type: 'game',
    title: 'Grand Theft Auto V: Story Mode',
    year: null,
    external_ids: { tmdb_id: '239060' },
  },
  {
    id: DIFFERENT_GAME_MEDIA,
    type: 'game',
    title: 'Grand Theft Auto V: Story Mode',
    year: 2022,
    external_ids: { tmdb_id: '999999' },
  },
];

function point(id: string, mediaId: string, posValue: number) {
  return {
    id,
    media_id: mediaId,
    pos_kind: 'sec',
    pos_value: posValue,
    tags: [],
    reason_short: null,
    spoiler: '0',
    created_at: '2025-10-01T18:17:24.856557+00:00',
  };
}

const allPoints = [
  point('point-1', MEDIA_WITH_WIGGS, 3600),
  point('point-2', MEDIA_WITH_WIGGS, 1800),
  point('point-3', MEDIA_WITH_WIGGS, 3600),
  point('point-4', MEDIA_WITH_WIGGS, 2160),
  ...Array.from({ length: 7 }, (_, index) => point(`decoy-${index}`, DIFFERENT_GAME_MEDIA, 1200)),
];

function renderDetail() {
  return render(
    <HeaderProvider>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter initialEntries={['/media/game/239060']}>
          <Routes>
            <Route path="/media/:source/:id" element={<MediaDetails />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </HeaderProvider>,
  );
}

describe('MediaDetails community activity', () => {
  beforeEach(() => {
    server.use(
      http.get('*/functions/v1/tmdb/genre/movie/list', () => HttpResponse.json({ genres: [] })),
      http.post('*/functions/v1/fetch-game-details', () => HttpResponse.json({
        game: {
          id: 239060,
          name: 'Grand Theft Auto V: Story Mode',
          releaseDate: '2022-01-01',
          summary: 'An open-world crime game.',
          genres: ['Action'],
          rating: 95,
        },
      })),
      http.get('*/rest/v1/media', ({ request }) => {
        const url = new URL(request.url);
        const type = url.searchParams.get('type');
        const title = url.searchParams.get('title');
        const matches = mediaRows.filter(row =>
          (type === null || type === `eq.${row.type}`)
          && (title === null || title === `eq.${row.title}`),
        );
        return HttpResponse.json(matches);
      }),
      http.get('*/rest/v1/wigg_points', ({ request }) => {
        const url = new URL(request.url);
        const mediaFilter = url.searchParams.get('media_id');
        if (mediaFilter?.startsWith('in.(') && mediaFilter.endsWith(')')) {
          const ids = new Set(mediaFilter.slice(4, -1).split(','));
          return HttpResponse.json(allPoints.filter(row => ids.has(row.media_id)));
        }
        return HttpResponse.json(allPoints);
      }),
    );
  });

  it('shows contributions from matching media records without counting another external game ID', async () => {
    renderDetail();

    expect(await screen.findByText('Based on 4 logged moments.')).toBeInTheDocument();
    expect(screen.queryByText('No community WIGGs yet.')).not.toBeInTheDocument();
    expect(screen.queryByText(/Nobody has logged when this gets good yet/)).not.toBeInTheDocument();

    const activityList = screen.getByRole('list', { name: 'Community contribution positions' });
    const positions = Array.from(activityList.querySelectorAll('li')).map(item => item.textContent);
    expect(positions).toEqual(['30m', '36m', '1h', '1h']);
  });

  it('finds newer media rows that store a search title instead of an external ID', async () => {
    const searchTitleMediaId = '20000000-0000-0000-0000-000000000001';
    server.use(
      http.get('*/rest/v1/media', () => HttpResponse.json([{
        id: searchTitleMediaId,
        external_ids: { search_title: 'Grand Theft Auto V: Story Mode' },
      }])),
      http.get('*/rest/v1/wigg_points', () => HttpResponse.json([
        point('search-title-point', searchTitleMediaId, 50),
      ].map(row => ({ ...row, pos_kind: 'percent' })))),
    );
    renderDetail();

    expect(await screen.findByText('Based on 1 logged moment.')).toBeInTheDocument();
    expect(screen.getByLabelText('Community contribution positions').textContent).toBe('50%');
  });

  it('does not claim nobody has logged when the community query fails', async () => {
    server.use(
      http.get('*/rest/v1/wigg_points', () => HttpResponse.json({ message: 'database unavailable' }, { status: 500 })),
    );
    renderDetail();

    expect(await screen.findByText('Community activity could not be loaded. Please try again.')).toBeInTheDocument();
    expect(screen.queryByText('No community WIGGs yet.')).not.toBeInTheDocument();
    expect(screen.queryByText(/Nobody has logged when this gets good yet/)).not.toBeInTheDocument();
  });

  it('does not claim nobody has logged while community data is still loading', async () => {
    server.use(
      http.get('*/rest/v1/wigg_points', async () => {
        await new Promise(resolve => setTimeout(resolve, 75));
        return HttpResponse.json(allPoints.slice(0, 4));
      }),
    );
    renderDetail();

    expect(await screen.findByText('Community activity is loading…')).toBeInTheDocument();
    expect(screen.queryByText('No community WIGGs yet.')).not.toBeInTheDocument();
    expect(screen.queryByText(/Nobody has logged when this gets good yet/)).not.toBeInTheDocument();
    expect(await screen.findByText('Based on 4 logged moments.')).toBeInTheDocument();
  });
});
