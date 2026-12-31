import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { server } from '@/data/mocks/setup';
import { AuthProvider } from '@/hooks/useAuth';
import AuthRoute from '../auth/AuthRoute';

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

function Landing({ label }: { label: string }) {
  const location = useLocation();
  const media = (location.state as { media?: { title?: string } } | null)?.media;
  return <p>{`${label}${media?.title ? `: ${media.title}` : ''}`}</p>;
}

function renderAuth(path: string, state?: unknown) {
  const [pathname, search = ''] = path.split('?');
  render(
    <MemoryRouter initialEntries={[{ pathname, search: search ? `?${search}` : '', state }]}>
      <AuthProvider>
        <Routes>
          <Route path="/auth" element={<AuthRoute />} />
          <Route path="/add-wigg" element={<Landing label="rating" />} />
          <Route path="/dashboard" element={<Landing label="dashboard" />} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  );
  return userEvent.setup();
}

describe('2.0 sign-in page (/auth behind wigg-2-0)', () => {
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

  it('shows why sign-in was asked for, the Google and GitHub buttons, and the email form', async () => {
    renderAuth('/auth?ff=wigg-2-0&message=Sign+in+to+save+your+answer.&returnTo=%2Fadd-wigg');

    expect(await screen.findByRole('heading', { level: 1, name: 'Sign in to WIGG' })).toBeInTheDocument();
    expect(screen.getByText('Sign in to save your answer.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Continue with Google/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Continue with GitHub/ })).toBeInTheDocument();
    const modes = screen.getByRole('radiogroup', { name: 'Sign in or create an account' });
    expect(within(modes).getByRole('radio', { name: 'Sign in' })).toBeChecked();
    expect(screen.getByLabelText('Email')).toBeInTheDocument();
    expect(screen.getByLabelText('Password')).toBeInTheDocument();
  });

  it('returns to the title being rated after an email sign-in', async () => {
    const user = renderAuth('/auth?ff=wigg-2-0&returnTo=%2Fadd-wigg', { returnState: { media: { title: 'Dune' } } });

    await user.type(await screen.findByLabelText('Email'), 'gat@example.com');
    await user.type(screen.getByLabelText('Password'), 'secret-password');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByText('rating: Dune')).toBeInTheDocument();
  });

  it('says what went wrong on the page when sign-in fails', async () => {
    server.use(
      http.post(`${AUTH}/token`, () =>
        HttpResponse.json({ error: 'invalid_grant', error_description: 'Invalid login credentials' }, { status: 400 }),
      ),
    );
    const user = renderAuth('/auth?ff=wigg-2-0');

    await user.type(await screen.findByLabelText('Email'), 'gat@example.com');
    await user.type(screen.getByLabelText('Password'), 'wrong');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/couldn.t sign you in/i);
    expect(alert).toHaveTextContent('Invalid login credentials');
  });

  it('creates an account and says to check email', async () => {
    let signUpBody: Record<string, unknown> | undefined;
    server.use(
      http.post(`${AUTH}/signup`, async ({ request }) => {
        signUpBody = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({ id: 'user-2', aud: 'authenticated', email: 'new@example.com', user_metadata: {}, app_metadata: {}, created_at: '2026-12-31T00:00:00Z' });
      }),
    );
    const user = renderAuth('/auth?ff=wigg-2-0');

    await user.click(await screen.findByRole('radio', { name: 'Create account' }));
    await user.type(screen.getByLabelText('Username (optional)'), 'gat');
    await user.type(screen.getByLabelText('Email'), 'new@example.com');
    await user.type(screen.getByLabelText('Password'), 'long-enough-password');
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    expect(await screen.findByRole('heading', { name: 'Check your email' })).toBeInTheDocument();
    expect(screen.getByText(/new@example.com/)).toBeInTheDocument();
    expect(signUpBody).toMatchObject({ email: 'new@example.com', data: { username: 'gat' } });
  });

  it('keeps the current page when 2.0 is off', async () => {
    renderAuth('/auth?ff=-wigg-2-0');

    expect(await screen.findByRole('button', { name: 'Sign In' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 1, name: 'Sign in to WIGG' })).not.toBeInTheDocument();
  });
});
