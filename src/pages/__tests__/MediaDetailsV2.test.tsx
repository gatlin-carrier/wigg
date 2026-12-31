import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { server } from '@/data/mocks/setup';
import { HeaderProvider } from '@/contexts/HeaderContext';
import MediaDetailsRoute from '../media/MediaDetailsRoute';

const MOVIE_MEDIA_ID = '11111111-1111-4111-8111-111111111111';
const TV_MEDIA_ID = '22222222-2222-4222-8222-222222222222';
const BOOK_MEDIA_ID = '33333333-3333-4333-8333-333333333333';
const OTHER_MEDIA_ID = '00000000-0000-0000-0000-000000000099';

interface PointRow {
  id: string;
  media_id: string;
  pos_kind: 'sec' | 'percent' | 'page';
  pos_value: number;
  unit_kind?: string | null;
  unit_number?: number | null;
}

const sec = (id: string, mediaId: string, seconds: number): PointRow => ({
  id,
  media_id: mediaId,
  pos_kind: 'sec',
  pos_value: seconds,
});
const episode = (id: string, mediaId: string, unit: number): PointRow => ({
  id,
  media_id: mediaId,
  pos_kind: 'percent',
  pos_value: 50,
  unit_kind: 'episode',
  unit_number: unit,
});
const percent = (id: string, mediaId: string, value: number): PointRow => ({
  id,
  media_id: mediaId,
  pos_kind: 'percent',
  pos_value: value,
});

type Report = { aspect: string; outcome: string; click_range: string | null };

function mockCatalog(
  points: PointRow[],
  options: { reports?: Report[]; detailsFail?: boolean } = {},
) {
  server.use(
    http.get('*/functions/v1/tmdb/genre/movie/list', () => HttpResponse.json({ genres: [] })),
    http.get('*/functions/v1/tmdb/movie/617126', () =>
      options.detailsFail
        ? HttpResponse.json({ status_message: 'down' }, { status: 500 })
        : HttpResponse.json({
            id: 617126,
            title: 'The Fantastic 4: First Steps',
            release_date: '2025-07-23',
            runtime: 115,
            poster_path: '/poster.jpg',
            overview: 'A family of heroes.',
            genres: [{ id: 1, name: 'Science Fiction' }, { id: 2, name: 'Adventure' }],
            vote_average: 7.1,
          }),
    ),
    http.get('*/functions/v1/tmdb/tv/224377', () =>
      HttpResponse.json({
        id: 224377,
        name: 'Harry Potter',
        first_air_date: '2026-12-25',
        number_of_seasons: 2,
        number_of_episodes: 16,
        episode_run_time: [63],
        poster_path: '/tv.jpg',
        overview: 'A boy learns he is a wizard.',
        genres: [{ id: 3, name: 'Drama' }],
        vote_average: 8.2,
      }),
    ),
    http.get('https://openlibrary.org/works/OL27448W.json', () =>
      HttpResponse.json({
        key: '/works/OL27448W',
        title: 'The Lord of the Rings',
        first_publish_date: '1954',
        covers: [123],
        description: { value: 'A quest to destroy a ring.' },
        subjects: ['Fantasy', 'Quests', 'Middle Earth (Imaginary place)', 'Elves'],
      }),
    ),
    http.get('*/rest/v1/media', ({ request }) => {
      const type = new URL(request.url).searchParams.get('type');
      if (type === 'eq.movie') {
        return HttpResponse.json([
          { id: MOVIE_MEDIA_ID, external_ids: { tmdb_id: '617126' } },
          { id: OTHER_MEDIA_ID, external_ids: { tmdb_id: '999' } },
        ]);
      }
      if (type === 'eq.tv') return HttpResponse.json([{ id: TV_MEDIA_ID, external_ids: { tmdb_id: 224377 } }]);
      if (type === 'eq.book') {
        return HttpResponse.json([{ id: BOOK_MEDIA_ID, external_ids: { openlibrary_id: 'OL27448W' } }]);
      }
      return HttpResponse.json([]);
    }),
    http.get('*/rest/v1/click_reports', () => HttpResponse.json(options.reports ?? [])),
    http.get('*/rest/v1/wigg_points', ({ request }) => {
      const filter = new URL(request.url).searchParams.get('media_id') ?? '';
      const ids = new Set(filter.replace(/^in\.\(|\)$/g, '').split(','));
      const rows = points.filter(row => ids.has(row.media_id));
      return HttpResponse.json(rows, {
        headers: { 'Content-Range': `0-${Math.max(rows.length - 1, 0)}/${rows.length}` },
      });
    }),
  );
}

function AddWiggProbe() {
  const state = useLocation().state as {
    media?: { title?: string; type?: string; externalIds?: Record<string, unknown>; duration?: number };
  } | null;
  return <div data-testid="add-wigg-probe">{JSON.stringify(state?.media ?? null)}</div>;
}

function renderAt(path: string, state?: unknown) {
  return render(
    <HeaderProvider>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter initialEntries={[{ pathname: path.split('?')[0], search: path.includes('?') ? `?${path.split('?')[1]}` : '', state }]}>
          <Routes>
            <Route path="/media/:source/:id" element={<MediaDetailsRoute />} />
            <Route path="/add-wigg" element={<AddWiggProbe />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </HeaderProvider>,
  );
}

describe('2.0 movie, TV and book pages (behind wigg-2-0)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('answers when a movie gets good in minutes, before the description', async () => {
    mockCatalog([
      sec('a', MOVIE_MEDIA_ID, 720),
      sec('b', MOVIE_MEDIA_ID, 1200),
      sec('c', MOVIE_MEDIA_ID, 1200),
      sec('d', MOVIE_MEDIA_ID, 3600),
      sec('decoy', OTHER_MEDIA_ID, 60),
    ]);
    renderAt('/media/tmdb/617126?ff=wigg-2-0');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'The Fantastic 4: First Steps' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Movie · 2025 · 1h 55m')).toBeInTheDocument();

    const answer = screen.getByRole('region', { name: 'When does it get good?' });
    expect(await within(answer).findByText('20–30 minutes in')).toBeInTheDocument();
    expect(within(answer).getByText('Half of 4 ratings say it clicked by 20m.')).toBeInTheDocument();
    const ranges = within(answer).getByRole('list', { name: 'When it clicked for viewers' });
    expect(within(ranges).getAllByRole('listitem')).toHaveLength(7);
    expect(within(answer).queryByRole('group', { name: 'Show answers for' })).not.toBeInTheDocument();

    const about = screen.getByRole('region', { name: 'About this movie' });
    expect(answer.compareDocumentPosition(about) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(within(about).getByText('A family of heroes.')).toBeInTheDocument();
    expect(within(about).getByText('TMDB user score')).toBeInTheDocument();
    expect(within(about).getByText('7.1/10')).toBeInTheDocument();
    expect(within(about).getByRole('link', { name: /View on TMDB/ })).toHaveAttribute(
      'href',
      'https://www.themoviedb.org/movie/617126',
    );
  });

  it('answers when a show gets good by episode', async () => {
    mockCatalog([
      episode('a', TV_MEDIA_ID, 1),
      episode('b', TV_MEDIA_ID, 3),
      episode('c', TV_MEDIA_ID, 4),
      episode('d', TV_MEDIA_ID, 8),
    ]);
    renderAt('/media/tmdb-tv/224377?ff=wigg-2-0');

    expect(await screen.findByRole('heading', { level: 1, name: 'Harry Potter' })).toBeInTheDocument();
    expect(screen.getByText('TV · 2026 · 2 seasons')).toBeInTheDocument();
    const answer = screen.getByRole('region', { name: 'When does it get good?' });
    expect(await within(answer).findByText('By episodes 3–4')).toBeInTheDocument();
    expect(within(answer).getByText('Half of 4 ratings say it clicked by episode 3.')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'About this show' })).toBeInTheDocument();
  });

  it('answers when a book gets good by how far in readers were', async () => {
    mockCatalog([
      percent('a', BOOK_MEDIA_ID, 3),
      percent('b', BOOK_MEDIA_ID, 15),
      percent('c', BOOK_MEDIA_ID, 20),
    ]);
    renderAt('/media/openlibrary/OL27448W?ff=wigg-2-0');

    expect(await screen.findByRole('heading', { level: 1, name: 'The Lord of the Rings' })).toBeInTheDocument();
    expect(screen.getByText('Book · 1954')).toBeInTheDocument();
    const answer = screen.getByRole('region', { name: 'When does it get good?' });
    expect(await within(answer).findByText('10–25% of the way in')).toBeInTheDocument();
    expect(within(answer).getByRole('list', { name: 'When it clicked for readers' })).toBeInTheDocument();
    const about = screen.getByRole('region', { name: 'About this book' });
    expect(within(about).getByText('A quest to destroy a ring.')).toBeInTheDocument();
    expect(within(about).getAllByRole('listitem')).toHaveLength(3);
  });

  it('counts 2.0 answers on the movie scale and lists still watching apart', async () => {
    mockCatalog([], {
      reports: [
        { aspect: 'both', outcome: 'clicked', click_range: 'min-0-10' },
        { aspect: 'both', outcome: 'clicked', click_range: 'min-0-10' },
        { aspect: 'both', outcome: 'clicked', click_range: 'min-45-60' },
        { aspect: 'both', outcome: 'still_playing', click_range: null },
      ],
    });
    renderAt('/media/tmdb/617126?ff=wigg-2-0');

    const answer = await screen.findByRole('region', { name: 'When does it get good?' });
    expect(await within(answer).findByText('Right away')).toBeInTheDocument();
    expect(within(answer).getByText('1 still watching')).toBeInTheDocument();
  });

  it('invites the first rating honestly when there are none', async () => {
    mockCatalog([]);
    renderAt('/media/tmdb-tv/224377?ff=wigg-2-0');

    const answer = await screen.findByRole('region', { name: 'When does it get good?' });
    expect(await within(answer).findByText('No answer yet')).toBeInTheDocument();
  });

  it('says the movie could not load and offers to try again', async () => {
    mockCatalog([], { detailsFail: true });
    renderAt('/media/tmdb/617126?ff=wigg-2-0');

    const alert = await screen.findByRole('alert');
    expect(within(alert).getByText(/couldn.t load this movie/i)).toBeInTheDocument();
    expect(within(alert).getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });

  it('opens the rating page with the same catalog details the current page sends', async () => {
    mockCatalog([]);
    const user = userEvent.setup();
    renderAt('/media/tmdb/617126?ff=wigg-2-0');

    await user.click(await screen.findByRole('button', { name: 'When did it click for you?' }));
    const media = JSON.parse((await screen.findByTestId('add-wigg-probe')).textContent ?? 'null');
    expect(media).toMatchObject({
      id: 'tmdb:617126',
      title: 'The Fantastic 4: First Steps',
      type: 'movie',
      year: 2025,
      duration: 115 * 60,
      externalIds: { tmdb_id: 617126, tmdb_media_type: 'movie' },
    });
  });

  it('sends books with their Open Library id', async () => {
    mockCatalog([]);
    const user = userEvent.setup();
    renderAt('/media/openlibrary/OL27448W?ff=wigg-2-0');

    await user.click(await screen.findByRole('button', { name: 'When did it click for you?' }));
    const media = JSON.parse((await screen.findByTestId('add-wigg-probe')).textContent ?? 'null');
    expect(media).toMatchObject({ type: 'book', externalIds: { openlibrary_id: 'OL27448W' } });
  });

  it('keeps the current page when 2.0 is off', async () => {
    mockCatalog([]);
    renderAt('/media/tmdb/617126?ff=-wigg-2-0');

    expect(await screen.findByRole('heading', { name: 'Community WIGG Curve' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'When does it get good?' })).not.toBeInTheDocument();
  });
});

describe('2.0 manga and podcast pages', () => {
  const MANGA_ID = 'a1c7c817-4e59-43b7-9365-09675a149a6f';
  const MANGA_MEDIA_ID = '44444444-4444-4444-8444-444444444444';
  const PODCAST_MEDIA_ID = '55555555-5555-4555-8555-555555555555';

  function mockMangaAndPodcast(reports: Report[] = []) {
    server.use(
      http.get(`*/functions/v1/catalog/manga/${MANGA_ID}`, () =>
        HttpResponse.json({
          manga: {
            id: MANGA_ID,
            title: 'One Piece',
            year: 1997,
            status: 'ongoing',
            description: 'A pirate crew searches for treasure.',
            coverFile: '0ee9b2a1-2b30-4f3c-8a79-8c1b3b4a3e11.jpg',
            authors: ['Oda Eiichiro'],
            genres: ['Action', 'Adventure'],
            lastChapter: 1130,
          },
        }),
      ),
      http.get('*/functions/v1/catalog/podcasts/1200361736', () =>
        HttpResponse.json({
          podcast: {
            id: '1200361736',
            title: 'The Daily',
            publisher: 'The New York Times',
            artwork: 'https://example.com/daily.jpg',
            genres: ['News'],
            episodeCount: 300,
            url: 'https://podcasts.apple.com/us/podcast/the-daily/id1200361736',
          },
        }),
      ),
      http.get('*/rest/v1/media', ({ request }) => {
        const type = new URL(request.url).searchParams.get('type');
        if (type === 'eq.manga') return HttpResponse.json([{ id: MANGA_MEDIA_ID, external_ids: { mangadex_id: MANGA_ID } }]);
        if (type === 'eq.podcast') return HttpResponse.json([{ id: PODCAST_MEDIA_ID, external_ids: { itunes_id: 1200361736 } }]);
        return HttpResponse.json([]);
      }),
      http.get('*/rest/v1/click_reports', () => HttpResponse.json(reports)),
      http.get('*/rest/v1/wigg_points', () =>
        HttpResponse.json([], { headers: { 'Content-Range': '*/0' } }),
      ),
    );
  }

  beforeEach(() => {
    window.localStorage.clear();
  });

  it('answers when a manga gets good by chapter and credits MangaDex', async () => {
    const clicked = (range: string): Report => ({ aspect: 'both', outcome: 'clicked', click_range: range });
    mockMangaAndPodcast([clicked('ch-6-10'), clicked('ch-6-10'), clicked('ch-26-50')]);
    renderAt(`/media/mangadex/${MANGA_ID}`);

    expect(await screen.findByRole('heading', { level: 1, name: 'One Piece' })).toBeInTheDocument();
    expect(screen.getByText('Manga · 1997 · 1130 chapters, Ongoing')).toBeInTheDocument();
    expect(screen.getByText('Oda Eiichiro')).toBeInTheDocument();
    const cover = screen.getByRole('img', { name: 'One Piece cover' });
    expect(cover.getAttribute('src')).toContain(`/functions/v1/catalog/manga-cover/${MANGA_ID}/`);

    const answer = screen.getByRole('region', { name: 'When does it get good?' });
    expect(await within(answer).findByText('By chapters 6–10')).toBeInTheDocument();
    expect(within(answer).getByRole('list', { name: 'When it clicked for readers' })).toBeInTheDocument();

    const about = screen.getByRole('region', { name: 'About this manga' });
    expect(within(about).getByText('Manga details from MangaDex.')).toBeInTheDocument();
    expect(within(about).getByRole('link', { name: /View on MangaDex/ })).toHaveAttribute(
      'href',
      `https://mangadex.org/title/${MANGA_ID}`,
    );

    await userEvent.click(within(answer).getByRole('button', { name: 'When did it click for you?' }));
    const sent = JSON.parse((await screen.findByTestId('add-wigg-probe')).textContent ?? 'null');
    expect(sent).toMatchObject({ title: 'One Piece', type: 'manga', externalIds: { mangadex_id: MANGA_ID } });
  });

  it('shows a podcast with its publisher and rates it by episode', async () => {
    mockMangaAndPodcast();
    renderAt('/media/podcast/1200361736');

    expect(await screen.findByRole('heading', { level: 1, name: 'The Daily' })).toBeInTheDocument();
    expect(screen.getByText('Podcast · 300 episodes')).toBeInTheDocument();
    expect(screen.getByText('The New York Times')).toBeInTheDocument();
    const about = screen.getByRole('region', { name: 'About this podcast' });
    expect(within(about).getByRole('link', { name: /View on Apple Podcasts/ })).toBeInTheDocument();

    const answer = screen.getByRole('region', { name: 'When does it get good?' });
    await userEvent.click(within(answer).getByRole('button', { name: 'When did it click for you?' }));
    const sent = JSON.parse((await screen.findByTestId('add-wigg-probe')).textContent ?? 'null');
    expect(sent).toMatchObject({ title: 'The Daily', type: 'podcast', externalIds: { itunes_id: 1200361736 } });
  });

  it('opens an anime from TMDB on the 2.0 show page', async () => {
    mockCatalog([]);
    renderAt('/media/tmdb-tv/224377', { mediaType: 'anime' });
    expect(await screen.findByRole('heading', { level: 1, name: 'Harry Potter' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'When does it get good?' })).toBeInTheDocument();
  });
});
