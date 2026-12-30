import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import Feed from '../Feed';
import { HeaderProvider } from '@/contexts/HeaderContext';

const mocks = vi.hoisted(() => {
  const state: { data: unknown; error: unknown } = { data: [], error: null };
  const eq = vi.fn();
  const unsubscribe = vi.fn();
  const builder = {
    select: vi.fn(),
    order: vi.fn(),
    limit: vi.fn(),
    eq,
    then(resolve: (value: { data: unknown; error: unknown }) => unknown) {
      return resolve({ data: state.data, error: state.error });
    },
  };
  builder.select.mockReturnValue(builder);
  builder.order.mockReturnValue(builder);
  builder.limit.mockReturnValue(builder);
  eq.mockReturnValue(builder);

  const subscription = {
    on: vi.fn(),
    subscribe: vi.fn(),
    unsubscribe,
  };
  subscription.on.mockReturnValue(subscription);
  subscription.subscribe.mockReturnValue(subscription);

  return {
    state,
    eq,
    unsubscribe,
    from: vi.fn(() => builder),
    channel: vi.fn(() => subscription),
  };
});

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: mocks.from, channel: mocks.channel },
}));

function renderFeed() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <HeaderProvider>
      <QueryClientProvider client={queryClient}>
        <Feed />
      </QueryClientProvider>
    </HeaderProvider>,
  );
}

describe('Feed', () => {
  beforeEach(() => {
    mocks.state.data = [];
    mocks.state.error = null;
    mocks.from.mockClear();
    mocks.eq.mockClear();
    mocks.unsubscribe.mockClear();
  });

  it('renders an honest empty state without fabricated records', async () => {
    renderFeed();

    expect(await screen.findByText('No wigg points found with current filters.')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Dark S1' })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Spider‑Man 2 (PS5)' })).not.toBeInTheDocument();
  });

  it('does not disguise request failures with sample data', async () => {
    mocks.state.error = new Error('database unavailable');
    renderFeed();

    expect(await screen.findByText('Failed to load community contributions. Please try again.')).toBeInTheDocument();
    expect(screen.queryByText(/Using sample data/)).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Dark S1' })).not.toBeInTheDocument();
  });

  it('renders persisted points with their author actions', async () => {
    mocks.state.data = [{
      id: '7d22b92e-5002-4b0c-a279-a90c54d0ae6f',
      pos_kind: 'hour',
      pos_value: 2,
      tags: [],
      reason_short: 'Combat opens up',
      spoiler: '0',
      created_at: '2026-12-30T12:00:00Z',
      media: { id: 'media-1', title: 'Hades', type: 'game', year: 2020 },
      profiles: { id: 'ac5e1a48-ece8-4a0f-9e9f-8d526325ee58', username: 'zagreus' },
    }];
    renderFeed();

    expect(await screen.findByRole('heading', { name: 'Hades' })).toBeInTheDocument();
    expect(screen.getByText('Combat opens up')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Follow zagreus' })).toBeInTheDocument();
  });

  it('filters community contributions to games', async () => {
    renderFeed();
    await screen.findByText('No wigg points found with current filters.');

    fireEvent.click(screen.getByRole('button', { name: 'Filters' }));
    const gamesTab = screen.getByRole('tab', { name: 'Games' });
    fireEvent.mouseDown(gamesTab, { button: 0, ctrlKey: false });
    fireEvent.click(gamesTab);

    await waitFor(() => expect(gamesTab).toHaveAttribute('aria-selected', 'true'));
    await waitFor(() => expect(mocks.eq).toHaveBeenCalledWith('media.type', 'game'));
  });
});
