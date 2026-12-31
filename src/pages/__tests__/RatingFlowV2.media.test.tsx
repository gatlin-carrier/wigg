import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { server } from '@/data/mocks/setup';
import { HeaderProvider } from '@/contexts/HeaderContext';
import AddWiggRoute from '../add-wigg/AddWiggRoute';

const auth = vi.hoisted(() => ({ user: null as null | { id: string }, loading: false }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => auth }));

const MEDIA_ID = '11111111-2222-3333-4444-555555555555';

const movie = {
  id: 'tmdb:617126',
  title: 'The Fantastic 4: First Steps',
  type: 'movie',
  year: 2025,
  duration: 6900,
  externalIds: { tmdb_id: 617126, tmdb_media_type: 'movie' },
};
const show = {
  id: 'tmdb-tv:224377',
  title: 'Harry Potter',
  type: 'tv',
  year: 2026,
  externalIds: { tmdb_id: 224377 },
};
const book = {
  id: 'openlibrary:OL27448W',
  title: 'The Lord of the Rings',
  type: 'book',
  year: 1954,
  externalIds: { openlibrary_id: 'OL27448W' },
};

function Probe() {
  const location = useLocation();
  return <div data-testid="title-page">{location.pathname}</div>;
}

function slideTo(stop: number) {
  const slider = screen.getByRole('slider', { name: 'When it clicked' }) as HTMLInputElement;
  if (slider.value === String(stop)) fireEvent.click(slider);
  else fireEvent.change(slider, { target: { value: String(stop) } });
}

function mockSaves() {
  const saved: Array<Record<string, unknown>> = [];
  const upserts: Array<Record<string, unknown>> = [];
  server.use(
    http.post('*/rest/v1/rpc/upsert_media', async ({ request }) => {
      upserts.push((await request.json()) as Record<string, unknown>);
      return HttpResponse.json(MEDIA_ID);
    }),
    http.post('*/rest/v1/click_reports', async ({ request }) => {
      const body = (await request.json()) as Record<string, unknown> | Array<Record<string, unknown>>;
      saved.push(...(Array.isArray(body) ? body : [body]));
      return new HttpResponse(null, { status: 201 });
    }),
  );
  return { saved, upserts };
}

function renderFlow(media: unknown) {
  return render(
    <HeaderProvider>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter initialEntries={[{ pathname: '/add-wigg', search: '?ff=wigg-2-0', state: { media } }]}>
          <Routes>
            <Route path="/add-wigg" element={<AddWiggRoute />} />
            <Route path="/media/:source/:id" element={<Probe />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </HeaderProvider>,
  );
}

const tickLabels = () =>
  Array.from(document.querySelectorAll('[data-slider-ticks] span')).map(tick => tick.textContent);

describe('2.0 rating flow for movies, TV and books', () => {
  beforeEach(() => {
    window.localStorage.clear();
    auth.user = { id: 'user-1' };
  });

  it('asks about a movie in minutes, with no gameplay or story choice', () => {
    renderFlow(movie);

    expect(
      screen.getByRole('heading', { level: 1, name: 'When did The Fantastic 4: First Steps click for you?' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('radiogroup', { name: 'What are you rating?' })).not.toBeInTheDocument();
    expect(tickLabels()).toEqual(['now', '10–20', '20–30', '30–45', '45–60', '60–90', '90+']);
    expect(screen.getByRole('button', { name: "I'm still watching" })).toBeInTheDocument();
  });

  it('saves a movie range for both, on the catalog row the movie page reads, and goes back to the movie', async () => {
    const { saved, upserts } = mockSaves();
    const user = userEvent.setup();
    renderFlow(movie);

    slideTo(2);
    expect(screen.getByText('20–30 minutes', { selector: '[aria-live]' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByRole('heading', { name: /saved/i })).toBeInTheDocument();
    expect(screen.getByText(/helps the next viewer know when The Fantastic 4: First Steps gets good/)).toBeInTheDocument();
    expect(saved).toEqual([
      expect.objectContaining({ aspect: 'both', outcome: 'clicked', click_range: 'min-20-30', media_id: MEDIA_ID }),
    ]);
    expect(upserts[0]).toMatchObject({
      p_type: 'movie',
      p_title: 'The Fantastic 4: First Steps',
      p_external_ids: { tmdb_id: 617126, tmdb_media_type: 'movie' },
    });

    await user.click(screen.getByRole('button', { name: 'Back to The Fantastic 4: First Steps' }));
    expect(await screen.findByTestId('title-page')).toHaveTextContent('/media/tmdb/617126');
  });

  it('asks about a show by episode and saves still watching without a range', async () => {
    const { saved } = mockSaves();
    const user = userEvent.setup();
    renderFlow(show);

    expect(tickLabels()).toEqual(['ep 1', '2', '3–4', '5–6', '7–10', '11–20', '21+']);
    await user.click(screen.getByRole('button', { name: "I'm still watching" }));
    expect(screen.getByRole('textbox', { name: 'How is it going? (optional)' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await screen.findByRole('heading', { name: /saved/i });
    expect(saved[0]).toMatchObject({ aspect: 'both', outcome: 'still_playing', click_range: null });
  });

  it('asks about a book by how far in and goes back to its Open Library page', async () => {
    const { saved } = mockSaves();
    const user = userEvent.setup();
    renderFlow(book);

    expect(screen.getByRole('button', { name: "I'm still reading" })).toBeInTheDocument();
    slideTo(4);
    expect(screen.getByText('Around halfway', { selector: '[aria-live]' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await screen.findByRole('heading', { name: /saved/i });
    expect(saved[0]).toMatchObject({ aspect: 'both', outcome: 'clicked', click_range: 'pct-40-60' });
    await user.click(screen.getByRole('button', { name: 'Back to The Lord of the Rings' }));
    expect(await screen.findByTestId('title-page')).toHaveTextContent('/media/openlibrary/OL27448W');
  });

  it('asks about a manga by chapter, saves a chapter range and goes back to its MangaDex page', async () => {
    const { saved, upserts } = mockSaves();
    const user = userEvent.setup();
    const mangaId = 'a1c7c817-4e59-43b7-9365-09675a149a6f';
    renderFlow({
      id: `mangadex:${mangaId}`,
      title: 'One Piece',
      type: 'manga',
      year: 1997,
      externalIds: { mangadex_id: mangaId },
    });

    expect(tickLabels()).toEqual(['ch 1', '2–5', '6–10', '11–25', '26–50', '51–100', '101+']);
    expect(screen.getByRole('button', { name: "I'm still reading" })).toBeInTheDocument();
    slideTo(2);
    expect(screen.getByText('Chapters 6–10', { selector: '[aria-live]' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await screen.findByRole('heading', { name: /saved/i });
    expect(saved[0]).toMatchObject({ aspect: 'both', outcome: 'clicked', click_range: 'ch-6-10' });
    expect(upserts[0]).toMatchObject({ p_type: 'manga', p_external_ids: { mangadex_id: mangaId } });
    await user.click(screen.getByRole('button', { name: 'Back to One Piece' }));
    expect(await screen.findByTestId('title-page')).toHaveTextContent(`/media/mangadex/${mangaId}`);
  });

  it('asks about a podcast by episode and says still listening', async () => {
    const { saved } = mockSaves();
    const user = userEvent.setup();
    renderFlow({ id: 'podcast:1200361736', title: 'The Daily', type: 'podcast', externalIds: { itunes_id: 1200361736 } });

    expect(tickLabels()).toEqual(['ep 1', '2', '3–4', '5–6', '7–10', '11–20', '21+']);
    await user.click(screen.getByRole('button', { name: "I'm still listening" }));
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await screen.findByRole('heading', { name: /saved/i });
    expect(saved[0]).toMatchObject({ outcome: 'still_playing', click_range: null });
  });
});
