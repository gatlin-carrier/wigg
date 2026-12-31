import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { server } from '@/data/mocks/setup';
import { OnboardingProvider } from '@/contexts/OnboardingContext';
import ProfileRoute from '../profile/ProfileRoute';
import DashboardRoute from '../dashboard/DashboardRoute';

const auth = vi.hoisted(() => ({
  user: { id: 'user-1', email: 'me@example.com' } as null | { id: string; email: string },
  loading: false,
  signOut: vi.fn(async () => undefined),
}));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => auth }));
vi.mock('@/contexts/HeaderContext', () => ({ usePageHeader: () => undefined }));

const fireEmblem = { title: "Fire Emblem: Fortune's Weave", type: 'game', external_ids: { search_title: "Fire Emblem: Fortune's Weave" } };

function Where() {
  const location = useLocation();
  return <p data-testid="where">{location.pathname + location.search}</p>;
}

function mockProfile(options: { answers?: boolean; usernameTaken?: boolean } = {}) {
  const userFilters: string[] = [];
  const patches: Array<Record<string, unknown>> = [];
  server.use(
    http.get('*/rest/v1/profiles', () => HttpResponse.json({ username: 'gat' })),
    http.patch('*/rest/v1/profiles', async ({ request }) => {
      if (options.usernameTaken) {
        return HttpResponse.json({ code: '23505', message: 'duplicate key value violates unique constraint' }, { status: 409 });
      }
      patches.push((await request.json()) as Record<string, unknown>);
      return new HttpResponse(null, { status: 204 });
    }),
    http.get('*/rest/v1/click_reports', ({ request }) => {
      userFilters.push(new URL(request.url).searchParams.get('user_id') ?? 'none');
      return HttpResponse.json(
        options.answers === false
          ? []
          : [{ id: 'r1', outcome: 'still_playing', click_range: null, note: null, spoiler: '0', created_at: new Date().toISOString(), media: fireEmblem, profiles: { username: 'gat' } }],
      );
    }),
    http.get('*/rest/v1/wigg_points', () => HttpResponse.json([])),
  );
  return { userFilters, patches };
}

function renderAt(path: string) {
  const [pathname, search] = path.split('?');
  return render(
    <OnboardingProvider>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter initialEntries={[{ pathname, search: search ? `?${search}` : '' }]}>
          <Routes>
            <Route path="/profile" element={<ProfileRoute />} />
            <Route path="/dashboard" element={<DashboardRoute />} />
            <Route path="*" element={<Where />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </OnboardingProvider>,
  );
}

describe('2.0 profile (/profile behind wigg-2-0)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    auth.user = { id: 'user-1', email: 'me@example.com' };
    auth.signOut.mockClear();
  });

  it('shows your name and your own answers', async () => {
    const { userFilters } = mockProfile();
    renderAt('/profile?ff=wigg-2-0');

    expect(await screen.findByRole('heading', { level: 1, name: '@gat' })).toBeInTheDocument();
    expect(screen.getByText('me@example.com')).toBeInTheDocument();
    const list = await screen.findByRole('list', { name: 'Your answers' });
    const item = within(list).getByRole('listitem');
    expect(item).toHaveTextContent("Fire Emblem: Fortune's Weave");
    expect(item).toHaveTextContent('Still playing');
    expect(item).not.toHaveTextContent('@gat');
    expect(userFilters).toContain('eq.user-1');
  });

  it('invites a first answer when there are none', async () => {
    mockProfile({ answers: false });
    renderAt('/profile?ff=wigg-2-0');

    expect(await screen.findByText("You haven't answered anything yet")).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Find something to rate' })).toHaveAttribute('href', '/');
  });

  it('saves a new username', async () => {
    const { patches } = mockProfile();
    const user = userEvent.setup();
    renderAt('/profile?ff=wigg-2-0');

    const field = await screen.findByDisplayValue('gat');
    expect(field).toHaveAccessibleName('Username');
    await user.clear(field);
    await user.type(field, 'gatlin');
    await user.click(screen.getByRole('button', { name: 'Save username' }));

    expect(await screen.findByText('Username saved.')).toBeInTheDocument();
    expect(patches).toEqual([{ username: 'gatlin' }]);
  });

  it('says when a username is taken', async () => {
    mockProfile({ usernameTaken: true });
    const user = userEvent.setup();
    renderAt('/profile?ff=wigg-2-0');

    const field = await screen.findByDisplayValue('gat');
    await user.clear(field);
    await user.type(field, 'taken');
    await user.click(screen.getByRole('button', { name: 'Save username' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('That username is taken. Try another.');
  });

  it('signs out and goes home', async () => {
    mockProfile();
    const user = userEvent.setup();
    renderAt('/profile?ff=wigg-2-0');

    await user.click(await screen.findByRole('button', { name: 'Sign out' }));
    expect(auth.signOut).toHaveBeenCalled();
    expect(await screen.findByTestId('where')).toHaveTextContent(/^\/$/);
  });

  it('sends signed-out people to sign in and back', async () => {
    auth.user = null;
    mockProfile();
    renderAt('/profile?ff=wigg-2-0');

    expect(await screen.findByTestId('where')).toHaveTextContent('/auth?message=');
    expect(screen.getByTestId('where')).toHaveTextContent('returnTo=%2Fprofile');
  });
});

describe('2.0 dashboard', () => {
  beforeEach(() => window.localStorage.clear());

  it('goes to the 2.0 home, which covers browsing, rating and the feed', async () => {
    mockProfile();
    renderAt('/dashboard?ff=wigg-2-0');

    expect(await screen.findByTestId('where')).toHaveTextContent(/^\/$/);
  });
});
