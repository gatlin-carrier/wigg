import { describe, it, expect, beforeEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';
import Index from '@/pages/Index';
import GlobalHeader from '@/components/layout/GlobalHeader';
import { AuthProvider } from '@/hooks/useAuth';
import { OnboardingProvider } from '@/contexts/OnboardingContext';
import { HeaderProvider } from '@/contexts/HeaderContext';

function LocationProbe() {
  const location = useLocation();
  return <div data-testid="location-probe">{location.pathname + location.search}</div>;
}

function renderHome(initialEntry = '/') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <AuthProvider>
        <OnboardingProvider>
          <HeaderProvider>
            <Routes>
              <Route path="/" element={<Index />} />
              <Route
                path="/search"
                element={
                  <>
                    <GlobalHeader />
                    <LocationProbe />
                  </>
                }
              />
              <Route path="*" element={<LocationProbe />} />
            </Routes>
          </HeaderProvider>
        </OnboardingProvider>
      </AuthProvider>
    </MemoryRouter>,
  );
}

describe('2.0 homepage', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('keeps the legacy landing experience when the 2.0 flag is off', () => {
    renderHome('/?ff=-wigg-2-0');

    expect(
      screen.getByRole('button', { name: /Explore Dashboard/i }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: 'Games' }),
    ).not.toBeInTheDocument();
  });

  it('shows the search-first homepage instead of Explore Dashboard when the 2.0 flag is enabled', () => {
    renderHome('/?ff=wigg-2-0');

    expect(
      screen.getByRole('heading', { level: 1, name: 'When does it get good?' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('searchbox', { name: /search for a title/i }),
    ).toBeInTheDocument();
    for (const label of ['Games', 'TV', 'Movies', 'Books']) {
      expect(screen.getByRole('link', { name: label })).toBeInTheDocument();
    }
    expect(
      screen.queryByRole('button', { name: /Explore Dashboard/i }),
    ).not.toBeInTheDocument();
  });

  it('navigates to search results with the exact query in the URL when submitted', async () => {
    const user = userEvent.setup();
    renderHome('/?ff=wigg-2-0');

    await user.type(
      screen.getByRole('searchbox', { name: /search for a title/i }),
      'Grand Theft Auto V: Story Mode',
    );
    await user.click(screen.getByRole('button', { name: 'Search' }));

    const probe = screen.getByTestId('location-probe').textContent ?? '';
    const [pathname, search = ''] = probe.split('?');
    expect(pathname).toBe('/search');
    expect(new URLSearchParams(search).get('q')).toBe('Grand Theft Auto V: Story Mode');
  });

  it('preserves the exact query in the results search field after navigation', async () => {
    const user = userEvent.setup();
    const exactQuery = "Marvel's Spider-Man 2: New Game+";
    renderHome('/?ff=wigg-2-0');

    await user.type(
      screen.getByRole('searchbox', { name: /search for a title/i }),
      exactQuery,
    );
    await user.click(screen.getByRole('button', { name: 'Search' }));

    expect(screen.getByTestId('location-probe').textContent?.startsWith('/search?')).toBe(true);
    const resultsFields = screen.getAllByLabelText(
      'Search the WIGG catalog',
    ) as HTMLInputElement[];
    expect(resultsFields.length).toBeGreaterThan(0);
    for (const field of resultsFields) {
      expect(field.value).toBe(exactQuery);
    }
  });

  it.each([
    ['Games', 'games'],
    ['TV', 'tv'],
    ['Movies', 'movies'],
    ['Books', 'books'],
  ])('navigates to the %s category results when its shortcut is clicked', async (label, expectedType) => {
    const user = userEvent.setup();
    renderHome('/?ff=wigg-2-0');

    await user.click(screen.getByRole('link', { name: label }));

    const probe = screen.getByTestId('location-probe').textContent ?? '';
    const [pathname, search = ''] = probe.split('?');
    expect(pathname).toBe('/search');
    expect(new URLSearchParams(search).get('type')).toBe(expectedType);
  });

  it('shows a dismissible contextual tip on first use without a blocking tour dialog', async () => {
    const user = userEvent.setup();
    renderHome('/?ff=wigg-2-0');

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(
      screen.getByRole('complementary', { name: /tip/i }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /dismiss tip/i }));

    expect(
      screen.queryByRole('complementary', { name: /tip/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('searchbox', { name: /search for a title/i }),
    ).toBeEnabled();
  });

  it('does not show a dismissed hint again on a repeat visit', async () => {
    const user = userEvent.setup();
    const firstVisit = renderHome('/?ff=wigg-2-0');

    await user.click(screen.getByRole('button', { name: /dismiss tip/i }));
    expect(
      screen.queryByRole('complementary', { name: /tip/i }),
    ).not.toBeInTheDocument();
    firstVisit.unmount();

    renderHome('/?ff=wigg-2-0');
    expect(
      screen.queryByRole('complementary', { name: /tip/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('searchbox', { name: /search for a title/i }),
    ).toBeInTheDocument();
  });

  it('renders no fabricated counts, placeholder numbers, or sample-data labels', () => {
    renderHome('/?ff=wigg-2-0');

    const shortcuts = screen.getByRole('navigation', {
      name: 'Browse by category',
    });
    expect(shortcuts).not.toHaveTextContent(/\d/);
    expect(screen.queryByText(/No WIGGs yet/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/sample data/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Trending/i)).not.toBeInTheDocument();
  });

  it('focuses title search with / without inserting a slash, and lets / type once focused', async () => {
    const user = userEvent.setup();
    renderHome('/?ff=wigg-2-0');

    const search = screen.getByRole('searchbox', { name: /search for a title/i });
    expect(search).not.toHaveFocus();

    await user.keyboard('/');

    expect(search).toHaveFocus();
    expect(search).toHaveValue('');

    await user.keyboard('/');
    expect(search).toHaveValue('/');
  });

  it('does not hijack modified or non-slash key presses', () => {
    renderHome('/?ff=wigg-2-0');

    const search = screen.getByRole('searchbox', { name: /search for a title/i });
    fireEvent.keyDown(document.body, { key: '/', metaKey: true });
    expect(search).not.toHaveFocus();

    fireEvent.keyDown(document.body, { key: '/', ctrlKey: true });
    expect(search).not.toHaveFocus();

    fireEvent.keyDown(document.body, { key: 'a' });
    expect(search).not.toHaveFocus();
  });

  it('carries ff=wigg-2-0 through homepage search submission', async () => {
    const user = userEvent.setup();
    renderHome('/?ff=wigg-2-0');

    await user.type(screen.getByRole('searchbox', { name: /search for a title/i }), 'Elden Ring');
    await user.click(screen.getByRole('button', { name: 'Search' }));

    const probe = screen.getByTestId('location-probe').textContent ?? '';
    const [pathname, search = ''] = probe.split('?');
    expect(pathname).toBe('/search');
    expect(new URLSearchParams(search).get('q')).toBe('Elden Ring');
    expect(new URLSearchParams(search).get('ff')).toBe('wigg-2-0');
  });

  it('carries ff=wigg-2-0 through category shortcut links', async () => {
    const user = userEvent.setup();
    renderHome('/?ff=wigg-2-0');

    await user.click(screen.getByRole('link', { name: 'Games' }));

    const probe = screen.getByTestId('location-probe').textContent ?? '';
    const [pathname, search = ''] = probe.split('?');
    expect(pathname).toBe('/search');
    expect(new URLSearchParams(search).get('type')).toBe('games');
    expect(new URLSearchParams(search).get('ff')).toBe('wigg-2-0');
  });

  it('offers a way to log in on the 2.0 homepage instead of a theme switch that does nothing there', () => {
    renderHome('/?ff=wigg-2-0');

    expect(screen.queryByRole('button', { name: /toggle theme/i })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Log in' })).toHaveAttribute('href', '/auth');
  });
});
