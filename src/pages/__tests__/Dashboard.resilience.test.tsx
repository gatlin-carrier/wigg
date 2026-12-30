import { describe, it, expect, vi, beforeAll, beforeEach, afterEach } from 'vitest';
import { configure, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { server } from '@/data/mocks/setup';
import Dashboard from '../Dashboard';

class MockIntersectionObserver {
  observe() {}
  disconnect() {}
  unobserve() {}
}

beforeAll(() => {
  // This suite renders the real rows, which can take over the default 1s on a busy machine
  configure({ asyncUtilTimeout: 5000 });
  vi.stubGlobal('IntersectionObserver', MockIntersectionObserver);
});

vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ user: null }),
}));

vi.mock('@/contexts/HeaderContext', () => ({
  usePageHeader: vi.fn(),
}));

vi.mock('@/hooks/use-mobile', () => ({
  useIsMobile: () => false,
}));

vi.mock('@/contexts/OnboardingContext', () => ({
  useOnboarding: () => ({ isActive: false }),
}));

vi.mock('@/components/onboarding/OnboardingFlow', () => ({
  default: () => null,
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    functions: {
      invoke: vi.fn(async (name: string) => ({
        data: name === 'podcast-trending'
          ? { feeds: [{ id: 1, title: 'Test Podcast' }] }
          : { games: [{ id: 1, name: 'Test Game', cover: null }] },
        error: null,
      })),
    },
  },
}));

const invalidTmdbKey = () =>
  HttpResponse.json(
    { status_code: 7, status_message: 'Invalid API key: You must be granted a valid key.', success: false },
    { status: 401 },
  );

function renderDashboard() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('Dashboard when a media source is down', { timeout: 15000 }, () => {
  let consoleError: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    // React logs every error that reaches a boundary; keep the test output readable
    consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});

    server.use(
      http.get('*/functions/v1/tmdb/*', invalidTmdbKey),
      http.post('https://graphql.anilist.co', () =>
        HttpResponse.json({
          data: { Page: { media: [{ id: 1, title: { english: 'Test Anilist Title' }, countryOfOrigin: 'JP' }] } },
        }),
      ),
      http.get('https://openlibrary.org/trending/*', () =>
        HttpResponse.json({ works: [{ key: '/works/OL1W', title: 'Test Book' }] }),
      ),
    );
  });

  afterEach(() => {
    // Restore only this spy: vi.restoreAllMocks() would also wipe the matchMedia mock from vitest.setup.ts
    consoleError.mockRestore();
  });

  it('keeps the page and the other rows when TMDB rejects its key', async () => {
    renderDashboard();

    expect(await screen.findByText('Test Game')).toBeInTheDocument();
    expect(await screen.findByText('Test Book')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Discover New Media' })).toBeInTheDocument();
  });

  it('names each row that failed and reloads only that row on Try again', async () => {
    const user = userEvent.setup();
    renderDashboard();

    const retryMovies = await screen.findByRole('button', { name: 'Try again: Trending Movies' });
    expect(await screen.findByRole('button', { name: 'Try again: Popular TV Shows' })).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Try again: Popular Anime' })).toBeInTheDocument();
    expect(screen.queryByText(/invalid api key/i)).not.toBeInTheDocument();

    server.use(
      http.get('*/functions/v1/tmdb/trending/movie/day', () =>
        HttpResponse.json({ results: [{ id: 1, title: 'Test Movie' }] }),
      ),
      http.get('*/functions/v1/tmdb/genre/movie/list', () => HttpResponse.json({ genres: [] })),
    );
    await user.click(retryMovies);

    expect(await screen.findByText('Test Movie')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Try again: Trending Movies' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try again: Popular TV Shows' })).toBeInTheDocument();
  });
});
