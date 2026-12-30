import { describe, it, expect, vi } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import AddWigg from '../AddWigg';

const { rpc, getTvEpisodes, auth } = vi.hoisted(() => ({
  auth: { user: { id: 'test-user' } }, // one object: hooks re-run whenever the user changes
  rpc: vi.fn(),
  getTvEpisodes: vi.fn(),
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    rpc,
    auth: {
      getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'test-user' } } }),
      getSession: vi.fn().mockResolvedValue({ data: { session: null } }),
    },
    from: () => {
      const query: any = Promise.resolve({ data: [], error: null });
      for (const method of ['select', 'eq', 'in', 'order', 'limit']) query[method] = () => query;
      query.maybeSingle = () => Promise.resolve({ data: null, error: null });
      return query;
    },
  },
}));

vi.mock('@/integrations/tmdb/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/integrations/tmdb/client')>()),
  getTvEpisodes,
}));

vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => auth,
}));

vi.mock('@/contexts/HeaderContext', () => ({
  usePageHeader: vi.fn(),
}));

describe('AddWigg opened from the anime row', () => {
  it('saves a film as anime and never loads the TV show that shares its TMDB id', async () => {
    rpc.mockResolvedValue({ data: '11111111-1111-4111-8111-111111111111', error: null });
    const media = { source: 'tmdb', id: '372058', title: 'Your Name. (君の名は。)', type: 'anime', year: '2016' };

    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter initialEntries={[{ pathname: '/add-wigg', state: { media } }]}>
          <AddWigg />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    await waitFor(() => expect(rpc).toHaveBeenCalledWith('upsert_media', expect.objectContaining({
      p_type: 'anime',
      p_title: 'Your Name. (君の名は。)',
      p_year: 2016,
      p_external_ids: { tmdb_id: 372058, tmdb_media_type: 'movie' },
    })));
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(getTvEpisodes).not.toHaveBeenCalled();
  });
});
