import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import type { WiggClient } from '@shared/supabase/createWiggClient';
import { emailRedirectTo } from './emailLink';
import {
  signInWithApple,
  signInWithBrowser,
  type AppleSignInDeps,
  type BrowserSignInDeps,
  type SignInResult,
} from './socialSignIn';

/** The part of the Supabase client sign-in needs, so tests can pass a stand-in. */
export type AuthClient = Pick<WiggClient, 'auth'>;

export type SocialProvider = 'apple' | 'google' | 'github';

/** How the phone opens Apple's sheet and the browser sheet. The app passes the real ones; tests pass stand-ins. */
export interface SocialSignInDeps {
  apple: AppleSignInDeps;
  browser: BrowserSignInDeps;
}

type AuthStatus = 'loading' | 'signedIn' | 'signedOut';

interface AuthValue {
  status: AuthStatus;
  session: Session | null;
  requestEmailLink: (email: string) => Promise<{ error: string | null }>;
  signInWithEmail: (email: string, password: string) => Promise<{ error: string | null }>;
  signUpWithEmail: (email: string, password: string) => Promise<{ error: string | null; needsConfirmation: boolean }>;
  signInWith: (provider: SocialProvider) => Promise<SignInResult>;
  signOut: () => Promise<boolean>;
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({
  client,
  social,
  children,
}: {
  client: AuthClient;
  social?: SocialSignInDeps;
  children: ReactNode;
}) {
  const [session, setSession] = useState<Session | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    client.auth.getSession().then(({ data }) => {
      if (!active) return;
      setSession(data.session);
      setLoaded(true);
    });
    const { data } = client.auth.onAuthStateChange((_event, next) => {
      setSession(next);
      setLoaded(true);
    });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, [client]);

  const value = useMemo<AuthValue>(
    () => ({
      status: !loaded ? 'loading' : session ? 'signedIn' : 'signedOut',
      session,
      requestEmailLink: async (email) => {
        const { error } = await client.auth.signInWithOtp({
          email,
          options: { emailRedirectTo, shouldCreateUser: true },
        });
        return { error: error?.message ?? null };
      },
      signInWithEmail: async (email, password) => {
        const { error } = await client.auth.signInWithPassword({ email, password });
        return { error: error?.message ?? null };
      },
      signUpWithEmail: async (email, password) => {
        const { data, error } = await client.auth.signUp({ email, password, options: { emailRedirectTo } });
        return { error: error?.message ?? null, needsConfirmation: !error && !data.session };
      },
      signInWith: async (provider) => {
        if (!social) return { error: 'This sign-in is not set up in this build.' };
        return provider === 'apple'
          ? signInWithApple(client, social.apple)
          : signInWithBrowser(client, provider, social.browser);
      },
      signOut: () => client.auth.signOut({ scope: 'local' }).then(({ error }) => !error).catch(() => false),
    }),
    [client, social, loaded, session]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
}
