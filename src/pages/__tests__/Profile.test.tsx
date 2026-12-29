import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { server } from '@/data/mocks/setup';
import { Toaster } from '@/components/ui/toaster';
import Profile from '../Profile';

const PROFILES = 'https://test.supabase.co/rest/v1/profiles';

const { auth } = vi.hoisted(() => ({ auth: { user: { id: 'user-1', email: 'me@example.com' }, loading: false } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => auth }));
vi.mock('@/contexts/HeaderContext', () => ({ usePageHeader: () => undefined }));

const saved = vi.fn();

const openProfile = async () => {
  render(
    <MemoryRouter>
      <Profile />
      <Toaster />
    </MemoryRouter>,
  );
  await waitFor(() => expect(screen.getByLabelText('Username')).toHaveValue('gamer'));
  return userEvent.setup();
};

describe('Profile page', () => {
  beforeEach(() => {
    saved.mockClear();
    server.use(
      http.get(PROFILES, () =>
        HttpResponse.json([
          {
            username: 'gamer',
            preferred_media_types: [{ type: 'Game', priority: 1 }],
            hidden_media_types: ['Podcast'],
            graph_type: 'curve',
            rating_ui: 'swipe',
          },
        ]),
      ),
      http.post(PROFILES, async ({ request }) => {
        saved(await request.json());
        return new HttpResponse(null, { status: 201 });
      }),
    );
  });

  it('saves a changed name and keeps the other preferences', async () => {
    const user = await openProfile();

    await user.clear(screen.getByLabelText('Username'));
    await user.type(screen.getByLabelText('Username'), 'reader');
    await user.click(screen.getByRole('button', { name: 'Save Changes' }));

    expect(await screen.findByText('Profile updated')).toBeInTheDocument();
    expect(saved).toHaveBeenCalledWith({
      id: 'user-1',
      username: 'reader',
      preferred_media_types: [{ type: 'Game', priority: 1 }],
      hidden_media_types: ['Podcast'],
      graph_type: 'curve',
      rating_ui: 'swipe',
    });
  });

  it('lets a chosen media type be removed', async () => {
    const user = await openProfile();

    await user.click(screen.getAllByRole('checkbox', { checked: true })[0]);

    expect(screen.queryByText('Priority 1')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Save Changes' }));
    await screen.findByText('Profile updated');
    expect(saved).toHaveBeenCalledWith(expect.objectContaining({ preferred_media_types: [] }));
  });

  it('says so when saving fails', async () => {
    server.use(http.post(PROFILES, () => HttpResponse.json({ message: 'no' }, { status: 500 })));
    const user = await openProfile();

    await user.click(screen.getByRole('button', { name: 'Save Changes' }));

    expect(await screen.findByText(/Error (saving|updating)/i)).toBeInTheDocument();
  });
});
