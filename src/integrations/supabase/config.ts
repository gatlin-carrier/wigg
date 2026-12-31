import { resolveSupabaseConfig, type SupabaseConfig } from '@shared/supabase/config';

// The website reads its values from Vite; the phone app passes its own.
const env = import.meta.env as Record<string, string | boolean | undefined>;
export const resolvedSupabaseEnv = env;

export const supabaseConfig: SupabaseConfig = resolveSupabaseConfig(env, {
  hostname: typeof window === 'undefined' ? undefined : window.location.hostname || undefined,
  warn: (message) => console.warn(message),
});

export type { SupabaseConfig };
