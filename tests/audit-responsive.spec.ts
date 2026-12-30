import { expect, test, type Page } from '@playwright/test';

async function expectInsideViewport(page: Page, selector: string) {
  const box = await page.locator(selector).boundingBox();
  const viewport = page.viewportSize();
  expect(box).not.toBeNull();
  expect(viewport).not.toBeNull();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(viewport!.width);
}

for (const width of [320, 390]) {
  test.describe(`audit responsive regressions at ${width}px`, () => {
    test.use({ viewport: { width, height: 844 }, hasTouch: true, isMobile: true });

    test('keeps every onboarding step and its controls onscreen', async ({ page }) => {
      await page.goto('/dashboard', { waitUntil: 'domcontentloaded' });
      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();

      for (let step = 0; step < 5; step += 1) {
        await expectInsideViewport(page, '[role="dialog"]');
        const action = step === 4
          ? page.getByRole('button', { name: 'Finish' })
          : page.getByRole('button', { name: 'Next' });
        await expect(action).toBeVisible();
        const actionBox = await action.boundingBox();
        expect(actionBox).not.toBeNull();
        expect(actionBox!.x).toBeGreaterThanOrEqual(0);
        expect(actionBox!.x + actionBox!.width).toBeLessThanOrEqual(width);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
        if (step < 4) await action.click();
      }
    });

    test('keeps search, close, and login controls onscreen for a long query', async ({ page }) => {
      await page.addInitScript(() => {
        window.localStorage.setItem('wigg:onboarding:state', JSON.stringify({ version: 1, completed: true, step: 0 }));
      });
      await page.goto('/dashboard', { waitUntil: 'domcontentloaded' });
      await page.getByRole('button', { name: 'Open site search' }).click();
      const input = page.getByRole('textbox', { name: 'Search the WIGG catalog' });
      await input.fill('Grand Theft Auto V: Story Mode');
      await input.press('Enter');
      await expect(page).toHaveURL(url => url.pathname === '/search' && url.searchParams.get('q') === 'Grand Theft Auto V: Story Mode');

      for (const locator of [page.getByRole('button', { name: 'Open site search' }), page.getByRole('button', { name: 'Log in' })]) {
        const box = await locator.boundingBox();
        expect(box).not.toBeNull();
        expect(box!.x).toBeGreaterThanOrEqual(0);
        expect(box!.x + box!.width).toBeLessThanOrEqual(width);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    });
  });
}
