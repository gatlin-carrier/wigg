import { afterEach, describe, expect, it, vi } from 'vitest';

// The config is worked out once, when the module loads, so each test loads it afresh.
const loadConfig = async () => {
  vi.resetModules();
  return (await import('../config')).supabaseConfig;
};

describe('supabaseConfig', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('uses the standard project by default', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://prod.supabase.co');
    vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'prod-key');

    expect(await loadConfig()).toMatchObject({ url: 'https://prod.supabase.co', anonKey: 'prod-key', isPreview: false });
  });

  it('uses the preview project on a Vercel preview', async () => {
    vi.stubEnv('VITE_VERCEL_ENV', 'preview');
    vi.stubEnv('VITE_SUPABASE_URL_PREVIEW', 'https://preview.supabase.co');
    vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY_PREVIEW', 'preview-key');

    expect(await loadConfig()).toMatchObject({
      url: 'https://preview.supabase.co',
      anonKey: 'preview-key',
      isPreview: true,
    });
  });

  it('refuses to start in production without a project', async () => {
    vi.stubEnv('VITE_VERCEL_ENV', 'production');
    for (const name of [
      'VITE_SUPABASE_URL',
      'VITE_SUPABASE_URL_PREVIEW',
      'VITE_SUPABASE_PUBLISHABLE_KEY',
      'VITE_SUPABASE_PUBLISHABLE_KEY_PREVIEW',
      'VITE_SUPABASE_ANON_KEY',
    ]) {
      vi.stubEnv(name, '');
    }

    await expect(loadConfig()).rejects.toThrow('Missing required Supabase environment variables');
  });
});
