import { describe, it, expect } from 'vitest';
import { http, HttpResponse } from 'msw';
import { server } from '@/data/mocks/setup';
import { socialClient } from '../socialClient';

const LIKE_COUNT = 'https://test.supabase.co/rest/v1/rpc/get_wigg_point_like_count';

describe('socialClient over HTTP', () => {
  it('reads the like count of a point', async () => {
    expect(await socialClient.getLikeCount('point-123')).toEqual({ success: true, data: 5 });
  });

  it('hands back the reason when the database refuses', async () => {
    server.use(
      http.post(LIKE_COUNT, () =>
        HttpResponse.json({ code: '42501', message: 'permission denied' }, { status: 403 }),
      ),
    );

    expect(await socialClient.getLikeCount('point-123')).toMatchObject({
      success: false,
      error: { code: '42501', message: 'permission denied' },
    });
  });
});
