import { describe, expect, it, vi } from 'vitest';
import { resolveSupabaseConfig } from '../config';

const prod = {
  VITE_SUPABASE_URL: 'https://prod.supabase.co',
  VITE_SUPABASE_PUBLISHABLE_KEY: 'prod-key',
};

describe('resolveSupabaseConfig', () => {
  it('uses the standard project by default', () => {
    expect(resolveSupabaseConfig(prod)).toMatchObject({
      url: 'https://prod.supabase.co',
      anonKey: 'prod-key',
      isPreview: false,
      source: 'standard',
    });
  });
});

describe('resolveSupabaseConfig, preview and fallback', () => {
  const preview = {
    ...prod,
    VITE_SUPABASE_URL_PREVIEW: 'https://preview.supabase.co',
    VITE_SUPABASE_PUBLISHABLE_KEY_PREVIEW: 'preview-key',
  };

  it('uses the preview project when Vercel says preview', () => {
    expect(resolveSupabaseConfig({ ...preview, VITE_VERCEL_ENV: 'preview' })).toMatchObject({
      url: 'https://preview.supabase.co',
      anonKey: 'preview-key',
      isPreview: true,
    });
  });

  it('uses the preview project on a vercel.app hostname', () => {
    expect(resolveSupabaseConfig(preview, { hostname: 'wigg-abc.vercel.app' }).isPreview).toBe(true);
  });

  it('stays on the standard project with no hostname, as on a phone', () => {
    expect(resolveSupabaseConfig(preview).isPreview).toBe(false);
  });

  it('refuses to start in production without a project', () => {
    expect(() => resolveSupabaseConfig({ VITE_VERCEL_ENV: 'production' })).toThrow(
      'Missing required Supabase environment variables'
    );
  });

  it('falls back to test values in development and says so', () => {
    const warn = vi.fn();
    expect(resolveSupabaseConfig({ NODE_ENV: 'development' }, { warn }).source).toBe('fallback');
    expect(warn).toHaveBeenCalledOnce();
  });
});
