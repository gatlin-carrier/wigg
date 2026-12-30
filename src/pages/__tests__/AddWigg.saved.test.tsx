import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { server } from '@/data/mocks/setup';
import AddWigg from '../AddWigg';

const MEDIA_ID = '11111111-1111-4111-8111-111111111111';
const REST = 'https://test.supabase.co/rest/v1';

const { auth } = vi.hoisted(() => ({ auth: { user: { id: 'user-1' } } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => auth }));
vi.mock('@/contexts/HeaderContext', () => ({ usePageHeader: () => undefined }));

type Row = Record<string, unknown>;
let rows: Row[] = [];
let ratingUi = 'grid';

const episode = (number: number, value: number, season = 1): Row => ({
  id: `s${season}e${number}`, media_id: MEDIA_ID, user_id: 'user-1', pos_kind: 'percent', pos_value: season * 10 + number,
  tags: [`rating_${value}`], reason_short: null, unit_kind: 'episode', unit_season: season, unit_number: number,
});

const podcast = { source: 'local', id: 'pod-1', title: 'A podcast', type: 'podcast' };
const film = { source: 'local', id: 'film-1', title: 'A film', type: 'movie', duration: 139 * 60 };

const open = (media: Row) => {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[{ pathname: '/add-wigg/retro', state: { media } }]}>
        <AddWigg />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return userEvent.setup();
};

const savedList = async () =>
  within(await screen.findByRole('list', { name: 'Your ratings' })).getAllByRole('listitem').map((item) => item.textContent);

describe('ratings you saved before', () => {
  beforeEach(() => {
    rows = [];
    ratingUi = 'grid';
    server.use(
      http.get(`${REST}/:table`, ({ params, request }) => {
        if (params.table === 'profiles') return HttpResponse.json({ rating_ui: ratingUi, graph_type: 'bars' });
        if (params.table !== 'wigg_points') return HttpResponse.json([]);
        const asked = new URL(request.url).searchParams;
        return HttpResponse.json(
          rows.filter((row) => asked.get('media_id') === `eq.${row.media_id}` && asked.get('user_id') === `eq.${row.user_id}`),
        );
      }),
      http.post(`${REST}/rpc/upsert_media`, () => HttpResponse.json(MEDIA_ID)),
      http.post(`${REST}/wigg_points`, async ({ request }) => {
        const point = (await request.json()) as Row;
        rows = [...rows.filter((row) => row.unit_number !== point.unit_number), { ...point, id: `new-${rows.length}` }];
        return new HttpResponse(null, { status: 201 });
      }),
    );
  });

  it('lists the episodes you rated when you come back to a show', async () => {
    rows = [episode(1, 1), episode(2, 2), episode(3, 3, 2)];
    open(podcast);

    expect(await savedList()).toEqual(['Episode 1: good', 'Episode 2: better', 'Season 2, episode 3: peak']);
  });

  it('marks the rating you gave the episode on screen', async () => {
    rows = [episode(1, 3)];
    open(podcast);

    expect(await screen.findByRole('radio', { name: /peak/, checked: true })).toBeInTheDocument();
  });

  it('adds a new rating to the list', async () => {
    const user = open(podcast);

    await user.click(await screen.findByRole('radio', { name: /better/ }));

    expect(await savedList()).toEqual(['Episode 1: better']);
  });

  it('lists when you said a film gets good', async () => {
    rows = [{
      id: 'film-point', media_id: MEDIA_ID, user_id: 'user-1', pos_kind: 'sec', pos_value: 4200, tags: [],
      reason_short: 'Gets good at 1h 10m - Rating: 2', unit_kind: null, unit_season: null, unit_number: null,
    }];
    open(film);

    expect(await savedList()).toEqual(['Gets good at 1h 10m: better']);
  });

  it('leaves the list out when there is nothing to show', async () => {
    open(podcast);

    await screen.findByRole('radio', { name: /peak/ });
    expect(screen.queryByText('Your ratings')).not.toBeInTheDocument();
  });

  it('says so when your ratings could not be loaded', async () => {
    server.use(http.get(`${REST}/wigg_points`, () => HttpResponse.json({ message: 'no' }, { status: 500 })));
    open(podcast);

    expect(await screen.findByText("Couldn't load your saved ratings.")).toBeInTheDocument();
  });
});
