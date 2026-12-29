import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useUserWiggs } from '../useUserWiggs';

const MEDIA_ID = '11111111-1111-4111-8111-111111111111';

const { database, auth } = vi.hoisted(() => ({
  auth: { user: { id: 'user-1' } }, // one object: the hook reloads whenever the user changes
  database: {
    points: [] as Array<{ id: string; pos_value: number; reason_short: string | null; created_at: string }>,
    insertError: null as Error | null,
    inserted: [] as unknown[],
    communityPct: null as number | null,
  },
}));

vi.mock('@/integrations/supabase/client', () => {
  const query = {
    select: () => query,
    eq: () => query,
    order: () => Promise.resolve({ data: database.points, error: null }),
    insert: (row: unknown) => {
      database.inserted.push(row);
      return Promise.resolve({ error: database.insertError });
    },
  };
  return { supabase: { from: () => query } };
});

vi.mock('../useAuth', () => ({ useAuth: () => auth }));
vi.mock('../useTitleProgress', () => ({ useTitleProgress: () => ({ data: null }) }));
vi.mock('../useTitleMetrics', () => ({
  useTitleMetrics: () => ({ data: database.communityPct === null ? null : { t2g_comm_pct: database.communityPct } }),
}));

const loaded = async (titleId: string) => {
  const hook = renderHook(() => useUserWiggs(titleId));
  await waitFor(() => expect(hook.result.current.isLoading).toBe(false));
  return hook.result;
};

describe('useUserWiggs', () => {
  beforeEach(() => {
    database.points = [];
    database.insertError = null;
    database.inserted = [];
    database.communityPct = null;
  });

  it("loads the user's points for a title", async () => {
    database.points = [
      { id: 'p1', pos_value: 35, reason_short: 'The heist', created_at: '2026-01-01T00:00:00Z' },
    ];

    const result = await loaded(MEDIA_ID);

    expect(result.current.data?.entries).toEqual([
      { id: 'p1', pct: 35, note: 'The heist', rating: undefined, createdAt: '2026-01-01T00:00:00Z' },
    ]);
  });

  it('estimates from the community while the user has no rated point', async () => {
    database.communityPct = 42;

    const result = await loaded(MEDIA_ID);

    await waitFor(() => expect(result.current.data?.t2gEstimatePct).toBe(42));
  });

  it('saves a new point and moves the estimate to it', async () => {
    database.communityPct = 42;
    const result = await loaded(MEDIA_ID);

    await act(() => result.current.addWigg(15, 'Good early on', 2));

    expect(database.inserted).toEqual([
      { media_id: MEDIA_ID, user_id: 'user-1', pos_value: 15, pos_kind: 'percent', reason_short: 'Good early on' },
    ]);
    expect(result.current.data?.entries.map((entry) => entry.pct)).toEqual([15]);
    expect(result.current.data?.t2gEstimatePct).toBe(15);
  });

  it('keeps the list as it was when saving fails', async () => {
    database.insertError = new Error('offline');
    const result = await loaded(MEDIA_ID);

    await act(() => expect(result.current.addWigg(15)).rejects.toThrow('offline'));

    expect(result.current.data?.entries).toEqual([]);
  });

  it('refuses to save against a title that is not in the library yet', async () => {
    const result = await loaded('tmdb:603');

    await act(() =>
      expect(result.current.addWigg(15)).rejects.toThrow('Media must exist in the library before adding a WIGG point'),
    );

    expect(database.inserted).toEqual([]);
  });

  it('has nothing to load without a title', async () => {
    const result = await loaded('');

    expect(result.current.data?.entries).toEqual([]);
  });
});
