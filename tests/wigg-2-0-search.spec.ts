import { expect, test, type Page } from '@playwright/test';

/**
 * Mock ONLY external HTTP boundaries. Local preview assets pass through;
 * every external origin is fulfilled locally so zero live provider or Supabase calls occur.
 * Fixture shapes match search-games edge function, TMDB search/multi, and OpenLibrary search.json.
 */
async function mockExternalBoundaries(page: Page) {
  await page.route('**/*', async (route) => {
    const request = route.request();
    const url = request.url();

    if (
      url.startsWith('http://localhost:4173') ||
      url.startsWith('http://127.0.0.1:4173') ||
      url.startsWith('data:') ||
      url.startsWith('blob:')
    ) {
      await route.continue();
      return;
    }

    if (url.includes('/functions/v1/search-games')) {
      const body = (request.postDataJSON() as { q?: string } | null) ?? {};
      const q = body.q ?? '';
      const games =
        q === 'Elden Ring'
          ? [
              { id: 250001, name: 'Elden Ring Nightreign', cover: null, rating: 78, releaseDate: 2025 },
              { id: 1942, name: 'Elden Ring', cover: null, rating: 96, releaseDate: 2022 },
              { id: 250002, name: 'Elden Ring: Shadow of the Erdtree', cover: null, rating: 90, releaseDate: 2024 },
            ]
          : q === 'Grand Theft Auto V: Story Mode'
            ? [{ id: 1020, name: 'Grand Theft Auto V', cover: null, rating: 94, releaseDate: 2013 }]
            : [];
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ games }),
      });
      return;
    }

    if (url.includes('/functions/v1/tmdb/search/multi')) {
      const query = new URL(url).searchParams.get('query') ?? '';
      const results =
        query === 'Elden Ring'
          ? [
              {
                id: 88001,
                media_type: 'movie',
                title: 'Elden Ring: Behind the Scenes',
                release_date: '2024-01-01',
                vote_average: 6.1,
              },
            ]
          : [];
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ page: 1, results }),
      });
      return;
    }

    if (url.includes('openlibrary.org/search.json')) {
      const query = new URL(url).searchParams.get('q') ?? '';
      const docs =
        query === 'Elden Ring'
          ? [
              {
                key: '/works/OL8801W',
                title: 'Elden Ring Strategy Guide',
                first_publish_year: 2022,
              },
            ]
          : [];
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ docs }),
      });
      return;
    }

    if (url.includes('/functions/v1/fetch-game-details')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          game: { id: 1942, name: 'Elden Ring', releaseDate: 2022, rating: 96, cover: null },
        }),
      });
      return;
    }

    if (url.includes('/functions/v1/')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ results: [], games: [] }),
      });
      return;
    }

    if (url.includes('/rest/v1/')) {
      await route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
      return;
    }

    if (url.includes('/auth/v1/')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ user: null, session: null }),
      });
      return;
    }

    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ results: [], docs: [], data: {} }),
    });
  });
}

for (const width of [320, 390]) {
  test.describe(`WIGG 2.0 search results at ${width}px`, () => {
    test.use({ viewport: { width, height: 700 }, hasTouch: true, isMobile: true });

    test('navigates from 2.0 homepage into flagged 2.0 results with Elden Ring best match and no overflow', async ({
      page,
    }) => {
      await mockExternalBoundaries(page);
      await page.goto('/?ff=wigg-2-0', { waitUntil: 'domcontentloaded' });

      await page.getByRole('searchbox', { name: /search for a title/i }).fill('Elden Ring');
      await page.getByRole('searchbox', { name: /search for a title/i }).press('Enter');

      await expect(page).toHaveURL((url) => {
        return (
          url.pathname === '/search' &&
          url.searchParams.get('q') === 'Elden Ring' &&
          url.searchParams.get('ff') === 'wigg-2-0'
        );
      });

      await expect(
        page.getByRole('heading', { level: 1, name: 'Results for "Elden Ring"' }),
      ).toBeVisible();

      const bestMatch = page.getByRole('region', { name: 'Best match' });
      await expect(bestMatch.getByRole('link')).toHaveAttribute('href', '/media/game/1942');

      const filterNav = page.getByRole('navigation', { name: 'Filter by type' });
      await expect(filterNav).toBeVisible();
      for (const label of ['All', 'Games', 'TV', 'Movies', 'Books']) {
        await expect(filterNav.getByRole('link', { name: label, exact: true })).toBeVisible();
      }

      const controls = [
        page.getByRole('searchbox', { name: 'Search for a title' }),
        page.locator('form[aria-label="Title search"]').getByRole('button', { name: 'Search', exact: true }),
        ...['All', 'Games', 'TV', 'Movies', 'Books'].map((label) =>
          filterNav.getByRole('link', { name: label, exact: true }),
        ),
      ];

      for (const control of controls) {
        const box = await control.boundingBox();
        expect(box).not.toBeNull();
        expect(box!.height).toBeGreaterThanOrEqual(44);
        expect(box!.x).toBeGreaterThanOrEqual(0);
        expect(box!.x + box!.width).toBeLessThanOrEqual(width);
      }

      const bestBox = await bestMatch.getByRole('link').boundingBox();
      expect(bestBox).not.toBeNull();
      expect(bestBox!.x).toBeGreaterThanOrEqual(0);
      expect(bestBox!.x + bestBox!.width).toBeLessThanOrEqual(width);

      const noOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      );
      expect(noOverflow).toBe(true);
      await expect(page.getByRole('button', { name: /Add WIGG point/i })).toHaveCount(0);
    });
  });
}

test.describe('WIGG 2.0 search keyboard and category flows', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('reaches Best match by keyboard Tab with visible focus and opens detail with Enter', async ({
    page,
  }) => {
    await mockExternalBoundaries(page);
    await page.goto('/search?q=Elden%20Ring&ff=wigg-2-0', { waitUntil: 'domcontentloaded' });

    const bestLink = page.getByRole('region', { name: 'Best match' }).getByRole('link');
    await expect(bestLink).toHaveAttribute('href', '/media/game/1942');

    const searchInput = page.getByRole('searchbox', { name: 'Search for a title' });
    await searchInput.focus();
    const inputFocusStyles = await searchInput.evaluate((el) => ({
      boxShadow: window.getComputedStyle(el).boxShadow,
      outlineStyle: window.getComputedStyle(el).outlineStyle,
    }));
    expect(
      inputFocusStyles.boxShadow !== 'none' || inputFocusStyles.outlineStyle !== 'none',
    ).toBe(true);

    const bestHandle = await bestLink.elementHandle();
    expect(bestHandle).not.toBeNull();

    let reached = false;
    for (let i = 0; i < 15; i++) {
      await page.keyboard.press('Tab');
      if (await bestHandle!.evaluate((el) => document.activeElement === el)) {
        reached = true;
        break;
      }
    }
    expect(reached).toBe(true);

    const linkFocusStyles = await bestLink.evaluate((el) => ({
      boxShadow: window.getComputedStyle(el).boxShadow,
      outlineStyle: window.getComputedStyle(el).outlineStyle,
      outlineWidth: window.getComputedStyle(el).outlineWidth,
    }));
    expect(
      linkFocusStyles.boxShadow !== 'none' ||
        (linkFocusStyles.outlineStyle !== 'none' && parseFloat(linkFocusStyles.outlineWidth) > 0),
    ).toBe(true);

    await page.keyboard.press('Enter');
    await expect(page).toHaveURL((url) => url.pathname === '/media/game/1942');
  });

  test('opens pre-filtered Games 2.0 search from homepage Games shortcut and recovers from whitespace URL', async ({
    page,
  }) => {
    await mockExternalBoundaries(page);
    await page.goto('/?ff=wigg-2-0', { waitUntil: 'domcontentloaded' });

    await page.getByRole('link', { name: 'Games', exact: true }).click();

    await expect(page).toHaveURL((url) => {
      return (
        url.pathname === '/search' &&
        url.searchParams.get('type') === 'games' &&
        url.searchParams.get('ff') === 'wigg-2-0'
      );
    });

    const gamesFilter = page
      .getByRole('navigation', { name: 'Filter by type' })
      .getByRole('link', { name: 'Games', exact: true });
    await expect(gamesFilter).toHaveAttribute('aria-current', 'page');
    await expect(page.getByRole('heading', { level: 1, name: 'Search WIGG' })).toBeVisible();

    const scoped = page.getByRole('searchbox', { name: 'Search for a title' });
    await expect(scoped).toHaveAttribute('placeholder', 'Search games…');
    await scoped.fill('Elden Ring');
    await scoped.press('Enter');
    await expect(gamesFilter).toHaveAttribute('aria-current', 'page');
    await expect(page.getByRole('region', { name: 'Best match' }).getByRole('link'))
      .toHaveAttribute('href', '/media/game/1942');

    await page.goto('/search?q=%20%20%20&ff=wigg-2-0', { waitUntil: 'domcontentloaded' });
    await expect(
      page.getByText(/type a game, show, movie, or book title to see when players say it gets good/i),
    ).toBeVisible();
    const searchInput = page.getByRole('searchbox', { name: 'Search for a title' });
    await expect(searchInput).toBeEnabled();
    await searchInput.fill('Grand Theft Auto V: Story Mode');
    await searchInput.press('Enter');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Results for "Grand Theft Auto V: Story Mode"' }),
    ).toBeVisible();
    await expect(
      page.getByRole('region', { name: 'Best match' }).getByRole('link'),
    ).toHaveAttribute('href', '/media/game/1020');
  });
});

test('recovers game matches when other sources succeeded first', async ({ page }) => {
  await mockExternalBoundaries(page);
  await page.route('**/functions/v1/search-games*', route =>
    route.fulfill({ status: 503, json: { error: 'Unavailable' } }), { times: 1 });
  await page.goto('/search?q=Elden%20Ring&ff=wigg-2-0');
  const best = page.getByRole('region', { name: 'Best match' });
  await expect(best.getByRole('link')).toBeVisible();
  await expect(page.getByRole('status').filter({ hasText: 'Games unavailable' })).toBeVisible();
  await page.getByRole('button', { name: 'Retry missing results' }).click();
  await expect(best.getByRole('link')).toHaveAttribute('href', '/media/game/1942');
  await expect(page.getByText('Games unavailable', { exact: false })).toHaveCount(0);
});

test('a long unbroken query stays inside a small phone viewport', async ({ page }) => {
  await mockExternalBoundaries(page);
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/search?ff=wigg-2-0&q=' + 'x'.repeat(100));
  await expect(page.getByRole('region', { name: 'No results' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});
