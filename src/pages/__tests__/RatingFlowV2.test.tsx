import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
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

const silksong = {
  id: 'game:115289',
  title: 'Hollow Knight: Silksong',
  type: 'game',
  year: 2025,
  externalIds: { search_title: 'Hollow Knight: Silksong' },
};

function Probe({ label }: { label: string }) {
  const location = useLocation();
  return (
    <div data-testid={label}>
      {location.pathname + location.search}
      <pre data-testid={`${label}-state`}>{JSON.stringify(location.state ?? null)}</pre>
    </div>
  );
}

const RANGES = ['Immediately', 'Within the first hour', '1–3 hours', '3–5 hours', '5–10 hours', '10–20 hours', '20+ hours'];

function clickSlider() {
  return screen.getByRole('slider', { name: 'When it clicked' });
}

/** Drag the slider to a time range, as a player would; if the thumb already rests there, tap it. */
function slideTo(label: string) {
  const slider = clickSlider() as HTMLInputElement;
  const value = String(RANGES.indexOf(label));
  if (slider.value === value) fireEvent.click(slider);
  else fireEvent.change(slider, { target: { value } });
}

function mockSaves() {
  const saved: Array<Record<string, unknown>> = [];
  const upserts: string[] = [];
  server.use(
    http.post('*/rest/v1/rpc/upsert_media', async ({ request }) => {
      upserts.push(JSON.stringify(await request.json()));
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

function renderFlow(state: unknown = { media: silksong }, path = '/add-wigg?ff=wigg-2-0') {
  return render(
    <HeaderProvider>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter initialEntries={[{ pathname: path.split('?')[0], search: `?${path.split('?')[1] ?? ''}`, state }]}>
          <Routes>
            <Route path="/add-wigg" element={<AddWiggRoute />} />
            <Route path="/auth" element={<Probe label="auth" />} />
            <Route path="/media/:source/:id" element={<Probe label="game" />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </HeaderProvider>,
  );
}

describe('2.0 rating flow (/add-wigg for a game behind wigg-2-0)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    auth.user = { id: 'user-1' };
  });

  it('asks when the game clicked with three aspects, one slider over the seven ranges and two other answers', () => {
    renderFlow();

    expect(
      screen.getByRole('heading', { level: 1, name: 'When did Hollow Knight: Silksong click for you?' }),
    ).toBeInTheDocument();
    const aspects = screen.getByRole('radiogroup', { name: 'What are you rating?' });
    expect(within(aspects).getAllByRole('radio').map(r => r.textContent)).toEqual(['Gameplay', 'Story', 'Both']);
    expect(within(aspects).getByRole('radio', { name: 'Both' })).toBeChecked();

    const slider = clickSlider();
    expect(slider).toHaveAttribute('min', '0');
    expect(slider).toHaveAttribute('max', '6');
    expect(slider).toHaveAttribute('aria-valuetext', 'Not picked yet');
    expect(screen.getByText('Slide to pick')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'It never clicked' })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('button', { name: "I'm still playing" })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
    // No units, tags or modes on the main path
    expect(screen.queryByText(/minutes|seconds|percent/i)).not.toBeInTheDocument();
  });

  it('shows the range under the slider as it moves, and a tap where it rests picks that range', async () => {
    const user = userEvent.setup();
    renderFlow();

    slideTo('10–20 hours');
    expect(clickSlider()).toHaveAttribute('aria-valuetext', '10–20 hours');
    expect(screen.getByText('10–20 hours', { selector: '[aria-live]' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled();

    // A fresh page: tapping the slider without dragging picks where the thumb sits.
    await user.click(screen.getByRole('button', { name: 'It never clicked' }));
    expect(clickSlider()).toHaveAttribute('aria-valuetext', 'It never clicked');
    await user.click(clickSlider());
    expect(clickSlider()).toHaveAttribute('aria-valuetext', '10–20 hours');
    expect(screen.getByRole('button', { name: 'It never clicked' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('saves a time range in three taps, on the same catalog row the game page reads', async () => {
    const { saved, upserts } = mockSaves();
    const user = userEvent.setup();
    renderFlow();

    await user.click(screen.getByRole('radio', { name: 'Gameplay' }));
    slideTo('3–5 hours');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByRole('heading', { name: /saved/i })).toBeInTheDocument();
    expect(saved).toEqual([
      expect.objectContaining({
        user_id: 'user-1',
        media_id: MEDIA_ID,
        aspect: 'gameplay',
        outcome: 'clicked',
        click_range: '3-5h',
        note: null,
        spoiler: '0',
      }),
    ]);
    expect(JSON.parse(upserts[0])).toMatchObject({
      p_type: 'game',
      p_title: 'Hollow Knight: Silksong',
      p_external_ids: { search_title: 'Hollow Knight: Silksong' },
    });
  });

  it.each([
    ['It never clicked', 'never'],
    ["I'm still playing", 'still_playing'],
  ])('saves "%s" without any time', async (label, outcome) => {
    const { saved } = mockSaves();
    const user = userEvent.setup();
    renderFlow();

    await user.click(screen.getByRole('button', { name: label }));
    expect(screen.getByRole('button', { name: label })).toHaveAttribute('aria-pressed', 'true');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await screen.findByRole('heading', { name: /saved/i });
    expect(saved[0]).toMatchObject({ outcome, click_range: null, aspect: 'both' });
  });

  it('asks how the game is going when the player is still playing', async () => {
    const user = userEvent.setup();
    renderFlow();

    await user.click(screen.getByRole('button', { name: "I'm still playing" }));

    expect(screen.getByRole('textbox', { name: 'How is it going? (optional)' })).toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: 'Why did it click? (optional)' })).not.toBeInTheDocument();
  });

  it('keeps an optional note and spoiler warning', async () => {
    const { saved } = mockSaves();
    const user = userEvent.setup();
    renderFlow();

    await user.click(screen.getByRole('radio', { name: 'Story' }));
    slideTo('10–20 hours');
    await user.type(screen.getByRole('textbox', { name: /why/i }), 'The second act opens up.');
    await user.click(screen.getByRole('checkbox', { name: 'Contains spoilers' }));
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await screen.findByRole('heading', { name: /saved/i });
    expect(saved[0]).toMatchObject({ note: 'The second act opens up.', spoiler: '1', aspect: 'story' });
  });

  it('sends a signed-out player to sign in and brings their answer back', async () => {
    auth.user = null;
    const user = userEvent.setup();
    const { unmount } = renderFlow();

    await user.click(screen.getByRole('radio', { name: 'Story' }));
    slideTo('1–3 hours');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    const authUrl = new URL(screen.getByTestId('auth').firstChild!.textContent!, 'http://localhost');
    expect(authUrl.searchParams.get('returnTo')).toBe('/add-wigg');
    const returnState = JSON.parse(screen.getByTestId('auth-state').textContent!).returnState;
    expect(returnState.media.title).toBe('Hollow Knight: Silksong');
    unmount();

    // Sign-in hands the same state back to the page.
    auth.user = { id: 'user-1' };
    renderFlow(returnState);
    expect(screen.getByRole('radio', { name: 'Story' })).toBeChecked();
    expect(clickSlider()).toHaveAttribute('aria-valuetext', '1–3 hours');
    expect(clickSlider()).toHaveValue('2');
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled();
  });

  it('says so when saving fails and keeps the answer', async () => {
    server.use(
      http.post('*/rest/v1/rpc/upsert_media', () => HttpResponse.json(MEDIA_ID)),
      http.post('*/rest/v1/click_reports', () =>
        HttpResponse.json({ message: 'nope' }, { status: 500 }),
      ),
    );
    const user = userEvent.setup();
    renderFlow();

    slideTo('5–10 hours');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/couldn.t save/i);
    expect(clickSlider()).toHaveAttribute('aria-valuetext', '5–10 hours');
  });

  it('goes back to the game page after saving', async () => {
    mockSaves();
    const user = userEvent.setup();
    renderFlow();

    slideTo('Immediately');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await user.click(await screen.findByRole('button', { name: 'Back to Hollow Knight: Silksong' }));

    expect(screen.getByTestId('game').firstChild!.textContent).toBe('/media/game/115289');
  });

  it('offers the advanced rating page without making it the main path', async () => {
    const user = userEvent.setup();
    renderFlow();

    await user.click(screen.getByRole('button', { name: 'Advanced options' }));

    expect(
      screen.queryByRole('heading', { level: 1, name: /When did Hollow Knight: Silksong click/ }),
    ).not.toBeInTheDocument();
  });

  it('keeps Save pinned to the bottom of the screen, with any save error beside it', async () => {
    server.use(
      http.post('*/rest/v1/rpc/upsert_media', () => HttpResponse.json(MEDIA_ID)),
      http.post('*/rest/v1/click_reports', () => HttpResponse.json({ message: 'nope' }, { status: 500 })),
    );
    const user = userEvent.setup();
    renderFlow();

    const saveArea = screen.getByRole('region', { name: 'Save your answer' });
    expect(saveArea).toHaveClass('sticky', 'bottom-0');
    expect(within(saveArea).getByRole('button', { name: 'Save' })).toBeInTheDocument();

    slideTo('1–3 hours');
    await user.click(within(saveArea).getByRole('button', { name: 'Save' }));
    expect(await within(saveArea).findByRole('alert')).toHaveTextContent(/couldn.t save/i);
  });
});
