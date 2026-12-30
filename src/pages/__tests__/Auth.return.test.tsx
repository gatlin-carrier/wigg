import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { server } from '@/data/mocks/setup';
import { AuthProvider } from '@/hooks/useAuth';
import { useAuthRedirect } from '@/hooks/useAuthRedirect';
import ReturnAfterSignIn from '@/components/layout/ReturnAfterSignIn';
import { savePendingReturn } from '@/lib/authReturn';
import Auth from '../Auth';

vi.mock('@/contexts/HeaderContext', () => ({ usePageHeader: () => undefined }));

const AUTH = 'https://test.supabase.co/auth/v1';

function session() {
  return {
    access_token: 'token',
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    refresh_token: 'refresh',
    user: { id: 'user-1', aud: 'authenticated', email: 'gat@example.com', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' },
  };
}

function RatingPage() {
  const { isAuthenticated } = useAuthRedirect({ message: 'Please sign in to rate.' });
  const location = useLocation();
  const media = (location.state as { media?: { title: string } } | null)?.media;
  if (!isAuthenticated) return null;
  return <p>rating {media?.title ?? 'nothing'}</p>;
}

function TitlePage() {
  const navigate = useNavigate();
  return <button onClick={() => navigate('/add-wigg', { state: { media: { title: 'Dune' } } })}>WIGG it</button>;
}

function Back() {
  const navigate = useNavigate();
  return <button onClick={() => navigate(-1)}>browser back</button>;
}

function CurrentPath() {
  const { pathname } = useLocation();
  return <output aria-label="path">{pathname}</output>;
}

function renderApp(initial: string) {
  render(
    <MemoryRouter initialEntries={[initial]}>
      <AuthProvider>
        <ReturnAfterSignIn />
        <Routes>
          <Route path="/media/:id" element={<TitlePage />} />
          <Route path="/add-wigg" element={<RatingPage />} />
          <Route path="/auth" element={<Auth />} />
          <Route path="/dashboard" element={<p>dashboard</p>} />
        </Routes>
        <Back />
        <CurrentPath />
      </AuthProvider>
    </MemoryRouter>,
  );
  return userEvent.setup();
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  server.use(
    http.post(`${AUTH}/logout`, () => new HttpResponse(null, { status: 204 })),
    http.post(`${AUTH}/token`, () => HttpResponse.json(session())),
  );
});
afterEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});

it('brings people back to the title they were rating after an email sign-in', async () => {
  const user = renderApp('/media/1');
  await user.click(await screen.findByRole('button', { name: 'WIGG it' }));

  expect(await screen.findByText('Please sign in to rate.')).toBeInTheDocument();
  await user.type(screen.getByLabelText('Email'), 'gat@example.com');
  await user.type(screen.getByLabelText('Password'), 'secret-password');
  await user.click(screen.getByRole('button', { name: 'Sign In' }));

  expect(await screen.findByText('rating Dune')).toBeInTheDocument();

  // Back skips the sign-in form and the empty redirect step.
  await user.click(screen.getByRole('button', { name: 'browser back' }));
  expect(screen.getByLabelText('path').textContent).toBe('/media/1');
});

it('finishes the trip after an OAuth sign-in lands on the dashboard', async () => {
  savePendingReturn({ path: '/add-wigg', state: { media: { title: 'Dune' } } });
  localStorage.setItem('sb-test-auth-token', JSON.stringify(session()));
  renderApp('/dashboard');
  expect(await screen.findByText('rating Dune')).toBeInTheDocument();
});
