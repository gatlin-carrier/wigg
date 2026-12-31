import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { server } from '@/data/mocks/setup';
import { HeaderProvider } from '@/contexts/HeaderContext';
import MediaDetailsRoute from '../media/MediaDetailsRoute';

const GAME_MEDIA_ID = '9853b00c-1f90-4e3a-9c2c-99abfc732c79';
const OTHER_GAME_MEDIA_ID = '00000000-0000-0000-0000-000000000099';

function point(id: string, mediaId: string, seconds: number, kind = 'sec') {
  return {
    id,
    media_id: mediaId,
    pos_kind: kind,
    pos_value: seconds,
    tags: [],
    reason_short: null,
    spoiler: '0',
    created_at: '2026-12-01T18:17:24.856557+00:00',
  };
}

function AddWiggProbe() {
  const state = useLocation().state as { media?: { title?: string; type?: string } } | null;
  return <div data-testid="add-wigg-probe">{`${state?.media?.type}:${state?.media?.title}`}</div>;
}

type Report = { aspect: string; outcome: string; click_range: string | null; media_id?: string };

function mockGame(
  points: Array<ReturnType<typeof point>>,
  options: { pointsFail?: boolean; reports?: Report[]; reportsMissing?: boolean } = {},
) {
  server.use(
    http.get('*/functions/v1/tmdb/genre/movie/list', () => HttpResponse.json({ genres: [] })),
    http.post('*/functions/v1/fetch-game-details', () =>
      HttpResponse.json({
        game: {
          id: 239060,
          name: 'Grand Theft Auto V: Story Mode',
          cover: 'https://images.igdb.com/igdb/image/upload/t_cover_big/abc.jpg',
          releaseDate: '2022-03-15',
          summary: 'An open-world crime game.',
          genres: ['Shooter', 'Adventure'],
          platforms: ['PC', 'PlayStation 5'],
          rating: 95,
          url: 'https://www.igdb.com/games/gta-v-story-mode',
        },
      }),
    ),
    http.get('*/rest/v1/media', () =>
      HttpResponse.json([
        { id: GAME_MEDIA_ID, external_ids: { tmdb_id: '239060' } },
        { id: OTHER_GAME_MEDIA_ID, external_ids: { igdb_id: '999999' } },
      ]),
    ),
    http.get('*/rest/v1/click_reports', () => {
      if (options.reportsMissing) {
        return HttpResponse.json(
          { code: 'PGRST205', message: "Could not find the table 'public.click_reports' in the schema cache" },
          { status: 404 },
        );
      }
      return HttpResponse.json(options.reports ?? []);
    }),
    http.get('*/rest/v1/wigg_points', ({ request }) => {
      if (options.pointsFail) {
        return HttpResponse.json({ message: 'database unavailable' }, { status: 500 });
      }
      const filter = new URL(request.url).searchParams.get('media_id') ?? '';
      const ids = new Set(filter.replace(/^in\.\(|\)$/g, '').split(','));
      const rows = points.filter(row => ids.has(row.media_id));
      return HttpResponse.json(rows, {
        headers: { 'Content-Range': `0-${Math.max(rows.length - 1, 0)}/${rows.length}` },
      });
    }),
  );
}

function renderGame(path = '/media/game/239060?ff=wigg-2-0') {
  return render(
    <HeaderProvider>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/media/:source/:id" element={<MediaDetailsRoute />} />
            <Route path="/add-wigg" element={<AddWiggProbe />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </HeaderProvider>,
  );
}

describe('2.0 game page (/media/game/:id behind wigg-2-0)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('answers when it gets good before the game description', async () => {
    mockGame([
      point('a', GAME_MEDIA_ID, 3600),
      point('b', GAME_MEDIA_ID, 1800),
      point('c', GAME_MEDIA_ID, 3600),
      point('d', GAME_MEDIA_ID, 2160),
      point('decoy', OTHER_GAME_MEDIA_ID, 60),
    ]);
    renderGame();

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Grand Theft Auto V: Story Mode' }),
    ).toBeInTheDocument();
    const answer = screen.getByRole('region', { name: 'When does it get good?' });
    expect(await within(answer).findByText('In the first hour')).toBeInTheDocument();
    expect(within(answer).getByText('Half of 4 ratings say it clicked by 36m.')).toBeInTheDocument();

    const about = screen.getByRole('region', { name: 'About this game' });
    expect(answer.compareDocumentPosition(about) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('shows how many players landed in each range, with the answer marked', async () => {
    mockGame([
      point('a', GAME_MEDIA_ID, 3600),
      point('b', GAME_MEDIA_ID, 1800),
      point('c', GAME_MEDIA_ID, 3600),
      point('d', GAME_MEDIA_ID, 2160),
    ]);
    renderGame();

    const ranges = await screen.findByRole('list', { name: 'When it clicked for players' });
    const items = within(ranges).getAllByRole('listitem');
    expect(items).toHaveLength(7);
    const firstHour = items.find(item => item.textContent?.includes('Within the first hour'))!;
    expect(firstHour).toHaveTextContent('2');
    expect(firstHour).toHaveAttribute('aria-current', 'true');
  });

  it('marks the answer like a highlighter and gives each range a short mark under its column', async () => {
    mockGame([
      point('a', GAME_MEDIA_ID, 3600),
      point('b', GAME_MEDIA_ID, 1800),
      point('c', GAME_MEDIA_ID, 3600),
      point('d', GAME_MEDIA_ID, 2160),
    ]);
    renderGame();

    const answer = await screen.findByRole('region', { name: 'When does it get good?' });
    const headline = await within(answer).findByText('In the first hour');
    expect(headline.tagName).toBe('MARK');
    const ranges = within(answer).getByRole('list', { name: 'When it clicked for players' });
    const marks = within(ranges)
      .getAllByRole('listitem')
      .map(item => item.querySelector('[aria-hidden="true"][data-tick]')?.textContent);
    expect(marks).toEqual(['now', '<1h', '1–3', '3–5', '5–10', '10–20', '20+']);
  });

  it('says it is too early to call with only two ratings, and never makes up an answer', async () => {
    mockGame([point('a', GAME_MEDIA_ID, 7200), point('b', GAME_MEDIA_ID, 14400)]);
    renderGame();

    const answer = await screen.findByRole('region', { name: 'When does it get good?' });
    expect(await within(answer).findByText('Too early to call')).toBeInTheDocument();
    expect(within(answer).getByText(/2 ratings so far/)).toBeInTheDocument();
    expect(within(answer).queryByText(/hours in/)).not.toBeInTheDocument();
  });

  it('invites the first rating honestly when there are none', async () => {
    mockGame([]);
    renderGame();

    const answer = await screen.findByRole('region', { name: 'When does it get good?' });
    expect(await within(answer).findByText('No answer yet')).toBeInTheDocument();
    expect(within(answer).queryByRole('list', { name: 'When it clicked for players' })).not.toBeInTheDocument();
  });

  it('says ratings could not load instead of claiming nobody rated it', async () => {
    mockGame([], { pointsFail: true });
    renderGame();

    const answer = await screen.findByRole('region', { name: 'When does it get good?' });
    expect(await within(answer).findByText(/couldn.t load what players said/i)).toBeInTheDocument();
    expect(within(answer).queryByText('No answer yet')).not.toBeInTheDocument();
    expect(within(answer).getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });

  it('has one clear way to add your own rating, which opens the rating page for this game', async () => {
    mockGame([]);
    const user = userEvent.setup();
    renderGame();

    const action = await screen.findByRole('button', { name: 'When did it click for you?' });
    await user.click(action);

    expect(await screen.findByTestId('add-wigg-probe')).toHaveTextContent(
      'game:Grand Theft Auto V: Story Mode',
    );
  });

  it('labels the outside review score and its scale', async () => {
    mockGame([]);
    renderGame();

    expect(await screen.findByText('IGDB critic score')).toBeInTheDocument();
    expect(screen.getByText('9.5/10')).toBeInTheDocument();
  });

  it('keeps the current page when 2.0 is off', async () => {
    mockGame([]);
    renderGame('/media/game/239060?ff=-wigg-2-0');

    expect(await screen.findByRole('heading', { name: 'Community WIGG Curve' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'When does it get good?' })).not.toBeInTheDocument();
  });

  it('still answers from older ratings before the 2.0 answers table exists', async () => {
    mockGame(
      [point('a', GAME_MEDIA_ID, 3600), point('b', GAME_MEDIA_ID, 1800), point('c', GAME_MEDIA_ID, 2160)],
      { reportsMissing: true },
    );
    renderGame();

    const answer = await screen.findByRole('region', { name: 'When does it get good?' });
    expect(await within(answer).findByText('In the first hour')).toBeInTheDocument();
    expect(within(answer).queryByRole('group', { name: 'Show answers for' })).not.toBeInTheDocument();
  });

  it('adds 2.0 answers, lists never and still playing apart, and offers Story and Gameplay views', async () => {
    mockGame([point('a', GAME_MEDIA_ID, 1800)], {
      reports: [
        { aspect: 'story', outcome: 'clicked', click_range: '20h+' },
        { aspect: 'story', outcome: 'clicked', click_range: '20h+' },
        { aspect: 'both', outcome: 'clicked', click_range: '5-10h' },
        { aspect: 'gameplay', outcome: 'never', click_range: null },
        { aspect: 'both', outcome: 'still_playing', click_range: null },
      ],
    });
    const user = userEvent.setup();
    renderGame();

    const answer = await screen.findByRole('region', { name: 'When does it get good?' });
    expect(await within(answer).findByText('5–10 hours in')).toBeInTheDocument();
    expect(within(answer).getByText('1 say it never clicked · 1 still playing')).toBeInTheDocument();
    expect(within(answer).getByText(/Half of 4 players who said when it clicked/)).toBeInTheDocument();

    await user.click(within(answer).getByRole('button', { name: 'Story' }));
    expect(within(answer).getByRole('button', { name: 'Story' })).toHaveAttribute('aria-pressed', 'true');
    expect(within(answer).getByText('After 20+ hours')).toBeInTheDocument();
    expect(within(answer).queryByText(/never clicked/)).not.toBeInTheDocument();

    await user.click(within(answer).getByRole('button', { name: 'Gameplay' }));
    expect(within(answer).getByText('Too early to call')).toBeInTheDocument();
    expect(within(answer).getByText('1 say it never clicked · 1 still playing')).toBeInTheDocument();
  });
});
