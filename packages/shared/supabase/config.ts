/**
 * Works out which Supabase project to talk to, from plain values.
 *
 * Shared by the website and the phone app, so it reads nothing from the
 * browser or from Vite itself: each app passes in its own environment
 * values and, on the web, the page's hostname.
 */

export interface SupabaseConfig {
  url: string;
  anonKey: string;
  isPreview: boolean;
  source: 'preview' | 'standard' | 'fallback';
}

export type SupabaseEnv = Record<string, string | boolean | undefined>;

export interface ResolveOptions {
  /** The page's hostname on the web. Leave out on a phone. */
  hostname?: string;
  /** Called when the app falls back to test values outside production and tests. */
  warn?: (message: string) => void;
}

export const DEFAULT_SUPABASE_URL = 'https://test.supabase.co';
export const DEFAULT_SUPABASE_ANON_KEY = 'sb_test_anon_key';

const normalizeFlag = (value: string | boolean | undefined) => {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') return value.toLowerCase() === 'true';
  return false;
};

const asString = (value: string | boolean | undefined) =>
  typeof value === 'string' && value !== '' ? value : undefined;

const isPreview = (env: SupabaseEnv, hostname?: string) => {
  if (normalizeFlag(env.VITE_SUPABASE_FORCE_PREVIEW)) return true;

  const vercelEnv = asString(env.VITE_VERCEL_ENV) ?? asString(env.VERCEL_ENV);
  if (vercelEnv && vercelEnv.toLowerCase() === 'preview') return true;

  if (!hostname) return false;
  return hostname.includes('.vercel.app') || hostname.startsWith('preview-');
};

export function resolveSupabaseConfig(env: SupabaseEnv, options: ResolveOptions = {}): SupabaseConfig {
  const usePreview = isPreview(env, options.hostname);

  const previewUrl = asString(env.VITE_SUPABASE_URL_PREVIEW);
  const standardUrl = asString(env.VITE_SUPABASE_URL);
  const previewKey = asString(env.VITE_SUPABASE_PUBLISHABLE_KEY_PREVIEW);
  const standardKey = asString(env.VITE_SUPABASE_PUBLISHABLE_KEY);
  const anonKey = asString(env.VITE_SUPABASE_ANON_KEY);

  const url = usePreview ? previewUrl ?? standardUrl : standardUrl ?? previewUrl;
  const key = (usePreview ? previewKey ?? standardKey : standardKey ?? previewKey) ?? anonKey;

  const isProduction = env.NODE_ENV === 'production' || env.VITE_VERCEL_ENV === 'production';
  const isTestEnv = env.NODE_ENV === 'test';

  if (!url || !key) {
    if (isProduction) {
      throw new Error(
        'Missing required Supabase environment variables: VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY must be set in production'
      );
    }
    if (!isTestEnv) {
      options.warn?.(
        'Missing Supabase environment variables, falling back to test defaults. This should only happen in development.'
      );
    }
  }

  const finalUrl = url ?? DEFAULT_SUPABASE_URL;
  const finalKey = key ?? DEFAULT_SUPABASE_ANON_KEY;

  const source: SupabaseConfig['source'] =
    finalUrl === DEFAULT_SUPABASE_URL || finalKey === DEFAULT_SUPABASE_ANON_KEY
      ? 'fallback'
      : usePreview && previewUrl
        ? 'preview'
        : 'standard';

  return { url: finalUrl, anonKey: finalKey, isPreview: source === 'preview', source };
}
