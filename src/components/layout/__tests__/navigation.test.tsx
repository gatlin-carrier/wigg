import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import GlobalHeader from '../GlobalHeader';
import ScrollToTop from '../ScrollToTop';
import NotFound from '@/pages/NotFound';

const auth = vi.hoisted(() => ({ user: null as null | { id: string } }));
vi.mock('@/contexts/HeaderContext', () => ({ useHeader: () => ({ config: { title: 'Page' } }) }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: auth.user }) }));
vi.mock('@/components/ThemeToggle', () => ({ default: () => null }));
vi.mock('@/components/notifications/NotificationBell', () => ({ default: () => null }));

function CurrentRoute() {
  const { pathname } = useLocation();
  return <output aria-label="route">{pathname}</output>;
}

function GoTo({ to }: { to: string }) {
  const navigate = useNavigate();
  return <button onClick={() => navigate(to)}>go {to}</button>;
}

function GoBack() {
  const navigate = useNavigate();
  return <button onClick={() => navigate(-1)}>browser back</button>;
}

beforeEach(() => {
  auth.user = null;
  window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
});
afterEach(cleanup);

it('sends Back to the dashboard when the visit started on this page', () => {
  render(
    <MemoryRouter initialEntries={['/media/tmdb/1']}>
      <GlobalHeader />
      <CurrentRoute />
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByRole('button', { name: /back/i }));
  expect(screen.getByLabelText('route').textContent).toBe('/dashboard');
});

it('sends Back to the previous page inside WIGG', () => {
  render(
    <MemoryRouter initialEntries={['/search']}>
      <GlobalHeader />
      <GoTo to="/media/tmdb/1" />
      <CurrentRoute />
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'go /media/tmdb/1' }));
  fireEvent.click(screen.getByRole('button', { name: /back/i }));
  expect(screen.getByLabelText('route').textContent).toBe('/search');
});

it('gives the phone-size account buttons a name', () => {
  const { unmount } = render(
    <MemoryRouter initialEntries={['/search']}>
      <GlobalHeader />
    </MemoryRouter>,
  );
  expect(screen.getByRole('button', { name: 'Log in' })).toBeTruthy();
  unmount();
  auth.user = { id: 'u1' };
  render(
    <MemoryRouter initialEntries={['/search']}>
      <GlobalHeader />
    </MemoryRouter>,
  );
  expect(screen.getByRole('button', { name: 'Profile' })).toBeTruthy();
});

it('starts a new page at the top but leaves Back to the browser', () => {
  render(
    <MemoryRouter initialEntries={['/dashboard']}>
      <ScrollToTop />
      <GoTo to="/media/tmdb/1" />
      <GoBack />
    </MemoryRouter>,
  );
  vi.mocked(window.scrollTo).mockClear();
  fireEvent.click(screen.getByRole('button', { name: 'go /media/tmdb/1' }));
  expect(window.scrollTo).toHaveBeenCalledTimes(1);
  vi.mocked(window.scrollTo).mockClear();
  fireEvent.click(screen.getByRole('button', { name: 'browser back' }));
  expect(window.scrollTo).not.toHaveBeenCalled();
});

it('offers a way back from an unknown page', () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  render(
    <MemoryRouter initialEntries={['/nope']}>
      <Routes>
        <Route path="*" element={<><NotFound /><CurrentRoute /></>} />
      </Routes>
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByRole('link', { name: 'Go to the dashboard' }));
  expect(screen.getByLabelText('route').textContent).toBe('/dashboard');
});
