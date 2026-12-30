import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { delay, http, HttpResponse } from 'msw';
import { server } from '@/data/mocks/setup';
import { Toaster } from '@/components/ui/toaster';
import AddWigg from '../AddWigg';

const MEDIA_ID = '11111111-1111-4111-8111-111111111111';
const REST = 'https://test.supabase.co/rest/v1';
const TMDB = 'https://test.supabase.co/functions/v1/tmdb';

const { auth } = vi.hoisted(() => ({ auth: { user: { id: 'user-1' } } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => auth }));
vi.mock('@/contexts/HeaderContext', () => ({ usePageHeader: () => undefined }));

const savedPoints = vi.fn();

const open = (media: Record<string, unknown>) => {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[{ pathname: '/add-wigg/retro', state: { media } }]}>
        <AddWigg />
        <Toaster />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return userEvent.setup();
};

const openFilm = () => open({ source: 'local', id: 'film-1', title: 'A film', type: 'movie', duration: 139 * 60 });

const rateAtHourAndTen = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.type(await screen.findByLabelText('Hours'), '1');
  await user.type(screen.getByLabelText('Minutes'), '10');
  await user.click(screen.getAllByRole('radio')[0]);
  await user.click(screen.getByRole('button', { name: 'Submit' }));
};

describe('saving a rating from AddWigg', () => {
  beforeEach(() => {
    savedPoints.mockClear();
    server.use(
      http.get(`${REST}/:table`, () => HttpResponse.json([])),
      http.post(`${REST}/rpc/upsert_media`, () => HttpResponse.json(MEDIA_ID)),
      http.post(`${REST}/wigg_points`, async ({ request }) => {
        savedPoints(await request.json());
        return new HttpResponse(null, { status: 201 });
      }),
    );
  });

  it('saves when a film gets good, in seconds, for the signed-in user', async () => {
    const user = openFilm();

    await rateAtHourAndTen(user);

    expect(await screen.findByText('Moment saved')).toBeInTheDocument();
    expect(savedPoints).toHaveBeenCalledTimes(1);
    expect(savedPoints).toHaveBeenCalledWith(
      expect.objectContaining({ media_id: MEDIA_ID, user_id: 'user-1', pos_kind: 'sec', pos_value: 4200 }),
    );
  });

  it('says so when the rating could not be saved', async () => {
    server.use(
      http.post(`${REST}/wigg_points`, () => HttpResponse.json({ message: 'no' }, { status: 500 })),
    );
    const user = openFilm();

    await rateAtHourAndTen(user);

    expect(await screen.findByText('Save failed')).toBeInTheDocument();
  });

  it('adds the title to the catalog once, however slow that is', async () => {
    const addedTitles = vi.fn();
    server.use(
      http.post(`${REST}/rpc/upsert_media`, async () => {
        addedTitles();
        await delay(100);
        return HttpResponse.json(MEDIA_ID);
      }),
    );
    openFilm();

    await screen.findByLabelText('Hours');
    await delay(200);

    expect(addedTitles).toHaveBeenCalledTimes(1);
  });

  describe('episodes and chapters', () => {
    const podcast = { source: 'local', id: 'pod-1', title: 'A podcast', type: 'podcast' };
    const show = { source: 'tmdb-tv', id: '1396', title: 'A show', type: 'tv' };

    // Two seasons, of 2 and 6 episodes
    const serveShow = () => {
      const episodes = (season: number, count: number) =>
        Array.from({ length: count }, (_, i) => ({ episode_number: i + 1, name: `S${season} part ${i + 1}` }));
      server.use(
        http.get(`${TMDB}/tv/1396`, () =>
          HttpResponse.json({
            seasons: [
              { id: 10, season_number: 0, name: 'Specials', episode_count: 40 },
              { id: 11, season_number: 1, name: 'Season 1', episode_count: 2 },
              { id: 12, season_number: 2, name: 'Season 2', episode_count: 6 },
            ],
          }),
        ),
        http.get(`${TMDB}/tv/1396/season/1`, () => HttpResponse.json({ episodes: episodes(1, 2) })),
        http.get(`${TMDB}/tv/1396/season/2`, () => HttpResponse.json({ episodes: episodes(2, 6) })),
      );
    };

    it('saves a rating for each episode in turn', async () => {
      const user = open(podcast);

      await user.click(await screen.findByRole('radio', { name: 'Rate 3' }));
      expect(await screen.findByText('Episode 1: peak')).toBeInTheDocument();
      await screen.findByText(/^Episode 2/);
      await user.click(screen.getByRole('radio', { name: 'Rate 0' }));
      expect(await screen.findByText('Episode 2: zzz')).toBeInTheDocument();

      expect(savedPoints.mock.calls.map(([point]) => point)).toEqual([
        expect.objectContaining({
          media_id: MEDIA_ID, user_id: 'user-1', tags: ['rating_3'],
          unit_kind: 'episode', unit_season: 1, unit_number: 1, pos_kind: 'percent', pos_value: 5,
        }),
        expect.objectContaining({ tags: ['rating_0'], unit_number: 2, pos_value: 10 }),
      ]);
    });

    it('saves the episode picked from a later season, placed in the whole show', async () => {
      serveShow();
      const user = open(show);

      await user.click(await screen.findByRole('button', { name: 'Season 2' }));
      await user.click(await screen.findByRole('button', { name: 'E4' }));
      await user.click(await screen.findByRole('radio', { name: 'Rate 2' }));

      expect(await screen.findByText('Season 2, episode 4: better')).toBeInTheDocument();
      expect(savedPoints).toHaveBeenCalledWith(
        expect.objectContaining({ unit_kind: 'episode', unit_season: 2, unit_number: 4, pos_value: 75 }),
      );
    });

    it('saves a book chapter with the context that was added', async () => {
      const user = open({ source: 'local', id: 'book-1', title: 'A book', type: 'book', chapterCount: 4 });

      await user.click(await screen.findByText('Plot twist'));
      await user.click(screen.getByRole('radio', { name: 'Rate 1' }));

      expect(await screen.findByText('Chapter 1: good')).toBeInTheDocument();
      expect(savedPoints).toHaveBeenCalledWith(
        expect.objectContaining({ unit_kind: 'chapter', unit_number: 1, pos_value: 25, tags: ['rating_1', 'twist'] }),
      );
    });

    it('saves the first episode of a show with one season', async () => {
      server.use(
        http.get(`${TMDB}/tv/1396`, () =>
          HttpResponse.json({ seasons: [{ id: 11, season_number: 1, name: 'Season 1', episode_count: 8 }] }),
        ),
        http.get(`${TMDB}/tv/1396/season/1`, () =>
          HttpResponse.json({ episodes: Array.from({ length: 8 }, (_, i) => ({ episode_number: i + 1, name: `Part ${i + 1}` })) }),
        ),
      );
      const user = open(show);

      await user.click(await screen.findByRole('radio', { name: 'Rate 3' }));

      expect(await screen.findByText('Rating saved')).toBeInTheDocument();
      expect(savedPoints).toHaveBeenCalledWith(
        expect.objectContaining({ unit_kind: 'episode', unit_season: 1, unit_number: 1, pos_value: 12.5 }),
      );
    });

    it('replaces the rating when the same episode is rated again', async () => {
      const askedToReplace = vi.fn();
      server.use(
        http.post(`${REST}/wigg_points`, ({ request }) => {
          askedToReplace(new URL(request.url).searchParams.get('on_conflict'), request.headers.get('prefer'));
          return new HttpResponse(null, { status: 201 });
        }),
      );
      const user = open(podcast);

      await user.click(await screen.findByRole('radio', { name: 'Rate 3' }));
      await screen.findByText('Episode 1: peak');

      expect(askedToReplace).toHaveBeenCalledWith(
        'user_id,media_id,unit_season,unit_number',
        expect.stringContaining('merge-duplicates'),
      );
    });

    it('stays on the episode when the rating could not be saved', async () => {
      server.use(http.post(`${REST}/wigg_points`, () => HttpResponse.json({ message: 'no' }, { status: 500 })));
      const user = open(podcast);

      await user.click(await screen.findByRole('radio', { name: 'Rate 3' }));

      expect(await screen.findByText('Save failed')).toBeInTheDocument();
      expect(screen.getByText(/^Episode 1/)).toBeInTheDocument();
    });

    it('counts two quick presses as one rating', async () => {
      server.use(
        http.post(`${REST}/wigg_points`, async ({ request }) => {
          savedPoints(await request.json());
          await delay(100);
          return new HttpResponse(null, { status: 201 });
        }),
      );
      const user = open(podcast);

      await user.dblClick(await screen.findByRole('radio', { name: 'Rate 3' }));

      await screen.findByText('Episode 1: peak');
      expect(savedPoints).toHaveBeenCalledTimes(1);
    });
  });
});
