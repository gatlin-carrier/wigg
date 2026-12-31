import { beforeAll, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router-dom';
import Dashboard from '../Dashboard';

beforeAll(() => {
  (globalThis as { IntersectionObserver?: unknown }).IntersectionObserver = class { observe() {} disconnect() {} unobserve() {} };
});

vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: null }) }));
vi.mock('@/contexts/HeaderContext', () => ({ usePageHeader: vi.fn() }));
vi.mock('@/hooks/use-mobile', () => ({ useIsMobile: () => false }));
vi.mock('@/contexts/OnboardingContext', () => ({ useOnboarding: () => ({ isActive: false }) }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {} }));
vi.mock('@/components/tmdb/TmdbPopular', () => ({ default: () => null }));
vi.mock('@/components/tmdb/TmdbPopularTv', () => ({ default: () => null }));
vi.mock('@/components/tmdb/TmdbAnime', () => ({ default: () => null }));
vi.mock('@/components/anilist/AnilistManga', () => ({ default: () => null }));
vi.mock('@/components/anilist/AnilistWebtoons', () => ({ default: () => null }));
vi.mock('@/components/GameRecommendations', () => ({ GameRecommendations: () => null }));
vi.mock('@/components/BookRecommendations', () => ({ BookRecommendations: () => null }));
vi.mock('@/components/podcast/PodcastTrending', () => ({ default: () => null }));
vi.mock('@/components/WiggPointForm', () => ({ WiggPointForm: () => <div>wigg form</div> }));
vi.mock('@/components/onboarding/OnboardingFlow', () => ({ default: () => null }));
vi.mock('../Feed', () => ({
  default: ({ embedded }: { embedded?: boolean }) => <div>feed list {embedded ? 'inside dashboard' : 'own page'}</div>,
}));

function CurrentSearch() {
  const { search } = useLocation();
  return <output aria-label="search">{search}</output>;
}

function renderAt(url: string) {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <Dashboard />
      <CurrentSearch />
    </MemoryRouter>,
  );
}

it('opens the tab named in the address', () => {
  renderAt('/dashboard?tab=feed&ff=-wigg-2-0');
  expect(screen.getByRole('tab', { name: 'Feed' }).getAttribute('aria-selected')).toBe('true');
  expect(screen.getByText('feed list inside dashboard')).toBeTruthy();
});

it('falls back to Browse for a missing or unknown tab', () => {
  renderAt('/dashboard?tab=nonsense');
  expect(screen.getByRole('tab', { name: /Browse/ }).getAttribute('aria-selected')).toBe('true');
});

it('writes the chosen tab into the address so Back and refresh keep it', async () => {
  renderAt('/dashboard');
  await userEvent.click(screen.getByRole('tab', { name: /Add WIGG/ }));
  expect(screen.getByLabelText('search').textContent).toBe('?tab=add');
  await userEvent.click(screen.getByRole('tab', { name: /Browse/ }));
  expect(screen.getByLabelText('search').textContent).toBe('');
});
