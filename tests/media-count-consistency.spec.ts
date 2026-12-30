import { expect, test, type Page } from '@playwright/test';

const INTERNAL_MEDIA_ID = '9853b00c-1f90-4e3a-9c2c-99abfc732c79';
const PROFILE_ID = '8c9516e8-58c5-4633-919d-483fb6f72a29';

const contributions = [
  { id: '2f5549d1-7666-4654-b238-8d2657898875', pos_value: 3600 },
  { id: 'ca70807e-a7bf-4159-9f9d-783c1d54c771', pos_value: 1800 },
  { id: '0b6ea17c-4b4a-46b8-9597-5caebd9a29aa', pos_value: 3600 },
  { id: 'd5429af7-8743-4cdd-bebf-3e49fa2d1afb', pos_value: 2160 },
].map(row => ({
  ...row,
  media_id: INTERNAL_MEDIA_ID,
  user_id: PROFILE_ID,
  pos_kind: 'sec',
  tags: [],
  reason_short: null,
  spoiler: '0',
  created_at: '2025-10-01T18:17:24.856557+00:00',
}));

async function mockSupabase(page: Page) {
  await page.route('**/functions/v1/fetch-game-details', route => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({
      game: {
        id: 239060,
        name: 'Grand Theft Auto V: Story Mode',
        releaseDate: '2022-01-01',
        summary: 'An open-world crime game.',
        genres: ['Action'],
        rating: 95,
      },
    }),
  }));

  await page.route('**/functions/v1/tmdb/genre/movie/list', route => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ genres: [] }),
  }));

  await page.route('**/rest/v1/**', route => {
    const url = new URL(route.request().url());
    let data: unknown = [];

    if (url.pathname.endsWith('/rest/v1/media')) {
      data = [{
        id: INTERNAL_MEDIA_ID,
        type: 'game',
        title: 'Grand Theft Auto V: Story Mode',
        year: 2022,
        external_ids: { tmdb_id: '239060' },
      }];
    } else if (url.pathname.endsWith('/rest/v1/wigg_points')) {
      if (url.searchParams.get('media_id')?.startsWith('in.(')) {
        data = contributions.map(({ id, pos_kind, pos_value }) => ({ id, pos_kind, pos_value }));
      } else {
        data = contributions.map(point => ({
          id: point.id,
          pos_kind: point.pos_kind,
          pos_value: point.pos_value,
          tags: point.tags,
          reason_short: point.reason_short,
          spoiler: point.spoiler,
          created_at: point.created_at,
          media: { id: INTERNAL_MEDIA_ID, title: 'Grand Theft Auto V: Story Mode', type: 'game', year: 2022 },
          profiles: { id: PROFILE_ID, username: 'gatlinc' },
        }));
      }
    }

    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(data),
    });
  });
}

test('Feed and game detail report the same four community contributions', async ({ page }) => {
  await mockSupabase(page);
  await page.addInitScript(() => {
    window.localStorage.setItem('wigg:onboarding:state', JSON.stringify({ version: 1, completed: true, step: 0 }));
  });

  await page.goto('/feed', { waitUntil: 'domcontentloaded' });
  await expect(page.getByText('4 points', { exact: true })).toBeVisible();
  await expect(page.locator('main h3', { hasText: 'Grand Theft Auto V: Story Mode' })).toHaveCount(4);

  await page.goto('/media/game/239060', { waitUntil: 'domcontentloaded' });
  await expect(page.getByText('Based on 4 logged moments.', { exact: true })).toBeVisible();
  await expect(page.getByText(/Nobody has logged when this gets good yet/)).not.toBeVisible();
  await expect(page.getByLabel('Community contribution positions').locator('li')).toHaveText(['30m', '36m', '1h', '1h']);
});
