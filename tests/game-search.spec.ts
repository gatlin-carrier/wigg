import { test, expect, type Page } from '@playwright/test';

async function dashboard(page: Page) {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Explore Dashboard' }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.getByRole('button', { name: 'Skip tour' }).click();
  await expect(page.getByRole('heading', { name: 'Discover New Media' })).toBeVisible();
}

const field = (page: Page) => page.getByRole('textbox', { name: 'Search the WIGG catalog' });
const open = (page: Page) => page.getByRole('button', { name: 'Open site search' });
const close = (page: Page) => page.getByRole('button', { name: 'Close site search' });

for (const mobile of [true, false]) {
  test.describe(mobile ? 'mobile' : 'desktop', () => {
    test.use({ viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 },
      hasTouch: mobile, isMobile: mobile });

    for (const title of ['Hades', 'Elden Ring']) {
      test('find and open ' + title, async ({ page }, info) => {
        const errors: string[] = [];
        page.on('pageerror', error => errors.push(error.message));
        await dashboard(page);
        if (mobile) await open(page).tap();
        const input = field(page);
        await input.fill('  ' + title + '  ');
        await input.press('Enter');
        await expect(page).toHaveURL(url => url.pathname === '/search' && url.searchParams.get('q') === title);
        if (mobile) await expect(open(page)).toBeVisible();
        const game = page.locator('section#games').getByRole('heading', {
          name: new RegExp('^' + title + '$', 'i'),
        }).first();
        await expect(game).toBeVisible({ timeout: 20000 });
        await game.scrollIntoViewIfNeeded();
        await page.screenshot({ path: info.outputPath('results.png') });
        if (mobile) await game.tap();
        else await game.click();
        await expect(page).toHaveURL(/\/media\/game\/\d+$/);
        const heading = page.getByRole('heading', { level: 1, name: new RegExp('^' + title + '$', 'i') });
        await expect(heading).toBeVisible({ timeout: 15000 });
        await page.reload({ waitUntil: 'domcontentloaded' });
        await expect(heading).toBeVisible({ timeout: 15000 });
        expect(errors).toEqual([]);
      });
    }

    if (mobile) test('recover from game provider failure and preserve special characters', async ({ page }) => {
      await dashboard(page);
      const endpoint = '**/functions/v1/search-games*';
      await page.route(endpoint, route => route.abort('failed'));
      await open(page).tap();
      const query = 'Hades & Elden Ring + 100% #1';
      await field(page).fill(query);
      const failure = page.waitForEvent('requestfailed', request =>
        request.url().includes('/functions/v1/search-games'));
      await field(page).press('Enter');
      await failure;
      await expect(page).toHaveURL(url => url.searchParams.get('q') === query);
      await page.unroute(endpoint);
      await open(page).tap();
      await field(page).fill('Hades');
      await field(page).press('Enter');
      await expect(page.locator('section#games').getByRole('heading', {
        name: /^Hades$/i,
      }).first()).toBeVisible({ timeout: 20000 });
    });

    if (mobile) test('scroll, blank submit, rapid reopen and outside tap', async ({ page }) => {
      await dashboard(page);
      await expect(page.getByRole('heading', { name: 'Popular Games' })).toBeVisible();
      for (let attempt = 0; attempt < 3; attempt++) {
        await open(page).tap();
        await expect(field(page)).toBeFocused();
        await field(page).fill('   ');
        await field(page).press('Enter');
        await expect(page).toHaveURL(/\/dashboard$/);
        await field(page).fill('Had');
        await page.evaluate(y => window.scrollTo(0, y), attempt === 1 ? 0 : 200);
        await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(attempt === 1 ? 0 : 200);
        await expect(field(page)).toBeFocused();
        await page.keyboard.type('es');
        await expect(field(page)).toHaveValue('Hades');
        await close(page).tap();
      }
      await open(page).tap();
      await expect(field(page)).toHaveValue('');
      await page.getByRole('heading', { name: 'Discover New Media' }).tap();
      await expect(open(page)).toBeVisible();
    });
  });
}

test('a suggested title separates the year and media type with an em dash', async ({ page }) => {
  await page.route('**/functions/v1/smart-search*', route => route.fulfill({
    json: {
      primary: { title_id: 'test', display_title: 'Hades', year_start: 2020, type: 'game', providers: {} },
      alternatives: [],
    },
  }));
  await page.goto('/search?q=wigg-no-match-9081726354', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('button', { name: 'Hades (2020) — game', exact: true })).toBeVisible();
});
