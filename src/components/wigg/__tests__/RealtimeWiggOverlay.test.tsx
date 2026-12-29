import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RealtimeWiggOverlay } from '../RealtimeWiggOverlay';

// Mock the hooks
const { mockAddWigg, mockUseAuth } = vi.hoisted(() => ({
  mockAddWigg: vi.fn(),
  mockUseAuth: vi.fn()
}));

vi.mock('@/hooks/useTitleProgress', () => ({
  useTitleProgress: () => ({
    data: {
      segments: []
    }
  })
}));

vi.mock('@/hooks/useUserWiggs', () => ({
  useUserWiggs: () => ({
    data: {
      entries: [
        {
          id: 'test-wigg-123',
          pct: 25,
          note: '[TEST] Test entry',
          createdAt: new Date().toISOString()
        },
        {
          id: 'real-wigg-456',
          pct: 50,
          note: 'Real entry',
          createdAt: new Date().toISOString()
        }
      ],
      t2gEstimatePct: 50
    },
    addWigg: mockAddWigg
  })
}));

vi.mock('@/data/hooks/useUserWiggsDataLayer', () => ({
  useUserWiggsDataLayer: () => ({ data: null, addWigg: vi.fn() })
}));

vi.mock('@/hooks/useLiveCapture', () => ({
  useLiveCapture: () => ({
    data: { currentPct: 25.0, isActive: true },
    markWigg: vi.fn().mockResolvedValue(undefined),
    setCurrentPct: vi.fn()
  })
}));

vi.mock('@/hooks/use-toast', () => ({
  useToast: () => ({
    toast: vi.fn()
  })
}));

vi.mock('@/hooks/useAuth', () => ({
  useAuth: mockUseAuth
}));

describe('RealtimeWiggOverlay', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    // Default mock for useAuth - regular user
    mockUseAuth.mockReturnValue({
      user: { id: 'regular-user-123', email: 'user@example.com' },
      session: null,
      loading: false,
      signIn: vi.fn(),
      signUp: vi.fn(),
      signOut: vi.fn(),
      cleanupAuthState: vi.fn()
    });
  });

  it('should always persist WIGGs to Supabase when marking', async () => {
    const user = userEvent.setup();

    render(
      <RealtimeWiggOverlay
        titleId="test-title"
        isOpen={true}
        onClose={() => {}}
      />
    );

    // Find and click the mark button multiple times
    const markButton = screen.getByRole('button', { name: /mark/i });

    // Click the mark button twice
    await act(async () => {
      await user.click(markButton);
    });

    await act(async () => {
      await user.click(markButton);
    });

    expect(mockAddWigg).toHaveBeenCalledTimes(2);
  });

  it('should show visual indicators for test data entries', () => {
    render(
      <RealtimeWiggOverlay
        titleId="test-movie-sample"
        titleName="Test Movie"
        isOpen={true}
        onClose={() => {}}
      />
    );

    // Should show both test and real entries
    expect(screen.getByText('[TEST] Test entry')).toBeInTheDocument();
    expect(screen.getByText('Real entry')).toBeInTheDocument();

    // Both count as test data here, because the title's own id starts with test-
    const testIndicators = screen.getAllByTestId('test-indicator');
    expect(testIndicators).toHaveLength(2);
  });

  it('should show environment indicator when on non-production URL', () => {
    render(
      <RealtimeWiggOverlay
        titleId="regular-movie-123"
        titleName="Regular Movie"
        isOpen={true}
        onClose={() => {}}
      />
    );

    expect(screen.getByTestId('environment-indicator')).toHaveTextContent('Development');
  });
});
