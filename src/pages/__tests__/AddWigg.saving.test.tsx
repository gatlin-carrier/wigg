import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { server } from '@/data/mocks/setup';
import { Toaster } from '@/components/ui/toaster';
import AddWigg from '../AddWigg';

const MEDIA_ID = '11111111-1111-4111-8111-111111111111';
const REST = 'https://test.supabase.co/rest/v1';

const { auth } = vi.hoisted(() => ({ auth: { user: { id: 'user-1' } } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => auth }));
vi.mock('@/contexts/HeaderContext', () => ({ usePageHeader: () => undefined }));

const savedPoints = vi.fn();

const openFilm = () => {
  const media = { source: 'local', id: 'film-1', title: 'A film', type: 'movie', duration: 139 * 60 };
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[{ pathname: '/add-wigg/retro', state: { media } }]}>
        <AddWigg />
        <Toaster />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return userEvent.setup();
};

const rateAtHourAndTen = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.type(await screen.findByLabelText('Hours'), '1');
  await user.type(screen.getByLabelText('Minutes'), '10');
  await user.click(screen.getAllByRole('radio')[0]);
  await user.click(screen.getByRole('button', { name: 'Submit' }));
};

describe('saving a rating from AddWigg', () => {
  beforeEach(() => {
    savedPoints.mockClear();
    server.use(
      http.get(`${REST}/:table`, () => HttpResponse.json([])),
      http.post(`${REST}/rpc/upsert_media`, () => HttpResponse.json(MEDIA_ID)),
      http.post(`${REST}/wigg_points`, async ({ request }) => {
        savedPoints(await request.json());
        return new HttpResponse(null, { status: 201 });
      }),
    );
  });

  it('saves when a film gets good, in seconds, for the signed-in user', async () => {
    const user = openFilm();

    await rateAtHourAndTen(user);

    expect(await screen.findByText('Moment saved')).toBeInTheDocument();
    expect(savedPoints).toHaveBeenCalledTimes(1);
    expect(savedPoints).toHaveBeenCalledWith(
      expect.objectContaining({ media_id: MEDIA_ID, user_id: 'user-1', pos_kind: 'sec', pos_value: 4200 }),
    );
  });

  it('says so when the rating could not be saved', async () => {
    server.use(
      http.post(`${REST}/wigg_points`, () => HttpResponse.json({ message: 'no' }, { status: 500 })),
    );
    const user = openFilm();

    await rateAtHourAndTen(user);

    expect(await screen.findByText('Save failed')).toBeInTheDocument();
  });

  // The page counts these ratings on screen but never sends them to the database yet.
  it.todo('saves a rating for a TV episode, anime episode, book chapter or podcast');
});
