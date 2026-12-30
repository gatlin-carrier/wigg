import { test, expect } from '@playwright/test';

const game = { id: 119133, name: 'Elden Ring', releaseDate: '2022' };
const user = { id: '11111111-1111-4111-8111-111111111111', email: 'qa@example.test',
  aud: 'authenticated', role: 'authenticated', user_metadata: {}, app_metadata: {} };

for (const entry of ['details', 'tile']) {
  test('email login returns to the game from ' + entry, async ({ page }) => {
    // Use the real router and Supabase client without writing to a live account.
    await page.route('**/*', route => {
      const request = route.request();
      const path = new URL(request.url()).pathname;
      if (path.endsWith('/auth/v1/token')) return route.fulfill({ json: {
        access_token: 'test-token', refresh_token: 'test-refresh', token_type: 'bearer',
        expires_in: 3600, user,
      } });
      if (path.endsWith('/auth/v1/user')) return route.fulfill({ json: user });
      if (path.endsWith('/functions/v1/search-games')) return route.fulfill({ json: { games: [game] } });
      if (path.endsWith('/functions/v1/fetch-game-details')) return route.fulfill({ json: { game } });
      if (path.endsWith('/rest/v1/rpc/upsert_media')) return route.fulfill({ json: '22222222-2222-4222-8222-222222222222' });
      if (/^\/(auth|rest|functions)\/v1\//.test(path)) return route.fulfill({ json: [] });
      return route.continue();
    });

    const start = entry === 'details' ? '/media/game/119133' : '/search?q=Elden%20Ring';
    await page.goto(start);
    if (entry === 'details') {
      await page.getByRole('button', { name: 'WIGG it', exact: true }).click();
    } else {
      await page.locator('section#games').getByRole('button', { name: 'Add WIGG point' }).click();
    }
    await page.getByLabel('Email', { exact: true }).fill(user.email);
    await page.getByLabel('Password', { exact: true }).fill('test-only-password');
    const dashboardLoads: string[] = [];
    page.on('request', request => {
      if (request.isNavigationRequest() && new URL(request.url()).pathname === '/dashboard') {
        dashboardLoads.push(request.url());
      }
    });
    await page.getByRole('button', { name: 'Sign In', exact: true }).click();
    await expect(page.getByText('Game Completion Time', { exact: true })).toBeVisible();
    await expect(page.getByText('Elden Ring', { exact: true }).first()).toBeVisible();
    await expect(page).toHaveURL(/\/add-wigg$/);
    expect(dashboardLoads).toEqual([]);
    await page.goBack();
    await expect(page).toHaveURL(new URL(start, page.url()).href);
  });
}
