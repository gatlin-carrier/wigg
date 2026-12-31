import { describe, expect, it, vi } from 'vitest';
import { deleteMyAccount, type DeleteAccountClient } from '../deleteAccount';

function fakeClient(rpcError: { message: string } | null) {
  const rpc = vi.fn(async () => ({ data: null, error: rpcError }));
  const signOut = vi.fn(async () => ({ error: null }));
  return { client: { rpc, auth: { signOut } } as unknown as DeleteAccountClient, rpc, signOut };
}

describe('deleteMyAccount', () => {
  it('deletes the account on the server, then clears the session on this device', async () => {
    const { client, rpc, signOut } = fakeClient(null);

    const result = await deleteMyAccount(client);

    expect(rpc).toHaveBeenCalledWith('delete_my_account');
    expect(signOut).toHaveBeenCalledWith({ scope: 'local' });
    expect(result).toEqual({ error: null });
  });

  it('keeps the person signed in and says why when the delete fails', async () => {
    const { client, signOut } = fakeClient({ message: 'Sign in to delete your account.' });

    const result = await deleteMyAccount(client);

    expect(result.error).toBe('Sign in to delete your account.');
    expect(signOut).not.toHaveBeenCalled();
  });
});
