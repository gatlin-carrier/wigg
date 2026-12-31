import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from './database.types';

/**
 * Where the sign-in session is kept. The website passes localStorage;
 * the phone app passes its own storage (AsyncStorage). Both shapes fit.
 */
export interface SessionStorage {
  getItem: (key: string) => string | null | Promise<string | null>;
  setItem: (key: string, value: string) => void | Promise<void>;
  removeItem: (key: string) => void | Promise<void>;
}

export interface WiggClientOptions {
  url: string;
  anonKey: string;
  storage: SessionStorage;
  /**
   * Read a sign-in result from the page address after Google or GitHub.
   * True on the web; the phone app handles its own return link, so false there.
   */
  detectSessionInUrl?: boolean;
}

export type WiggClient = SupabaseClient<Database>;

export function createWiggClient({
  url,
  anonKey,
  storage,
  detectSessionInUrl = true,
}: WiggClientOptions): WiggClient {
  return createClient<Database>(url, anonKey, {
    auth: {
      storage,
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl,
    },
  });
}
