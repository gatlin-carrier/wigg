import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import AddWigg from '../AddWigg';

const MEDIA_ID = '11111111-1111-4111-8111-111111111111';

const { auth, database } = vi.hoisted(() => ({
  auth: { user: { id: 'user-1' } }, // one object: hooks re-run whenever the user changes
  database: { ratingUi: 'buttons', graphType: 'pulse', points: [] as Record<string, unknown>[] },
}));

vi.mock('@/integrations/supabase/client', () => {
  const answer = (table: string) => ({
    data: table === 'profiles' ? { rating_ui: database.ratingUi, graph_type: database.graphType } : null,
    error: null,
  });
  const query = (table: string) => {
    const chain = Object.assign(Promise.resolve({ data: table === 'wigg_points' ? database.points : [], error: null }), {
      select: () => chain,
      eq: () => chain,
      in: () => chain,
      order: () => chain,
      limit: () => chain,
      upsert: (point: Record<string, unknown>) => {
        database.points = [...database.points, { id: `point-${database.points.length}`, reason_short: null, ...point }];
        return Promise.resolve({ error: null });
      },
      maybeSingle: () => Promise.resolve(answer(table)),
    });
    return chain;
  };
  return {
    supabase: {
      from: query,
      rpc: () => Promise.resolve({ data: MEDIA_ID, error: null }),
      auth: { getSession: () => Promise.resolve({ data: { session: null } }) },
    },
  };
});

vi.mock('@/hooks/useAuth', () => ({ useAuth: () => auth }));
vi.mock('@/contexts/HeaderContext', () => ({ usePageHeader: () => undefined }));

const openWith = (media: Record<string, unknown>) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[{ pathname: '/add-wigg/retro', state: { media } }]}>
        <AddWigg />
      </MemoryRouter>
    </QueryClientProvider>,
  );

const podcast = { source: 'local', id: 'pod-1', title: 'A podcast', type: 'podcast' };

describe('AddWigg ratings', () => {
  beforeEach(() => {
    database.ratingUi = 'buttons';
    database.graphType = 'pulse';
    database.points = [];
  });

  afterEach(cleanup);

  it('counts a rating picked with a button', async () => {
    openWith(podcast);

    fireEvent.click(await screen.findByRole('radio', { name: 'Rate 2' }));

    expect(await screen.findByText('2.0')).toBeInTheDocument();
  });

  it('draws the curve after a rating', async () => {
    database.graphType = 'curve';
    openWith(podcast);

    fireEvent.click(await screen.findByRole('radio', { name: 'Rate 2' }));

    await screen.findByText(/^Episode 2/);
    expect(screen.queryByText('Invalid rating data')).not.toBeInTheDocument();
  });

  it('counts a swiped rating', async () => {
    database.ratingUi = 'swipe';
    openWith(podcast);
    await screen.findByText('Swipe or use keyboard shortcuts');

    fireEvent.keyDown(window, { code: 'ArrowDown' });

    expect(await screen.findByText('3.0')).toBeInTheDocument();
  });

  it('shows how long a film is', async () => {
    openWith({ source: 'local', id: 'film-1', title: 'A film', type: 'movie', duration: 139 * 60 });

    expect(await screen.findByText(/Runtime:/)).toHaveTextContent('Runtime: 2h 19m (139 min)');
  });
});
