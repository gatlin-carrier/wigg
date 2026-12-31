import type { AuthClient } from './AuthProvider';

/** The sign-in result the screen shows: an error to read, or nothing when it worked or was cancelled. */
export interface SignInResult {
  error: string | null;
  cancelled?: boolean;
}

export type BrowserProvider = 'google' | 'github';

/** What the phone's browser sheet hands back. Matches expo-web-browser's openAuthSessionAsync. */
export type AuthSessionResult = { type: 'success'; url: string } | { type: string };

export interface BrowserSignInDeps {
  /** Opens the provider's page in a sign-in sheet and waits for it to come back to redirectTo. */
  openAuthSession: (url: string, redirectTo: string) => Promise<AuthSessionResult>;
  /** The app's own return link, such as wigg://auth-callback. */
  redirectTo: string;
}

/**
 * Google or GitHub sign-in. Supabase gives the provider's page, the phone opens it in a
 * sign-in sheet, and the sheet returns to the app's link with a one-time code (the pkce flow).
 * The app trades that code for a session, the same session wigg.app gets.
 */
export async function signInWithBrowser(
  client: AuthClient,
  provider: BrowserProvider,
  { openAuthSession, redirectTo }: BrowserSignInDeps
): Promise<SignInResult> {
  const { data, error } = await client.auth.signInWithOAuth({
    provider,
    options: { redirectTo, skipBrowserRedirect: true },
  });
  if (error || !data?.url) return { error: error?.message ?? 'Sign-in could not start. Try again.' };

  const result = await openAuthSession(data.url, redirectTo);
  if (result.type !== 'success' || !('url' in result)) return { error: null, cancelled: true };

  const params = readReturnParams(result.url);
  if (params.error) return { error: params.errorDescription ?? params.error };
  if (!params.code) return { error: 'Sign-in did not finish. Try again.' };

  const exchanged = await client.auth.exchangeCodeForSession(params.code);
  return { error: exchanged.error?.message ?? null };
}

/** Reads code and error from the return link, whether they sit after ? or #. */
export function readReturnParams(url: string): { code?: string; error?: string; errorDescription?: string } {
  const values = new URLSearchParams();
  const [beforeHash, hash = ''] = url.split('#');
  const query = beforeHash.includes('?') ? beforeHash.slice(beforeHash.indexOf('?') + 1) : '';
  for (const part of [query, hash]) {
    new URLSearchParams(part).forEach((value, key) => values.set(key, value));
  }
  return {
    code: values.get('code') ?? undefined,
    error: values.get('error') ?? undefined,
    errorDescription: values.get('error_description') ?? undefined,
  };
}

/** The parts of expo-apple-authentication this needs, so tests can pass a stand-in. */
export interface AppleCredential {
  identityToken: string | null;
  fullName?: { givenName?: string | null; familyName?: string | null } | null;
}

export interface AppleSignInDeps {
  requestCredential: () => Promise<AppleCredential>;
}

/**
 * Sign in with Apple on iPhone. Apple's own sheet returns an identity token, and Supabase
 * signs in with it directly. Apple shares the person's name only the first time, so it is
 * saved to their profile then.
 */
export async function signInWithApple(client: AuthClient, { requestCredential }: AppleSignInDeps): Promise<SignInResult> {
  let credential: AppleCredential;
  try {
    credential = await requestCredential();
  } catch (e) {
    if ((e as { code?: string })?.code === 'ERR_REQUEST_CANCELED') return { error: null, cancelled: true };
    return { error: 'Sign in with Apple did not work. Try again.' };
  }
  if (!credential.identityToken) return { error: 'Sign in with Apple did not work. Try again.' };

  const { error } = await client.auth.signInWithIdToken({ provider: 'apple', token: credential.identityToken });
  if (error) return { error: error.message };

  const givenName = credential.fullName?.givenName ?? undefined;
  const familyName = credential.fullName?.familyName ?? undefined;
  if (givenName || familyName) {
    const fullName = [givenName, familyName].filter(Boolean).join(' ');
    // A missing name never blocks sign-in, so this result is not checked.
    await client.auth.updateUser({ data: { full_name: fullName, given_name: givenName, family_name: familyName } });
  }
  return { error: null };
}
