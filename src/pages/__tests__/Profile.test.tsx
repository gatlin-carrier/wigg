import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { server } from '@/data/mocks/setup';
import { Toaster } from '@/components/ui/toaster';
import { OnboardingProvider, useOnboarding } from '@/contexts/OnboardingContext';
import Profile from '../Profile';

const PROFILES = 'https://test.supabase.co/rest/v1/profiles';

const { auth } = vi.hoisted(() => ({ auth: { user: { id: 'user-1', email: 'me@example.com' }, loading: false } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => auth }));
vi.mock('@/contexts/HeaderContext', () => ({ usePageHeader: () => undefined }));

const saved = vi.fn();

const TourState = () => <p>Tour {useOnboarding().isActive ? 'showing' : 'hidden'}</p>;

const renderProfile = () =>
  render(
    <OnboardingProvider>
      <MemoryRouter initialEntries={['/profile']}>
        <Routes>
          <Route path="/profile" element={<Profile />} />
          <Route path="/dashboard" element={<TourState />} />
        </Routes>
        <Toaster />
      </MemoryRouter>
    </OnboardingProvider>,
  );

const openProfile = async () => {
  renderProfile();
  await waitFor(() => expect(screen.getByLabelText('Username')).toHaveValue('gamer'));
  return userEvent.setup();
};

describe('Profile page', () => {
  beforeEach(() => {
    saved.mockClear();
    // The tour was finished earlier
    window.localStorage.setItem('wigg:onboarding:state', JSON.stringify({ version: 1, completed: true, step: 0 }));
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

  it('keeps Save off until the saved settings arrive', async () => {
    server.use(
      http.get(PROFILES, async () => {
        await new Promise((resolve) => setTimeout(resolve, 50));
        return HttpResponse.json([{ username: 'gamer', preferred_media_types: [], hidden_media_types: [] }]);
      }),
    );
    renderProfile();

    expect(screen.getByRole('button', { name: 'Save Changes' })).toBeDisabled();
    await waitFor(() => expect(screen.getByLabelText('Username')).toHaveValue('gamer'));
    expect(screen.getByRole('button', { name: 'Save Changes' })).toBeEnabled();
  });

  it('will not overwrite saved settings that failed to load, and offers to try again', async () => {
    server.use(http.get(PROFILES, () => HttpResponse.json({ message: 'down' }, { status: 500 })));
    renderProfile();

    expect(await screen.findByRole('alert')).toHaveTextContent("Your saved settings didn't load");
    expect(screen.getByRole('button', { name: 'Save Changes' })).toBeDisabled();
    expect(saved).not.toHaveBeenCalled();

    server.resetHandlers();
    server.use(
      http.get(PROFILES, () =>
        HttpResponse.json([{ username: 'gamer', preferred_media_types: [], hidden_media_types: [] }]),
      ),
    );
    await userEvent.setup().click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(screen.getByLabelText('Username')).toHaveValue('gamer'));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save Changes' })).toBeEnabled();
  });

  it('names the buttons that reorder media types', async () => {
    server.use(
      http.get(PROFILES, () =>
        HttpResponse.json([
          {
            username: 'gamer',
            preferred_media_types: [
              { type: 'Game', priority: 1 },
              { type: 'Movie', priority: 2 },
            ],
            hidden_media_types: [],
          },
        ]),
      ),
    );
    const user = await openProfile();

    await user.click(screen.getByRole('button', { name: 'Move Movies up' }));
    await user.click(screen.getByRole('button', { name: 'Save Changes' }));

    await screen.findByText('Profile updated');
    expect(saved).toHaveBeenCalledWith(
      expect.objectContaining({
        preferred_media_types: expect.arrayContaining([
          { type: 'Movie', priority: 1 },
          { type: 'Game', priority: 2 },
        ]),
      }),
    );
  });

  it('replays the tour on the dashboard', async () => {
    const user = await openProfile();

    await user.click(screen.getByRole('button', { name: 'Replay the tour' }));

    expect(await screen.findByText('Tour showing')).toBeInTheDocument();
  });
});
