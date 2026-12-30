import { expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MediaTile } from '../MediaTile';

vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: null }) }));
vi.mock('@/lib/featureFlags', () => ({ useFeatureFlag: () => false }));
vi.mock('@/hooks/useUserWiggs', () => ({ useUserWiggs: () => ({ data: { entries: [] }, addWigg: vi.fn() }) }));
vi.mock('@/data/hooks/useUserWiggsDataLayer', () => ({ useUserWiggsDataLayer: () => ({ data: null, addWigg: vi.fn() }) }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { auth: { getSession: vi.fn() } } }));

it('says there are no WIGGs yet instead of drawing an empty curve', async () => {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <MediaTile title="Dune" year={2021} ratingLabel="7.8/10" />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  expect(await screen.findByText('No WIGGs yet')).toBeTruthy();
  expect(screen.queryByText(/Gets good/)).toBeNull();
  expect(screen.queryByTestId('peak-icon')).toBeNull();
});
