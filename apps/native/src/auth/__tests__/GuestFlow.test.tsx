import { act, cleanup, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Linking } from 'react-native';
import { router, Slot } from 'expo-router';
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

it.each(['cold', 'warm'])('reopens the pending rating after an email link on a %s launch', async launch => {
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
  const callback = '/auth-callback?code=example-code';
  if (launch === 'cold') {
    await cleanup();
    await renderRouter(routes, { initialUrl: callback });
  } else {
    await act(async () => router.push(callback));
  }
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

it.each([0, 90])('offers the same title when retrying an expired link %i minutes after leaving Rate', async minutes => {
  jest.spyOn(globalThis, 'fetch').mockImplementation(async () =>
    new Response('{}', { headers: { 'Content-Type': 'application/json' } })
  );
  await renderRouter(routes, { initialUrl: '/rate/game/119133' });
  await fireEvent.changeText(await screen.findByLabelText('Email'), 'new@example.com');
  await submitForm('Email me a sign-in link');
  await cleanup();

  jest.spyOn(Date, 'now').mockReturnValue(Date.now() + minutes * 60_000);
  await renderRouter(routes, { initialUrl: '/auth-callback?error=access_denied' });
  await fireEvent.press(await screen.findByRole('button', { name: 'Request a new link' }));
  expect(await screen.findByRole('button', { name: 'Email me a sign-in link' })).toBeTruthy();
  expect(screen).toHavePathname('/rate/game/119133');
});

it('explains an expired email link and offers another without exposing the server response', async () => {
  await renderRouter(routes, { initialUrl: '/auth-callback?error=access_denied&error_description=internal-detail' });
  expect(await screen.findByRole('alert')).toHaveTextContent(/link/i);
  expect(screen.queryByText(/internal-detail/)).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Request a new link' }));
  expect(await screen.findByRole('button', { name: 'Email me a sign-in link' })).toBeTruthy();
  expect(screen).toHavePathname('/profile');
});

it('forgets a pending title after password sign-in and sign-out on a shared phone', async () => {
  jest.spyOn(globalThis, 'fetch').mockImplementation(async input => {
    const data = String(input).includes('/token?grant_type=password')
      ? { user: { id: 'user-1', email: 'test@example.com' }, access_token: 'test', refresh_token: 'test', expires_in: 3600, token_type: 'bearer' }
      : {};
    return new Response(JSON.stringify(data), { headers: { 'Content-Type': 'application/json' } });
  });
  await renderRouter(routes, { initialUrl: '/rate/game/119133' });
  await fireEvent.changeText(await screen.findByLabelText('Email'), 'test@example.com');
  await submitForm('Email me a sign-in link');
  await cleanup();
  await renderRouter(routes, { initialUrl: '/profile' });
  await fireEvent.changeText(await screen.findByLabelText('Email'), 'test@example.com');
  await fireEvent.changeText(screen.getByLabelText('Password'), 'test-password');
  await submitForm('Sign in');
  await submitForm('Sign out');
  await cleanup();

  await renderRouter(routes, { initialUrl: '/auth-callback?error=access_denied' });
  await fireEvent.press(await screen.findByRole('button', { name: 'Request a new link' }));
  expect(await screen.findByLabelText('Email')).toBeTruthy();
  expect(screen).toHavePathname('/profile');
});

it.each(['Sign in', 'Email me a sign-in link', 'Create account'])(
  'keeps server details private and allows retry after a failed %s request', async action => {
    jest.spyOn(globalThis, 'fetch').mockImplementation(async () =>
      new Response(JSON.stringify({ message: 'internal-detail', code: 'unexpected_failure' }), {
        status: 400, headers: { 'Content-Type': 'application/json' },
      })
    );
    await renderRouter(routes, { initialUrl: '/profile' });
    await fireEvent.changeText(await screen.findByLabelText('Email'), 'guest@example.com');
    if (action === 'Create account') await submitForm(action);
    if (action !== 'Email me a sign-in link') await fireEvent.changeText(screen.getByLabelText('Password'), 'test-password');
    await submitForm(action);
    expect(await screen.findByRole('alert')).toHaveTextContent(/try again/i);
    expect(screen.queryByText(/internal-detail/)).toBeNull();
    expect(screen.getByRole('button', { name: action })).toBeEnabled();
  }
);

it.each([
  ['invalid_credentials', 400, /email or password/i],
  ['email_not_confirmed', 400, /confirm your email/i],
  ['over_request_rate_limit', 429, /wait/i],
] as const)('gives a safe next step for %s', async (code, status, advice) => {
  jest.spyOn(globalThis, 'fetch').mockImplementation(async () =>
    new Response(JSON.stringify({ message: 'internal-detail', error_code: code, code }), {
      status, headers: { 'Content-Type': 'application/json', 'X-Supabase-Api-Version': '2024-01-01' },
    })
  );
  await renderRouter(routes, { initialUrl: '/profile' });
  await fireEvent.changeText(await screen.findByLabelText('Email'), 'guest@example.com');
  await fireEvent.changeText(screen.getByLabelText('Password'), 'test-password');
  await submitForm('Sign in');
  expect(await screen.findByRole('alert')).toHaveTextContent(advice);
  expect(screen.queryByText(/internal-detail/)).toBeNull();
});

it('asks for a stronger password when signup rejects a weak one', async () => {
  jest.spyOn(globalThis, 'fetch').mockImplementation(async () =>
    new Response(JSON.stringify({ message: 'internal-detail', code: 'weak_password', weak_password: { reasons: ['length'] } }), {
      status: 422, headers: { 'Content-Type': 'application/json', 'X-Supabase-Api-Version': '2024-01-01' },
    })
  );
  await renderRouter(routes, { initialUrl: '/profile' });
  await submitForm('Create account');
  await fireEvent.changeText(await screen.findByLabelText('Email'), 'guest@example.com');
  await fireEvent.changeText(screen.getByLabelText('Password'), 'abc');
  await submitForm('Create account');
  expect(await screen.findByRole('alert')).toHaveTextContent(/stronger password/i);
  expect(screen.queryByText(/internal-detail/)).toBeNull();
});

it('blames the connection, not the details, when sign-in cannot reach the server', async () => {
  jest.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Network request failed'));
  await renderRouter(routes, { initialUrl: '/profile' });
  await fireEvent.changeText(await screen.findByLabelText('Email'), 'guest@example.com');
  await fireEvent.changeText(screen.getByLabelText('Password'), 'test-password');
  await submitForm('Sign in');
  expect(await screen.findByRole('alert')).toHaveTextContent(/check your connection/i);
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
  expect(screen.getByRole('alert')).toHaveTextContent(/already have an account\?.*sign in or request an email link/i);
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

it('retries only sign-out if the account was deleted before the connection failed', async () => {
  let offline = true;
  const request = jest.spyOn(globalThis, 'fetch').mockImplementation(async input => {
    const url = String(input);
    if (url.includes('/logout') && offline) return new Response('{}', { status: 500 });
    const data = url.includes('/token?grant_type=password')
      ? { user: { id: 'delete-user', email: 'test@example.com' }, access_token: 'test', refresh_token: 'test', expires_in: 3600, token_type: 'bearer' }
      : {};
    return new Response(JSON.stringify(data), { headers: { 'Content-Type': 'application/json' } });
  });
  await renderRouter(routes, { initialUrl: '/profile' });
  await fireEvent.changeText(await screen.findByLabelText('Email'), 'test@example.com');
  await fireEvent.changeText(screen.getByLabelText('Password'), 'test-password');
  await submitForm('Sign in');
  await submitForm('Delete account');
  await submitForm('Delete account');
  await submitForm('Yes, delete my account');
  expect(await screen.findByRole('alert')).toHaveTextContent(/account.*deleted.*sign out/i);
  expect(screen.queryByRole('button', { name: 'Yes, delete my account' })).toBeNull();
  offline = false;
  await submitForm('Sign out');
  expect(await screen.findByLabelText('Email')).toBeTruthy();
  expect(request.mock.calls.filter(([url]) => String(url).includes('/rpc/delete_my_account'))).toHaveLength(1);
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
