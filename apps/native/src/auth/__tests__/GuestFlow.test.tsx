import { act, cleanup, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Linking } from 'react-native';
import { Slot } from 'expo-router';
import * as Root from '@/app/_layout';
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

async function submitForm(name: string) {
  await act(async () => {
    await fireEvent.press(screen.getByRole('button', { name }));
  });
}

afterEach(async () => {
  await cleanup();
  await AsyncStorage.clear();
  jest.restoreAllMocks();
});

it('opens Home and lets a guest browse Search', async () => {
  await renderRouter(routes);
  expect(await screen.findByRole('header', { name: 'When does it get good?' })).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Games' }));
  expect(screen).toHavePathname('/search');
});

it('keeps 1.0 email-only even when the website enables a social provider', async () => {
  jest.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ external: { email: true, google: true, github: false } })));
  await renderRouter(routes, { initialUrl: '/profile' });
  expect(await screen.findByRole('button', { name: 'Create account' })).toBeTruthy();
  expect(screen.queryByText('Continue with Google')).toBeNull();
  expect(screen.queryByText('Continue with GitHub')).toBeNull();
  expect(screen.queryByText('Delete account')).toBeNull();
});

it('keeps deletion inaccessible to guests even through a deep link', async () => {
  await renderRouter(routes, { initialUrl: '/delete-account' });
  expect(await screen.findByRole('header', { name: 'When does it get good?' })).toBeTruthy();
  expect(screen.queryByText('Delete account')).toBeNull();
});

it('lets a guest reach privacy, support and credited sources from Profile', async () => {
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  await renderRouter(routes, { initialUrl: '/profile' });
  await fireEvent.press(await screen.findByRole('link', { name: 'Privacy policy' }));
  expect(open).toHaveBeenCalledWith('https://wigg.app/privacy.html');
  await fireEvent.press(screen.getByRole('link', { name: 'Help and support' }));
  expect(open).toHaveBeenCalledWith('https://wigg.app/support.html');
  expect(screen.getByLabelText('TMDB')).toBeTruthy();
  expect(screen.getByText(/not endorsed or certified by TMDB/)).toBeTruthy();
});

it('lets new and returning guests request an email link without a password', async () => {
  const request = jest.spyOn(globalThis, 'fetch').mockImplementation(async () =>
    new Response('{}', { headers: { 'Content-Type': 'application/json' } })
  );
  await renderRouter(routes, { initialUrl: '/rate/game/119133' });
  await fireEvent.changeText(await screen.findByLabelText('Email'), ' new@example.com ');
  await submitForm('Email me a sign-in link');
  expect(await screen.findByText(/open the newest link on this device/i)).toBeTruthy();
  const otp = request.mock.calls.find(([url]) => String(url).includes('/auth/v1/otp'));
  expect(new URL(String(otp?.[0])).searchParams.get('redirect_to')).toBe('wigg://auth-callback');
  expect(JSON.parse(String(otp?.[1]?.body))).toMatchObject({
    email: 'new@example.com', create_user: true, code_challenge_method: 's256',
    code_challenge: expect.stringMatching(/^[A-Za-z0-9_-]{43}$/),
  });
  expect(screen.queryByText('Save')).toBeNull();
});

it('reopens the pending rating after the email link starts a fresh app session', async () => {
  const request = jest.spyOn(globalThis, 'fetch').mockImplementation(async input => {
    const url = String(input);
    const data = url.includes('fetch-game-details')
      ? { game: { name: 'Elden Ring' } }
      : url.includes('/token?grant_type=pkce')
        ? { user: { id: 'link-user' }, access_token: 'test', refresh_token: 'test', expires_in: 3600, token_type: 'bearer' }
        : url.includes('/rpc/upsert_media') ? 'media-1' : [];
    return new Response(JSON.stringify(data), { headers: { 'Content-Type': 'application/json' } });
  });
  await renderRouter(routes, { initialUrl: '/rate/game/119133' });
  await fireEvent.changeText(await screen.findByLabelText('Email'), 'new@example.com');
  await submitForm('Email me a sign-in link');
  expect(await screen.findByText(/open the newest link on this device/i)).toBeTruthy();
  await cleanup();

  await renderRouter(routes, { initialUrl: '/auth-callback?code=example-code' });
  expect(await screen.findByText('When did Elden Ring click for you?')).toBeTruthy();
  expect(screen).toHavePathname('/rate/game/119133');
  const exchanges = request.mock.calls.filter(([url]) => String(url).includes('/token?grant_type=pkce'));
  expect(exchanges).toHaveLength(1);
  expect(JSON.parse(String(exchanges[0][1]?.body))).toMatchObject({
    auth_code: 'example-code', code_verifier: expect.stringMatching(/.+/),
  });
  expect(request.mock.calls.some(([url]) => String(url).includes('/rpc/upsert_media'))).toBe(false);
  await fireEvent.press(screen.getByRole('button', { name: '1–3 hours' }));
  await submitForm('Save');
  const saved = request.mock.calls.find(([url, init]) => String(url).includes('/click_reports') && init?.method === 'POST');
  expect(JSON.parse(String(saved?.[1]?.body))).toMatchObject({ user_id: 'link-user', media_id: 'media-1', click_range: '1-3h' });
  await fireEvent.press(await screen.findByRole('button', { name: 'Back to Elden Ring' }));
  expect(screen).toHavePathname('/title/game/119133');
});

it('explains an expired email link and offers another without exposing the server response', async () => {
  await renderRouter(routes, { initialUrl: '/auth-callback?error=access_denied&error_description=internal-detail' });
  expect(await screen.findByRole('alert')).toHaveTextContent(/link/i);
  expect(screen.queryByText(/internal-detail/)).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Request a new link' }));
  expect(await screen.findByRole('button', { name: 'Email me a sign-in link' })).toBeTruthy();
  expect(screen).toHavePathname('/profile');
});

it('keeps the rating locked and directs the signup confirmation back to the app', async () => {
  const request = jest.spyOn(globalThis, 'fetch').mockImplementation(async () => {
    return new Response(JSON.stringify({ id: 'pending', email: 'new@example.com' }), {
      headers: { 'Content-Type': 'application/json' },
    });
  });
  await renderRouter(routes, { initialUrl: '/rate/game/119133' });
  await fireEvent.press(await screen.findByRole('button', { name: 'Create account' }));
  await fireEvent.changeText(screen.getByLabelText('Email'), 'new@example.com');
  await fireEvent.changeText(screen.getByLabelText('Password'), 'test-password');
  await submitForm('Create account');
  expect(await screen.findByText(/Check your email/)).toBeTruthy();
  const signup = request.mock.calls.find(([url]) => String(url).includes('/auth/v1/signup'));
  expect(new URL(String(signup?.[0])).searchParams.get('redirect_to')).toBe('wigg://auth-callback');
  expect(screen.queryByText('Save')).toBeNull();
  expect(screen.queryByText(/Continue with/)).toBeNull();
});

it('keeps Profile usable after a failed sign-out, then signs out just this device on retry', async () => {
  let offline = true;
  const request = jest.spyOn(globalThis, 'fetch').mockImplementation(async input => {
    const url = String(input);
    if (url.includes('/logout') && offline) {
      return new Response(JSON.stringify({ message: 'Service unavailable' }), { status: 500 });
    }
    const data = url.includes('/token?grant_type=password')
      ? { user: { id: 'user-1', email: 'test@example.com' }, access_token: 'test', refresh_token: 'test', expires_in: 3600, token_type: 'bearer' }
      : {};
    return new Response(JSON.stringify(data), { headers: { 'Content-Type': 'application/json' } });
  });
  await renderRouter(routes, { initialUrl: '/profile' });
  await fireEvent.changeText(await screen.findByLabelText('Email'), 'test@example.com');
  await fireEvent.changeText(screen.getByLabelText('Password'), 'test-password');
  await submitForm('Sign in');
  expect(await screen.findByText('Signed in as test@example.com')).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Privacy policy' })).toBeTruthy();
  await submitForm('Sign out');
  expect(await screen.findByRole('alert')).toHaveTextContent(/sign out/i);
  offline = false;
  await submitForm('Sign out');
  expect(await screen.findByLabelText('Email')).toBeTruthy();
  expect(screen.queryByText('Delete account')).toBeNull();
  const logout = request.mock.calls.find(([url]) => String(url).includes('/logout'));
  expect(new URL(String(logout?.[0])).searchParams.get('scope')).toBe('local');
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
  await submitForm('Create account');
  expect(await screen.findByText('When did Elden Ring click for you?')).toBeTruthy();
  expect(screen).toHavePathname('/rate/game/119133');
  expect(request.mock.calls.some(([url]) => String(url).includes('/signup'))).toBe(true);
});
