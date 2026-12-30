import { describe, it, expect, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Index from '@/pages/Index';
import Dashboard from '@/pages/Dashboard';

vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ user: null }),
}));

vi.mock('@/contexts/HeaderContext', () => ({
  usePageHeader: vi.fn(),
}));

// Onboarding shows the dashboard's placeholder, so no media rows load here
vi.mock('@/contexts/OnboardingContext', () => ({
  useOnboarding: () => ({ isActive: true }),
}));

vi.mock('@/components/onboarding/OnboardingFlow', () => ({
  default: () => null,
}));

describe('TMDB credit', () => {
  it.each([
    ['home page', <Index />],
    ['dashboard', <Dashboard />],
  ])('shows the notice, logo and link that TMDB requires on the %s', (_page, page) => {
    render(<MemoryRouter>{page}</MemoryRouter>);

    const credits = within(screen.getByRole('region', { name: 'Credits' }));
    expect(
      credits.getByText('This product uses the TMDB API but is not endorsed or certified by TMDB.'),
    ).toBeInTheDocument();
    expect(credits.getByRole('img', { name: 'TMDB' })).toBeInTheDocument();
    expect(credits.getByRole('link', { name: 'TMDB' })).toHaveAttribute('href', 'https://www.themoviedb.org');
  });
});
