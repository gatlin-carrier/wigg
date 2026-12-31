import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { server } from '@/data/mocks/setup';
import { HeaderProvider } from '@/contexts/HeaderContext';
import { supabase } from '@/integrations/supabase/client';
import FeedRoute from '../feed/FeedRoute';

/** No live updates in tests: a channel that never connects. */
function stubRealtime() {
  const channel = { on: vi.fn(), subscribe: vi.fn(), unsubscribe: vi.fn(async () => 'ok') };
  channel.on.mockReturnValue(channel);
  channel.subscribe.mockReturnValue(channel);
  vi.spyOn(supabase, 'channel').mockReturnValue(channel as unknown as ReturnType<typeof supabase.channel>);
}

const NOW = new Date();
const minutesAgo = (minutes: number) => new Date(NOW.getTime() - minutes * 60_000).toISOString();

const fireEmblem = { id: 'm-game', title: "Fire Emblem: Fortune's Weave", type: 'game', external_ids: { search_title: "Fire Emblem: Fortune's Weave" } };
const fantastic4 = { id: 'm-movie', title: 'The Fantastic 4: First Steps', type: 'movie', external_ids: { tmdb_id: '617126' } };
const potter = { id: 'm-tv', title: 'Harry Potter', type: 'tv', external_ids: { tmdb_id: 224377 } };

const reports = [
  { id: 'r1', aspect: 'both', outcome: 'still_playing', click_range: null, note: null, spoiler: '0', created_at: minutesAgo(5), media: fireEmblem, profiles: { id: 'u1', username: 'gat' } },
  { id: 'r2', aspect: 'both', outcome: 'clicked', click_range: 'min-20-30', note: 'The Silver Surfer shows up.', spoiler: '1', created_at: minutesAgo(30), media: fantastic4, profiles: { id: 'u2', username: 'sam' } },
];
const points = [
  { id: 'p0', pos_kind: 'sec', pos_value: 3600, unit_kind: null, unit_number: null, reason_short: 'Gets good at 1h 0m - Rating: 0', spoiler: '0', created_at: minutesAgo(600), media: { ...fireEmblem, title: 'Hollow Knight: Silksong' }, profiles: { id: 'u1', username: 'gat' } },
  { id: 'p1', pos_kind: 'percent', pos_value: 25, unit_kind: 'episode', unit_number: 2, reason_short: 'Hogwarts at last', spoiler: '0', created_at: minutesAgo(120), media: potter, profiles: { id: 'u1', username: 'gat' } },
];

function mockFeed(options: { fail?: boolean; empty?: boolean } = {}) {
  const typeFilters: string[] = [];
  server.use(
    http.get('*/rest/v1/click_reports', ({ request }) => {
      typeFilters.push(new URL(request.url).searchParams.get('media.type') ?? 'all');
      if (options.fail) return HttpResponse.json({ message: 'database unavailable' }, { status: 500 });
      return HttpResponse.json(options.empty ? [] : reports);
    }),
    http.get('*/rest/v1/wigg_points', () => HttpResponse.json(options.empty ? [] : points)),
  );
  return { typeFilters };
}

function renderFeed(path = '/feed?ff=wigg-2-0') {
  const [pathname, search] = path.split('?');
  return render(
    <HeaderProvider>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter initialEntries={[{ pathname, search: search ? `?${search}` : '' }]}>
          <Routes>
            <Route path="/feed" element={<FeedRoute />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </HeaderProvider>,
  );
}

describe('2.0 feed (/feed behind wigg-2-0)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    stubRealtime();
  });

  it('lists 2.0 answers and older ratings together, newest first, in words on each title’s own scale', async () => {
    mockFeed();
    renderFeed();

    expect(screen.getByRole('heading', { level: 1, name: "What's clicking" })).toBeInTheDocument();
    const list = await screen.findByRole('list', { name: 'Latest answers' });
    const items = within(list).getAllByRole('listitem');
    expect(items).toHaveLength(4);

    expect(items[0]).toHaveTextContent("Fire Emblem: Fortune's Weave");
    expect(items[0]).toHaveTextContent('Still playing');
    expect(items[0]).toHaveTextContent('@gat');

    expect(items[1]).toHaveTextContent('20–30 minutes in');
    expect(within(items[1]).getByRole('link', { name: 'The Fantastic 4: First Steps' })).toHaveAttribute(
      'href',
      '/media/tmdb/617126',
    );

    expect(items[2]).toHaveTextContent('By episode 2');
    expect(items[2]).toHaveTextContent('Hogwarts at last');

    // Older ratings' made-up notes ("Gets good at 1h 0m - Rating: 0") only repeat the answer.
    expect(items[3]).toHaveTextContent('1–3 hours in');
    expect(items[3]).not.toHaveTextContent('Gets good at');
  });

  it('hides a note marked as a spoiler until asked', async () => {
    mockFeed();
    const user = userEvent.setup();
    renderFeed();

    const list = await screen.findByRole('list', { name: 'Latest answers' });
    const movie = within(list).getAllByRole('listitem')[1];
    expect(movie).not.toHaveTextContent('The Silver Surfer shows up.');
    await user.click(within(movie).getByRole('button', { name: 'Show note (spoilers)' }));
    expect(movie).toHaveTextContent('The Silver Surfer shows up.');
  });

  it('filters by type', async () => {
    const { typeFilters } = mockFeed();
    const user = userEvent.setup();
    renderFeed();

    await screen.findByRole('list', { name: 'Latest answers' });
    await user.click(screen.getByRole('radio', { name: 'Movies' }));
    await screen.findByRole('list', { name: 'Latest answers' });
    expect(typeFilters).toContain('eq.movie');
  });

  it('says so honestly when there are no answers yet', async () => {
    mockFeed({ empty: true });
    renderFeed();

    expect(await screen.findByText('No answers yet')).toBeInTheDocument();
  });

  it('says the feed could not load instead of showing an empty one', async () => {
    mockFeed({ fail: true });
    renderFeed();

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/couldn.t load the latest answers/i);
    expect(within(alert).getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });

  it('keeps the current feed when 2.0 is off', async () => {
    mockFeed({ empty: true });
    renderFeed('/feed?ff=-wigg-2-0');

    expect(await screen.findByText('No wigg points found with current filters.')).toBeInTheDocument();
  });
});
