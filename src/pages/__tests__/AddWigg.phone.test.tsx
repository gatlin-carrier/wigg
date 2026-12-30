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
// A phone-width screen
vi.mock('@/hooks/use-mobile', () => ({ useIsMobile: () => true }));

const savedPoints = vi.fn();

const openBook = () => {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter
        initialEntries={[
          {
            pathname: '/add-wigg/retro',
            state: { media: { source: 'local', id: 'book-1', title: 'A book', type: 'book', chapterCount: 4 } },
          },
        ]}
      >
        <AddWigg />
        <Toaster />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return userEvent.setup();
};

describe('rating chapters on a phone', () => {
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

  it('shows no rating as chosen before the chapter is rated', async () => {
    openBook();

    const stops = await screen.findAllByRole('button', { name: /^Set rating / });
    expect(stops).toHaveLength(4);
    stops.forEach((stop) => expect(stop).toHaveAttribute('aria-pressed', 'false'));
  });

  it('saves the context picked on the phone with the rating', async () => {
    const user = openBook();

    await user.click(await screen.findByText('Plot twist'));
    await user.click(screen.getByRole('button', { name: 'Set rating good' }));

    expect(await screen.findByText('Chapter 1: good')).toBeInTheDocument();
    expect(savedPoints).toHaveBeenCalledWith(
      expect.objectContaining({ unit_kind: 'chapter', unit_number: 1, tags: ['rating_1', 'twist'] }),
    );
  });

  it('offers no note box, since notes are not saved with a rating', async () => {
    openBook();

    await screen.findAllByRole('button', { name: /^Set rating / });
    expect(screen.queryByPlaceholderText('Why was this good? (optional)')).not.toBeInTheDocument();
  });
});
