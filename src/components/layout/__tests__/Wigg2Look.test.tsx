import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { ThemeProvider } from 'next-themes';
import { HeaderProvider } from '@/contexts/HeaderContext';
import GlobalHeader from '../GlobalHeader';
import Wigg2ThemeSync from '../Wigg2ThemeSync';

const auth = vi.hoisted(() => ({ user: null as null | { id: string }, loading: false, signOut: async () => undefined }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => auth }));

function Where() {
  const location = useLocation();
  return <div data-testid="where">{location.pathname}</div>;
}

function renderShell(path: string) {
  return render(
    <ThemeProvider attribute="class" defaultTheme="light" storageKey="wigg-theme-test">
      <MemoryRouter initialEntries={['/elsewhere', path]} initialIndex={1}>
        <HeaderProvider>
          <Wigg2ThemeSync />
          <GlobalHeader />
          <Routes>
            <Route path="*" element={<Where />} />
          </Routes>
        </HeaderProvider>
      </MemoryRouter>
    </ThemeProvider>,
  );
}

describe('one WIGG 2.0 look across pages', () => {
  beforeEach(() => {
    window.localStorage.clear();
    auth.user = null;
  });

  afterEach(() => {
    document.documentElement.className = '';
  });

  it('gives every 2.0 page the homepage navy theme', () => {
    renderShell('/search?q=elden&ff=wigg-2-0');

    expect(document.documentElement).toHaveClass('wigg2');
  });

  it('leaves the theme alone when 2.0 is off', () => {
    renderShell('/search?q=elden&ff=-wigg-2-0');

    expect(document.documentElement).not.toHaveClass('wigg2');
  });

  it('hands the theme back after ff=-wigg-2-0', () => {
    const first = renderShell('/search?ff=wigg-2-0');
    expect(document.documentElement).toHaveClass('wigg2');
    first.unmount();

    renderShell('/search?ff=-wigg-2-0');
    expect(document.documentElement).not.toHaveClass('wigg2');
  });

  it('shows the WIGG wordmark that leads to the 2.0 homepage, without the theme switch', async () => {
    const user = userEvent.setup();
    renderShell('/search?q=elden&ff=wigg-2-0');

    expect(screen.queryByRole('button', { name: /toggle theme/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Go to dashboard' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: 'WIGG home' }));
    expect(screen.getByTestId('where')).toHaveTextContent(/^\/$/);
  });

  it('keeps the current header when 2.0 is off', () => {
    renderShell('/search?q=elden&ff=-wigg-2-0');

    expect(screen.getByRole('button', { name: 'Go to dashboard' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'WIGG home' })).not.toBeInTheDocument();
  });
});
