import { expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { WiggPointCard } from '../WiggPointCard';

vi.mock('@/integrations/supabase/client', () => {
  const query = {
    select: () => query,
    eq: () => query,
    order: () => Promise.resolve({ data: [], error: null }),
    maybeSingle: () => Promise.resolve({ data: null, error: null }),
    single: () => Promise.resolve({ data: null, error: null }),
  };
  return { supabase: { rpc: vi.fn().mockResolvedValue({ data: 0, error: null }), from: () => query } };
});
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: null }) }));

const base = {
  id: 'point-1',
  media_title: 'Hollow Knight: Silksong',
  type: 'game',
  spoiler: '0',
  created_at: '2026-01-01T00:00:00Z',
  user_id: 'user-2',
};

function renderPoint(point: Parameters<typeof WiggPointCard>[0]['point']) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <WiggPointCard point={point} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

it('shows a time point as hours and minutes, not seconds', () => {
  renderPoint({ ...base, pos_value: 108000, pos_kind: 'sec', tags: [] });
  expect(screen.getByText('30h')).toBeTruthy();
  expect(screen.queryByText(/108000/)).toBeNull();
});

it('shows the rating as a word and hides the raw rating tag', () => {
  renderPoint({ ...base, pos_value: 25, pos_kind: 'percent', tags: ['rating_3', 'boss-fight'] });
  expect(screen.getByText('Rated peak')).toBeTruthy();
  expect(screen.getByText('boss-fight')).toBeTruthy();
  expect(screen.queryByText('rating_3')).toBeNull();
});

it('leaves out the note the rating page wrote by itself but keeps a real reason', () => {
  renderPoint({ ...base, pos_value: 36000, pos_kind: 'sec', tags: [], reason_short: 'Gets good at 10h 0m - Rating: 1' });
  expect(screen.queryByText('Why it gets good:')).toBeNull();
});

it('keeps a reason someone wrote', () => {
  renderPoint({ ...base, pos_value: 36000, pos_kind: 'sec', tags: [], reason_short: 'The first big boss teaches the parry.' });
  expect(screen.getByText('The first big boss teaches the parry.')).toBeTruthy();
});
