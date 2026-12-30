import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

/**
 * TMDB Client Security Tests
 * 
 * These tests verify that the TMDB client never exposes API keys to the browser
 */

// Mock fetch to test network calls
const mockFetch = vi.fn();

describe('TMDB Client Security', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', mockFetch);
    mockFetch.mockClear();
    mockFetch.mockResolvedValue({
      ok: true,
      json: async () => ({ results: [] }),
      text: async () => 'OK'
    });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('should never access VITE_TMDB_API_KEY environment variable', async () => {
    vi.stubEnv('VITE_TMDB_API_KEY', 'exposed_api_key_should_not_be_used');

    const { searchMovies } = await import('../client');
    await searchMovies('test movie');

    // Verify the exposed API key was never used
    const fetchCall = mockFetch.mock.calls[0];
    const [url] = fetchCall;
    
    expect(url).not.toContain('exposed_api_key_should_not_be_used');
    expect(url).not.toContain('api_key=');
    expect(url).not.toContain('api.themoviedb.org');
  });

  it('should always route requests through Edge Functions', async () => {
    const { searchMovies } = await import('../client');
    await searchMovies('test movie');

    const fetchCall = mockFetch.mock.calls[0];
    const [url] = fetchCall;
    
    // Should always go through Edge Function
    expect(url).toContain('/functions/v1/tmdb');
    expect(url).toContain('.supabase.co');
    expect(url).not.toContain('api.themoviedb.org');
  });
});