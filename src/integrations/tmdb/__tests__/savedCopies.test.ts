import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  answerWithSavedCopy,
  savedCopyKey,
  type SavedCopyKey,
  type SavedCopyStore,
} from '../../../../supabase/functions/tmdb/savedCopies';

const popularTv: SavedCopyKey = { id: 'tv/popular?language=en-US&page=1', kind: 'list' };
const liveBody = { results: [{ id: 1, name: 'Live Show' }] };
const savedBody = { results: [{ id: 2, name: 'Saved Show' }] };
const savedAt = '2026-12-27T10:00:00Z';

const json = (body: unknown, status = 200) => async () => Response.json(body, { status });

describe('answerWithSavedCopy', () => {
  let store: { load: ReturnType<typeof vi.fn>; save: ReturnType<typeof vi.fn> };
  let background: Promise<void>[];
  let consoleError: ReturnType<typeof vi.spyOn>;

  const answer = (fetchTmdb: () => Promise<Response>, key: SavedCopyKey | null = popularTv) =>
    answerWithSavedCopy(key, fetchTmdb, store as unknown as SavedCopyStore, (work) => background.push(work));

  beforeEach(() => {
    store = {
      load: vi.fn().mockResolvedValue({ body: savedBody, fetchedAt: savedAt }),
      save: vi.fn().mockResolvedValue(undefined),
    };
    background = [];
    consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    consoleError.mockRestore();
  });

  it('returns and saves the live answer when TMDB works', async () => {
    const result = await answer(json(liveBody));

    expect(JSON.parse(result.body)).toEqual(liveBody);
    expect(result.savedAt).toBeUndefined();
    expect(store.save).toHaveBeenCalledWith(popularTv, liveBody);
    expect(store.load).not.toHaveBeenCalled();
  });

  it.each([
    ['rejects the key', json({ success: false }, 401)],
    ['limits requests', json({ success: false }, 429)],
    ['is down', json({ success: false }, 503)],
    ['times out', () => Promise.reject(new DOMException('timed out', 'TimeoutError'))],
    ['sends an HTML error page', async () => new Response('<html>Maintenance</html>')],
  ])('returns the saved copy, and saves nothing, when TMDB %s', async (_case, fetchTmdb) => {
    const result = await answer(fetchTmdb);

    expect(result).toEqual({ status: 200, body: JSON.stringify(savedBody), savedAt });
    expect(store.save).not.toHaveBeenCalled();
  });

  it('passes the failure on when there is no saved copy', async () => {
    store.load.mockResolvedValue(null);

    const result = await answer(json({ status_message: 'Service offline' }, 503));

    expect(result).toEqual({ status: 503, body: JSON.stringify({ status_message: 'Service offline' }) });
    expect(store.save).not.toHaveBeenCalled();
  });

  it('never puts the request URL, which holds the API key, in the answer or the logs', async () => {
    store.load.mockResolvedValue(null);

    const result = await answer(() => Promise.reject(new TypeError('error sending request for url (https://x/?api_key=SECRET)')));

    expect(result).toEqual({ status: 502, body: JSON.stringify({ error: 'Could not reach TMDB' }) });
    expect(JSON.stringify(consoleError.mock.calls)).not.toContain('SECRET');
  });

  it('returns an empty list but keeps the older, fuller copy', async () => {
    const result = await answer(json({ results: [] }));

    expect(JSON.parse(result.body)).toEqual({ results: [] });
    expect(store.save).not.toHaveBeenCalled();
  });

  it('treats 404 as a real answer, not an outage', async () => {
    const result = await answer(json({ status_message: 'Not found' }, 404), { id: 'movie/1', kind: 'title' });

    expect(result.status).toBe(404);
    expect(store.load).not.toHaveBeenCalled();
  });

  it('still returns the live answer when saving fails', async () => {
    store.save.mockRejectedValue(new Error('table does not exist'));

    const result = await answer(json(liveBody));
    await Promise.all(background);

    expect(result.status).toBe(200);
    expect(JSON.parse(result.body)).toEqual(liveBody);
  });

  it('passes the TMDB failure on when the database is down too', async () => {
    store.load.mockRejectedValue(new Error('database is down'));

    expect((await answer(json({ success: false }, 503))).status).toBe(503);
  });

  it('neither saves nor looks up requests without a key, like searches', async () => {
    expect((await answer(json(liveBody), null)).status).toBe(200);
    expect((await answer(json({ success: false }, 503), null)).status).toBe(503);
    expect(store.save).not.toHaveBeenCalled();
    expect(store.load).not.toHaveBeenCalled();
  });
});

describe('savedCopyKey', () => {
  const key = (path: string, query = '') => savedCopyKey(path, new URLSearchParams(query));

  it('names the same request the same way whatever the order of its params', () => {
    expect(key('tv/popular', 'page=1&language=en-US')).toEqual(popularTv);
    expect(key('tv/popular', 'language=en-US&page=1')).toEqual(popularTv);
  });

  it('keeps the two languages of the anime list apart', () => {
    const query = 'page=1&sort_by=popularity.desc&with_genres=16&with_original_language=ja&include_adult=false';

    expect(key('discover/tv', `${query}&language=ja-JP`)?.id).not.toBe(key('discover/tv', `${query}&language=en-US`)?.id);
  });

  it('saves title pages', () => {
    expect(key('movie/372058', 'language=en-US')).toEqual({ id: 'movie/372058?language=en-US', kind: 'title' });
  });

  it.each([
    ['searches', 'search/multi', 'query=frieren&page=1'],
    ['later pages', 'tv/popular', 'page=2'],
    ['params the app never sends', 'tv/popular', 'page=1&filler=123'],
    ['repeated params', 'tv/popular', 'page=1&page=1'],
    ['padded ids', 'movie/000550', 'language=en-US'],
  ])('does not save %s', (_case, path, query) => {
    expect(key(path, query)).toBeNull();
  });
});
