import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import FollowButton from '../FollowButton';

const { followState } = vi.hoisted(() => ({ followState: vi.fn() }));

vi.mock('@/hooks/social/useFollowUser', () => ({
  useFollowUser: () => followState(),
}));

// The button calls both data layers and shows the first while its flag is off.
vi.mock('@/hooks/social/useFollowUserDataLayer', () => ({
  useFollowUserDataLayer: () => ({ isOwnProfile: false, isFollowing: false, loading: true, toggle: vi.fn() }),
}));

describe('FollowButton', () => {
  beforeEach(() => {
    followState.mockReset();
  });

  it('does not render when viewing own profile', () => {
    followState.mockReturnValue({ isOwnProfile: true });
    const { container } = render(<FollowButton targetUserId="self" />);
    expect(container.firstChild).toBeNull();
  });

  it('renders follow state and triggers toggle', () => {
    const toggle = vi.fn();
    followState.mockReturnValue({ isOwnProfile: false, isFollowing: false, loading: false, toggle });
    render(<FollowButton targetUserId="abc" targetUsername="Jo" />);
    fireEvent.click(screen.getByRole('button', { name: /Follow Jo/i }));
    expect(toggle).toHaveBeenCalledTimes(1);
  });

  it('renders following state', () => {
    followState.mockReturnValue({ isOwnProfile: false, isFollowing: true, loading: false, toggle: vi.fn() });
    render(<FollowButton targetUserId="abc" targetUsername="Jo" />);
    expect(screen.getByRole('button', { name: /Following/ })).toBeInTheDocument();
  });
});
