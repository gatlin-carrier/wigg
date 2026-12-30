import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { server } from '@/data/mocks/setup';
import { AuthProvider } from '@/hooks/useAuth';
import { Toaster } from '@/components/ui/toaster';
import Auth from '../Auth';

vi.mock('@/contexts/HeaderContext', () => ({ usePageHeader: () => undefined }));

const AUTH = 'https://test.supabase.co/auth/v1';

const openAuthPage = async () => {
  render(
    <MemoryRouter>
      <AuthProvider>
        <Auth />
        <Toaster />
      </AuthProvider>
    </MemoryRouter>,
  );
  await screen.findByRole('tab', { name: 'Sign In' });
  return userEvent.setup();
};

describe('Auth page', () => {
  beforeEach(() => {
    localStorage.clear();
    server.use(http.post(`${AUTH}/logout`, () => new HttpResponse(null, { status: 204 })));
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('says why a sign-in was refused', async () => {
    server.use(
      http.post(`${AUTH}/token`, () =>
        HttpResponse.json({ code: 'invalid_credentials', message: 'Invalid login credentials' }, { status: 400 }),
      ),
    );
    const user = await openAuthPage();

    await user.type(screen.getByLabelText('Email'), 'someone@example.com');
    await user.type(screen.getByLabelText('Password'), 'not-the-password');
    await user.click(screen.getByRole('button', { name: 'Sign In' }));

    expect(await screen.findByText('Sign in failed')).toBeInTheDocument();
    expect(screen.getByText('Invalid login credentials')).toBeInTheDocument();
  });

  it('registers a new account and asks for the email to be confirmed', async () => {
    const registered = vi.fn();
    server.use(
      http.post(`${AUTH}/signup`, async ({ request }) => {
        registered(await request.json());
        return HttpResponse.json({ id: 'user-1', email: 'new@example.com', identities: [] });
      }),
    );
    const user = await openAuthPage();

    await user.click(screen.getByRole('tab', { name: 'Sign Up' }));
    await user.type(await screen.findByLabelText(/Username/), 'newcomer');
    await user.type(screen.getByLabelText('Email'), 'new@example.com');
    await user.type(screen.getByLabelText('Password'), 'a-long-password');
    await user.click(screen.getByRole('button', { name: 'Create Account' }));

    expect(await screen.findByText('Check your email')).toBeInTheDocument();
    expect(registered).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'new@example.com',
        data: expect.objectContaining({ username: 'newcomer' }),
      }),
    );
  });
});
