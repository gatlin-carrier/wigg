import { readReturnParams, signInWithApple, signInWithBrowser } from '../socialSignIn';
import type { AuthClient } from '../AuthProvider';

function fakeAuth(overrides: Record<string, unknown> = {}) {
  const auth = {
    signInWithOAuth: jest.fn(async () => ({ data: { provider: 'github', url: 'https://wigg.supabase.co/auth/v1/authorize?provider=github' }, error: null })),
    exchangeCodeForSession: jest.fn(async () => ({ data: {}, error: null })),
    signInWithIdToken: jest.fn(async () => ({ data: {}, error: null })),
    updateUser: jest.fn(async () => ({ data: {}, error: null })),
    ...overrides,
  };
  return { client: { auth } as unknown as AuthClient, auth };
}

const redirectTo = 'wigg://auth-callback';

describe('signInWithBrowser', () => {
  it("opens the provider's page in a sign-in sheet and trades the returned code for a session", async () => {
    const { client, auth } = fakeAuth();
    const openAuthSession = jest.fn(async () => ({ type: 'success', url: 'wigg://auth-callback?code=abc123' }));

    const result = await signInWithBrowser(client, 'github', { openAuthSession, redirectTo });

    expect(auth.signInWithOAuth).toHaveBeenCalledWith({
      provider: 'github',
      options: { redirectTo, skipBrowserRedirect: true },
    });
    expect(openAuthSession).toHaveBeenCalledWith('https://wigg.supabase.co/auth/v1/authorize?provider=github', redirectTo);
    expect(auth.exchangeCodeForSession).toHaveBeenCalledWith('abc123');
    expect(result).toEqual({ error: null });
  });

  it('treats closing the sheet as a cancel, not an error', async () => {
    const { client, auth } = fakeAuth();
    const result = await signInWithBrowser(client, 'google', {
      openAuthSession: async () => ({ type: 'cancel' }),
      redirectTo,
    });

    expect(result).toEqual({ error: null, cancelled: true });
    expect(auth.exchangeCodeForSession).not.toHaveBeenCalled();
  });

  it("shows the provider's reason when it sends an error back", async () => {
    const { client } = fakeAuth();
    const result = await signInWithBrowser(client, 'google', {
      openAuthSession: async () => ({
        type: 'success',
        url: 'wigg://auth-callback#error=access_denied&error_description=Signups+not+allowed',
      }),
      redirectTo,
    });

    expect(result.error).toBe('Signups not allowed');
  });

  it('shows why Supabase could not start the sign-in', async () => {
    const { client } = fakeAuth({
      signInWithOAuth: jest.fn(async () => ({ data: { provider: 'google', url: null }, error: { message: 'Provider is not enabled' } })),
    });
    const openAuthSession = jest.fn();

    const result = await signInWithBrowser(client, 'google', { openAuthSession, redirectTo });

    expect(result.error).toBe('Provider is not enabled');
    expect(openAuthSession).not.toHaveBeenCalled();
  });
});

describe('readReturnParams', () => {
  it('reads the code and errors after ? or #', () => {
    expect(readReturnParams('wigg://auth-callback?code=x1')).toEqual({ code: 'x1', error: undefined, errorDescription: undefined });
    expect(readReturnParams('exp://192.168.1.2:8081/--/auth-callback#error=server_error')).toMatchObject({ error: 'server_error' });
  });
});

describe('signInWithApple', () => {
  it("signs in to Supabase with Apple's identity token and saves the name Apple shares the first time", async () => {
    const { client, auth } = fakeAuth();

    const result = await signInWithApple(client, {
      requestCredential: async () => ({ identityToken: 'apple-token', fullName: { givenName: 'Gat', familyName: 'Carrier' } }),
    });

    expect(auth.signInWithIdToken).toHaveBeenCalledWith({ provider: 'apple', token: 'apple-token' });
    expect(auth.updateUser).toHaveBeenCalledWith({
      data: { full_name: 'Gat Carrier', given_name: 'Gat', family_name: 'Carrier' },
    });
    expect(result).toEqual({ error: null });
  });

  it("leaves the profile alone when Apple doesn't share a name (every sign-in after the first)", async () => {
    const { client, auth } = fakeAuth();
    await signInWithApple(client, { requestCredential: async () => ({ identityToken: 'apple-token', fullName: null }) });
    expect(auth.updateUser).not.toHaveBeenCalled();
  });

  it("treats closing Apple's sheet as a cancel", async () => {
    const { client, auth } = fakeAuth();
    const result = await signInWithApple(client, {
      requestCredential: async () => {
        throw Object.assign(new Error('canceled'), { code: 'ERR_REQUEST_CANCELED' });
      },
    });
    expect(result).toEqual({ error: null, cancelled: true });
    expect(auth.signInWithIdToken).not.toHaveBeenCalled();
  });

  it("shows Supabase's reason when it turns the Apple token down", async () => {
    const { client } = fakeAuth({
      signInWithIdToken: jest.fn(async () => ({ data: {}, error: { message: 'Unacceptable audience in id_token' } })),
    });
    const result = await signInWithApple(client, { requestCredential: async () => ({ identityToken: 'apple-token' }) });
    expect(result.error).toBe('Unacceptable audience in id_token');
  });
});
