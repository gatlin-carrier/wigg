import type { WiggClient } from '../supabase/createWiggClient';

/** The part of the Supabase client account deletion needs, so tests can pass a stand-in. */
export type DeleteAccountClient = Pick<WiggClient, 'rpc' | 'auth'>;

/**
 * Deletes the signed-in person's account and all their WIGG data (the database
 * function cascades to every table that holds it), then clears the saved session
 * on this device. The account is already gone on the server, so the sign-out only
 * needs to be local.
 */
export async function deleteMyAccount(client: DeleteAccountClient): Promise<{ error: string | null; signOutFailed?: boolean }> {
  const { error } = await client.rpc('delete_my_account');
  if (error) return { error: error.message || 'Your account could not be deleted. Try again.' };

  // The deletion already succeeded. A failed logout must never prompt a second deletion.
  try {
    const result = await client.auth.signOut({ scope: 'local' });
    if (result.error) return { error: null, signOutFailed: true };
  } catch {
    return { error: null, signOutFailed: true };
  }
  return { error: null };
}
