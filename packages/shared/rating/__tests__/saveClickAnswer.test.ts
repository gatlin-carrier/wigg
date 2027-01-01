import { describe, expect, it, vi } from 'vitest';
import type { TitleDetails } from '../../titles/titleDetails';
import { mediaRecordFor, saveClickAnswer } from '../saveClickAnswer';

const movie: TitleDetails = {
  kind: 'movie',
  title: 'Inception',
  year: '2010',
  genres: [],
  durationSec: 8880,
  community: { type: 'movie', title: 'Inception', externalId: '27205' },
};

function fakeClient(mediaId = 'media-1') {
  const upsert = vi.fn(async (_row: Record<string, unknown>, _options?: unknown) => ({ error: null }));
  const client = {
    rpc: vi.fn(async () => ({ data: mediaId, error: null })),
    from: vi.fn(() => ({ upsert })),
  };
  return { client, upsert };
}

describe('mediaRecordFor', () => {
  it('names each kind the way wigg.app does, so ratings land on the same title', () => {
    expect(mediaRecordFor(movie)).toEqual({
      type: 'movie',
      title: 'Inception',
      year: 2010,
      duration: 8880,
      externalIds: { tmdb_id: 27205, tmdb_media_type: 'movie' },
    });
    expect(mediaRecordFor({ ...movie, kind: 'tv', community: { type: 'tv', title: 'Severance', externalId: '95396' }, title: 'Severance' }).externalIds).toEqual({ tmdb_id: 95396 });
    expect(mediaRecordFor({ ...movie, kind: 'book', community: { type: 'book', title: 'The Hobbit', externalId: '/works/OL27482W' }, title: 'The Hobbit' }).externalIds).toEqual({ openlibrary_id: '/works/OL27482W' });
    expect(mediaRecordFor({ ...movie, kind: 'game', community: { type: 'game', title: 'Elden Ring', externalId: '119133' }, title: 'Elden Ring' }).externalIds).toEqual({ search_title: 'Elden Ring' });
  });
});

describe('saveClickAnswer', () => {
  it('finds or adds the title, then saves one answer per person, title and aspect', async () => {
    const { client, upsert } = fakeClient();

    await saveClickAnswer(client as never, {
      userId: 'user-1',
      details: movie,
      aspect: 'both',
      answer: 'min-20-30',
      note: '  The dream heist starts.  ',
      spoiler: false,
    });

    expect(client.rpc).toHaveBeenCalledWith('upsert_media', {
      p_type: 'movie',
      p_title: 'Inception',
      p_year: 2010,
      p_duration_sec: 8880,
      p_pages: undefined,
      p_external_ids: { tmdb_id: 27205, tmdb_media_type: 'movie' },
    });
    expect(client.from).toHaveBeenCalledWith('click_reports');
    expect(upsert).toHaveBeenCalledWith(
      {
        user_id: 'user-1',
        media_id: 'media-1',
        aspect: 'both',
        outcome: 'clicked',
        click_range: 'min-20-30',
        note: 'The dream heist starts.',
        spoiler: '0',
      },
      { onConflict: 'user_id,media_id,aspect' }
    );
  });

  it('saves "never clicked" with no range', async () => {
    const { client, upsert } = fakeClient();
    await saveClickAnswer(client as never, { userId: 'u', details: movie, aspect: 'both', answer: 'never', spoiler: true });
    expect(upsert.mock.calls[0][0]).toMatchObject({ outcome: 'never', click_range: null, note: null, spoiler: '1' });
  });

  it('preserves an existing web note and spoiler flag when a phone only rates the title', async () => {
    const { client, upsert } = fakeClient();
    await saveClickAnswer(client as never, { userId: 'u', details: movie, aspect: 'both', answer: 'min-20-30' });
    expect(upsert.mock.calls[0][0]).not.toHaveProperty('note');
    expect(upsert.mock.calls[0][0]).not.toHaveProperty('spoiler');
  });

  it('stops when the title cannot be saved', async () => {
    const { client, upsert } = fakeClient();
    client.rpc.mockResolvedValueOnce({ data: null, error: { message: 'permission denied' } } as never);
    await expect(
      saveClickAnswer(client as never, { userId: 'u', details: movie, aspect: 'both', answer: 'never', spoiler: false })
    ).rejects.toThrow('permission denied');
    expect(upsert).not.toHaveBeenCalled();
  });
});
