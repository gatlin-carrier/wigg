import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchTmdb } from '../fetchTmdb';

describe('fetchTmdb', () => {
  afterEach(() => vi.unstubAllGlobals());

  it("calls WIGG's tmdb function with the publishable key and leaves out empty values", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ results: [] })));
    vi.stubGlobal('fetch', fetchMock);

    await fetchTmdb({ url: 'https://wigg.supabase.co/', anonKey: 'sb_publishable_x' }, '/search/multi', {
      query: 'dune',
      page: 1,
      language: '',
    });

    expect(fetchMock).toHaveBeenCalledWith('https://wigg.supabase.co/functions/v1/tmdb/search/multi?query=dune&page=1', {
      headers: { apikey: 'sb_publishable_x', Authorization: 'Bearer sb_publishable_x' },
    });
  });

  it('says what TMDB answered when the call fails', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('rate limited', { status: 429 })));

    await expect(fetchTmdb({ url: 'https://wigg.supabase.co', anonKey: 'k' }, '/trending/all/day')).rejects.toThrow(
      'TMDB 429: rate limited'
    );
  });
});
