import { describe, expect, it, vi } from 'vitest';
import { createWiggClient, type SessionStorage } from '../createWiggClient';

const memoryStorage = (): SessionStorage & { getItem: ReturnType<typeof vi.fn> } => {
  const values = new Map<string, string>();
  return {
    getItem: vi.fn(async (key: string) => values.get(key) ?? null),
    setItem: vi.fn(async (key: string, value: string) => {
      values.set(key, value);
    }),
    removeItem: vi.fn(async (key: string) => {
      values.delete(key);
    }),
  };
};

describe('createWiggClient', () => {
  it('keeps the sign-in session in the storage the app hands it', async () => {
    const storage = memoryStorage();
    const client = createWiggClient({
      url: 'https://test.supabase.co',
      anonKey: 'sb_test_anon_key',
      storage,
    });

    const { data } = await client.auth.getSession();

    expect(data.session).toBeNull();
    expect(storage.getItem).toHaveBeenCalled();
  });
});
