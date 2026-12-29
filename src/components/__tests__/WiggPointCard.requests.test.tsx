import { describe, expect, it, vi } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { WiggPointCard } from '../WiggPointCard';

const { auth, rpc } = vi.hoisted(() => ({
  auth: { user: { id: 'user-1' } },
  rpc: vi.fn().mockResolvedValue({ data: 0, error: null }),
}));

vi.mock('@/integrations/supabase/client', () => {
  const query = {
    select: () => query,
    eq: () => query,
    order: () => Promise.resolve({ data: [], error: null }),
    maybeSingle: () => Promise.resolve({ data: null, error: null }),
    single: () => Promise.resolve({ data: null, error: null }),
  };
  return { supabase: { rpc, from: () => query } };
});

vi.mock('@/hooks/useAuth', () => ({ useAuth: () => auth }));

const point = {
  id: 'point-1',
  media_title: 'Severance',
  type: 'tv',
  pos_value: 1200,
  pos_kind: 'sec',
  tags: [],
  spoiler: '0',
  created_at: '2026-01-01T00:00:00Z',
  user_id: 'user-2',
};

describe('WiggPointCard', () => {
  it('asks for the likes of a point once', async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <WiggPointCard point={point} />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    await waitFor(() => expect(rpc).toHaveBeenCalledWith('user_liked_wigg_point', expect.anything()));
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(rpc.mock.calls.filter(([name]) => name === 'get_wigg_point_like_count')).toHaveLength(1);
  });
});
