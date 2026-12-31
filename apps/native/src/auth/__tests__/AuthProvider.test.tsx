import { act, render, screen, waitFor } from '@testing-library/react-native';
import { Text } from 'react-native';
import type { Session } from '@supabase/supabase-js';
import { AuthProvider, useAuth, type AuthClient } from '../AuthProvider';

const session = { user: { id: 'user-1', email: 'gat@example.com' } } as unknown as Session;

function fakeClient(initial: Session | null) {
  let listener: ((event: string, s: Session | null) => void) | undefined;
  const client = {
    auth: {
      getSession: jest.fn(async () => ({ data: { session: initial }, error: null })),
      onAuthStateChange: jest.fn((cb: (event: string, s: Session | null) => void) => {
        listener = cb;
        return { data: { subscription: { unsubscribe: jest.fn() } } };
      }),
      signInWithPassword: jest.fn(async () => ({ data: { session, user: session.user }, error: null })),
      signOut: jest.fn(async () => ({ error: null })),
    },
  };
  return { client: client as unknown as AuthClient, raw: client, emit: (s: Session | null) => listener?.('SIGNED_IN', s) };
}

function Probe() {
  const { status, session: current } = useAuth();
  return <Text>{status === 'signedIn' ? `in as ${current?.user.email}` : status}</Text>;
}

describe('AuthProvider', () => {
  it('reads a saved session when the app opens', async () => {
    const { client } = fakeClient(session);
    await render(
      <AuthProvider client={client}>
        <Probe />
      </AuthProvider>
    );

    expect(await screen.findByText('in as gat@example.com')).toBeTruthy();
  });

  it('follows sign-ins that happen later', async () => {
    const { client, emit } = fakeClient(null);
    await render(
      <AuthProvider client={client}>
        <Probe />
      </AuthProvider>
    );
    expect(await screen.findByText('signedOut')).toBeTruthy();

    await act(async () => emit(session));

    await waitFor(() => expect(screen.getByText('in as gat@example.com')).toBeTruthy());
  });
});
