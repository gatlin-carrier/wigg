import type { SupabaseEnv } from '@shared/supabase/config';

/**
 * The phone app's Supabase values, in the names the shared config reads.
 * Expo only fills in EXPO_PUBLIC_ values written out in full like this.
 */
export function readSupabaseEnv(): SupabaseEnv {
  return {
    VITE_SUPABASE_URL: process.env.EXPO_PUBLIC_SUPABASE_URL,
    VITE_SUPABASE_PUBLISHABLE_KEY: process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    NODE_ENV: process.env.NODE_ENV,
  };
}
