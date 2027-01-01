import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { Slot } from 'expo-router';
import Root from '@/app/_layout';
import Home from '@/app/(tabs)/index';
import Search from '@/app/(tabs)/search';
import Profile from '@/app/(tabs)/profile';
import Title from '@/app/title/[kind]/[id]';
import Rate from '@/app/rate/[kind]/[id]';
import SignIn from '@/app/sign-in';
import DeleteAccount from '@/app/delete-account';
import Callback from '@/app/auth-callback';

// Supabase captures fetch while constructing the client, before each test installs its HTTP fixture.
jest.mock('@supabase/supabase-js', () => {
  const sdk = jest.requireActual('@supabase/supabase-js');
  return {
    ...sdk,
    createClient: (url: string, key: string, options: object) =>
      sdk.createClient(url, key, { ...options, global: { fetch: (...args: Parameters<typeof fetch>) => fetch(...args) } }),
  };
});

const routes = {
  _layout: Root,
  '(tabs)/_layout': Slot,
  '(tabs)/index': Home,
  '(tabs)/search': Search,
  '(tabs)/profile': Profile,
  'title/[kind]/[id]': Title,
  'rate/[kind]/[id]': Rate,
  'delete-account': DeleteAccount,
  'auth-callback': Callback,
  'sign-in': SignIn,
};

afterEach(() => {
  jest.restoreAllMocks();
});

it('opens Home and lets a guest browse Search', async () => {
  await renderRouter(routes);
  expect(await screen.findByText('When does it get good?')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Games' }));
  expect(screen).toHavePathname('/search');
});

it('keeps disabled social providers off the guest Profile', async () => {
  jest.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ external: { email: true, google: true, github: false } })));
  await renderRouter(routes, { initialUrl: '/profile' });
  expect(await screen.findByRole('button', { name: 'Create account' })).toBeTruthy();
  expect(await screen.findByText('Continue with Google')).toBeTruthy();
  expect(screen.queryByText('Continue with GitHub')).toBeNull();
  expect(screen.queryByText('Delete account')).toBeNull();
});

it('keeps deletion inaccessible to guests even through a deep link', async () => {
  await renderRouter(routes, { initialUrl: '/delete-account' });
  expect(await screen.findByText('When does it get good?')).toBeTruthy();
  expect(screen.queryByText('Delete account')).toBeNull();
});

it('keeps the rating locked while awaiting email confirmation and settings are offline', async () => {
  jest.spyOn(globalThis, 'fetch').mockImplementation(async input => {
    if (String(input).includes('/auth/v1/settings')) throw new Error('offline');
    return new Response(JSON.stringify({ id: 'pending', email: 'new@example.com' }), {
      headers: { 'Content-Type': 'application/json' },
    });
  });
  await renderRouter(routes, { initialUrl: '/rate/game/119133' });
  await fireEvent.press(await screen.findByRole('button', { name: 'Create account' }));
  await fireEvent.changeText(screen.getByLabelText('Email'), 'new@example.com');
  await fireEvent.changeText(screen.getByLabelText('Password'), 'test-password');
  await fireEvent.press(screen.getByRole('button', { name: 'Create account' }));
  expect(await screen.findByText(/Check your email/)).toBeTruthy();
  expect(screen.queryByText('Save')).toBeNull();
  expect(screen.queryByText(/Continue with/)).toBeNull();
});

it('resumes the same rating after signup returns a session', async () => {
  const request = jest.spyOn(globalThis, 'fetch').mockImplementation(async input => {
    const url = String(input);
    const data = url.includes('fetch-game-details')
      ? { game: { name: 'Elden Ring' } }
      : url.includes('/signup')
        ? { user: { id: 'test-user' }, access_token: 'test', refresh_token: 'test', expires_in: 3600, token_type: 'bearer' }
        : [];
    return new Response(JSON.stringify(data), { headers: { 'Content-Type': 'application/json' } });
  });
  await renderRouter(routes, { initialUrl: '/title/game/119133' });
  await fireEvent.press(await screen.findByRole('button', { name: 'When did it click for you?' }));
  expect(screen.queryByText('Save')).toBeNull();
  await fireEvent.press(await screen.findByRole('button', { name: 'Create account' }));
  await fireEvent.changeText(screen.getByLabelText('Email'), 'new@example.com');
  await fireEvent.changeText(screen.getByLabelText('Password'), 'test-password');
  await fireEvent.press(screen.getByRole('button', { name: 'Create account' }));
  expect(await screen.findByText('When did Elden Ring click for you?')).toBeTruthy();
  expect(screen).toHavePathname('/rate/game/119133');
  expect(request.mock.calls.some(([url]) => String(url).includes('/signup'))).toBe(true);
});
