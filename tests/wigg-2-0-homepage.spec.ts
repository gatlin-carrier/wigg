import { expect, test, type Page } from '@playwright/test';

/**
 * Mock ONLY external HTTP boundaries. Local Vite preview assets are allowed through;
 * every external origin is fulfilled or aborted inside this browser context so no
 * production Supabase writes or external search calls ever happen.
 */
async function mockExternalBoundaries(page: Page) {
  await page.route('**/*', async (route) => {
    const requestUrl = route.request().url();
    if (
      requestUrl.startsWith('http://localhost:4173') ||
      requestUrl.startsWith('http://127.0.0.1:4173') ||
      requestUrl.startsWith('data:') ||
      requestUrl.startsWith('blob:')
    ) {
      await route.continue();
      return;
    }

    if (requestUrl.includes('/functions/v1/')) {
      let payload: unknown;
      if (requestUrl.includes('smart-search')) {
        payload = {
          decision: { mode: 'disambiguate', confidence: 0, why: ['No results found'] },
          primary: {
            title_id: 'empty:unknown:mock',
            display_title: 'No match',
            type: 'movie',
            providers: {},
          },
          alternatives: [],
        };
      } else if (requestUrl.includes('search-games') || requestUrl.includes('fetch-popular-games')) {
        payload = { games: [] };
      } else {
        payload = { results: [], genres: [] };
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(payload),
      });
      return;
    }

    if (requestUrl.includes('/rest/v1/')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: '[]',
      });
      return;
    }

    if (requestUrl.includes('/auth/v1/')) {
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

function parseRgb(color: string): [number, number, number] | null {
  const match = color.match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/);
  if (!match) return null;
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

function compositeOver(foreground: string, backdrop: [number, number, number]): [number, number, number] | null {
  const match = foreground.match(
    /rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+))?\s*\)/,
  );
  if (!match) return null;
  const alpha = match[4] === undefined ? 1 : Number(match[4]);
  return [
    Number(match[1]) * alpha + backdrop[0] * (1 - alpha),
    Number(match[2]) * alpha + backdrop[1] * (1 - alpha),
    Number(match[3]) * alpha + backdrop[2] * (1 - alpha),
  ];
}

function relativeLuminance([r, g, b]: [number, number, number]): number {
  const [lr, lg, lb] = [r, g, b].map((channel) => {
    const c = channel / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
}

function contrastRatio(a: [number, number, number], b: [number, number, number]): number {
  const [hi, lo] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

for (const width of [640, 1024]) {
  test(`wrapped title stays clear of the highlight at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 820 });
    await mockExternalBoundaries(page);
    await page.goto('/');
    const heading = page.getByRole('heading', { level: 1, name: 'When does it get good?' });
    await expect(heading).toBeVisible();
    await page.evaluate(async () => { await document.fonts.ready; });
    const first = await heading.getByText('When does it', { exact: true }).boundingBox();
    const mark = await heading.getByText('get good?', { exact: true }).boundingBox();
    if (mark!.x < first!.x + first!.width) {
      expect(mark!.y).toBeGreaterThanOrEqual(first!.y + first!.height + 3);
    }
  });
}

for (const width of [320, 390]) {
  test.describe(`WIGG 2.0 homepage at ${width}px`, () => {
    test.use({ viewport: { width, height: 700 }, hasTouch: true, isMobile: true });

    test('shows question, search, and shortcuts immediately with 44px targets and no overflow or tour', async ({
      page,
    }) => {
      await mockExternalBoundaries(page);
      await page.goto('/?ff=wigg-2-0', { waitUntil: 'domcontentloaded' });

      const heading = page.getByRole('heading', { level: 1, name: 'When does it get good?' });
      const searchInput = page.getByRole('searchbox', { name: /search for a title/i });
      const searchButton = page.getByRole('button', { name: 'Search', exact: true });
      const shortcuts = ['Games', 'TV', 'Movies', 'Books'].map((label) =>
        page.getByRole('link', { name: label, exact: true }),
      );

      await expect(heading).toBeVisible();
      await page.evaluate(async () => { await document.fonts.ready; });
      const firstLine = await heading.getByText('When does it', { exact: true }).boundingBox();
      const highlight = await heading.getByText('get good?', { exact: true }).boundingBox();
      expect(highlight!.y).toBeGreaterThanOrEqual(firstLine!.y + firstLine!.height + 3);
      await expect(searchInput).toBeVisible();
      await expect(page.getByRole('dialog')).toHaveCount(0);

      const controls = [searchInput, searchButton, ...shortcuts];
      for (const control of controls) {
        await expect(control).toBeVisible();
        const box = await control.boundingBox();
        expect(box).not.toBeNull();
        // Immediately visible without scrolling past the first screen.
        expect(box!.y).toBeGreaterThanOrEqual(0);
        expect(box!.y + box!.height).toBeLessThanOrEqual(700);
        expect(box!.x).toBeGreaterThanOrEqual(0);
        expect(box!.x + box!.width).toBeLessThanOrEqual(width);
        // 44px mobile touch targets.
        expect(box!.height).toBeGreaterThanOrEqual(44);
        expect(box!.width).toBeGreaterThanOrEqual(44);
      }

      const noOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      );
      expect(noOverflow).toBe(true);

      // Dark navy identity on the page surface, gradients not used on the hero section.
      const surfaceBg = await page.evaluate(() => {
        const el = document.querySelector('#main-content > div') as HTMLElement | null;
        return el ? window.getComputedStyle(el).backgroundColor : '';
      });
      const rgb = parseRgb(surfaceBg);
      expect(rgb).not.toBeNull();
      expect(rgb![2]).toBeGreaterThan(rgb![0]); // blue above red
      expect(rgb![0] + rgb![1] + rgb![2]).toBeLessThan(150); // dark navy

      const heroBgImage = await page.evaluate(() => {
        const hero = document.querySelector('section[aria-labelledby="hero-heading"]');
        return hero ? window.getComputedStyle(hero).backgroundImage : '';
      });
      expect(heroBgImage === 'none' || !heroBgImage.includes('linear-gradient')).toBe(true);
    });
  });
}

test.describe('WIGG 2.0 homepage keyboard, query, and hint behavior', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('gives the theme toggle a 44px target and visible icon contrast on the dark navy surface', async ({
    page,
  }) => {
    await mockExternalBoundaries(page);
    await page.goto('/?ff=wigg-2-0', { waitUntil: 'domcontentloaded' });

    const toggle = page.getByRole('button', { name: 'Toggle theme' });
    await expect(toggle).toBeVisible();
    const box = await toggle.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.height).toBeGreaterThanOrEqual(44);
    expect(box!.width).toBeGreaterThanOrEqual(44);

    const colors = await toggle.evaluate((el) => {
      const style = window.getComputedStyle(el);
      const surface = document.querySelector('#main-content > div');
      const surfaceBg = surface ? window.getComputedStyle(surface).backgroundColor : 'rgb(20, 22, 49)';
      return { fg: style.color, bg: style.backgroundColor, surfaceBg };
    });
    const fg = parseRgb(colors.fg);
    const surface = parseRgb(colors.surfaceBg);
    const bg = surface ? compositeOver(colors.bg, surface) : null;
    expect(fg).not.toBeNull();
    expect(bg).not.toBeNull();
    expect(contrastRatio(fg!, bg!)).toBeGreaterThanOrEqual(3);
  });

  test('reaches category shortcuts by keyboard with visible focus and activates them with Enter', async ({
    page,
  }) => {
    await mockExternalBoundaries(page);
    await page.goto('/?ff=wigg-2-0', { waitUntil: 'domcontentloaded' });

    const searchInput = page.getByRole('searchbox', { name: /search for a title/i });
    await searchInput.focus();
    const searchBar = page.locator('form[aria-label="Title search"]');
    const focusShadow = await searchBar.evaluate(
      (el) => window.getComputedStyle(el).boxShadow,
    );
    expect(focusShadow).toContain('243, 193, 58');

    const gamesLink = page.getByRole('link', { name: 'Games', exact: true });
    const gamesHandle = await gamesLink.elementHandle();
    expect(gamesHandle).not.toBeNull();

    let reachedByTab = false;
    for (let i = 0; i < 10; i++) {
      await page.keyboard.press('Tab');
      const active = await page.evaluate(
        (el) => document.activeElement === el,
        gamesHandle,
      );
      if (active) {
        reachedByTab = true;
        break;
      }
    }
    expect(reachedByTab).toBe(true);

    const linkFocusStyles = await gamesLink.evaluate((el) => ({
      boxShadow: window.getComputedStyle(el).boxShadow,
      outlineWidth: window.getComputedStyle(el).outlineWidth,
      outlineStyle: window.getComputedStyle(el).outlineStyle,
    }));
    const hasVisibleFocus =
      linkFocusStyles.boxShadow !== 'none' ||
      (linkFocusStyles.outlineStyle !== 'none' && parseFloat(linkFocusStyles.outlineWidth) > 0);
    expect(hasVisibleFocus).toBe(true);

    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(
      (url) => url.pathname === '/search' && url.searchParams.get('type') === 'games',
    );
  });

  test('preserves exact typed query in URL and visible results field via keyboard Enter', async ({
    page,
  }) => {
    await mockExternalBoundaries(page);
    const exactQuery = 'Grand Theft Auto V: Story Mode';
    await page.goto('/?ff=wigg-2-0', { waitUntil: 'domcontentloaded' });

    const searchInput = page.getByRole('searchbox', { name: /search for a title/i });
    await searchInput.fill(exactQuery);
    await searchInput.press('Enter');

    await expect(page).toHaveURL(
      (url) => url.pathname === '/search' && url.searchParams.get('q') === exactQuery,
    );

    await page.getByRole('button', { name: 'Open site search' }).click();
    await expect(
      page.getByLabel('Search the WIGG catalog').locator('visible=true'),
    ).toHaveValue(exactQuery);
  });

  test('persists dismissed hints across page reload and never opens the five-step tour', async ({
    page,
  }) => {
    await mockExternalBoundaries(page);
    await page.goto('/?ff=wigg-2-0', { waitUntil: 'domcontentloaded' });

    const dismissButton = page.getByRole('button', { name: 'Dismiss tip' });
    await expect(dismissButton).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);

    await dismissButton.click();
    await expect(dismissButton).toHaveCount(0);

    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('button', { name: 'Dismiss tip' })).toHaveCount(0);
    await expect(page.getByRole('searchbox', { name: /search for a title/i })).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });
});

test.describe('WIGG 2.0 homepage desktop results field and flag-off guard', () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test('keeps legacy homepage at / when the flag is off', async ({ page }) => {
    await mockExternalBoundaries(page);
    await page.goto('/', { waitUntil: 'domcontentloaded' });

    await expect(page.getByRole('button', { name: /Explore Dashboard/i })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Games', exact: true })).toHaveCount(0);
  });

  test('shows exact query in desktop results search field after submitting from 2.0 homepage', async ({
    page,
  }) => {
    await mockExternalBoundaries(page);
    const exactQuery = 'Elden Ring';
    await page.goto('/?ff=wigg-2-0', { waitUntil: 'domcontentloaded' });

    await page.getByRole('searchbox', { name: /search for a title/i }).fill(exactQuery);
    await page.getByRole('button', { name: 'Search', exact: true }).click();

    await expect(page).toHaveURL(
      (url) => url.pathname === '/search' && url.searchParams.get('q') === exactQuery,
    );
    await expect(
      page.getByLabel('Search the WIGG catalog').locator('visible=true'),
    ).toHaveValue(exactQuery);
  });
});


test.describe('WIGG 2.0 homepage editorial polish and motion craft', () => {
  test('focuses search with / in the browser and keeps its exact accessible name', async ({
    page,
  }) => {
    await mockExternalBoundaries(page);
    await page.goto('/?ff=wigg-2-0', { waitUntil: 'domcontentloaded' });

    const searchInput = page.getByRole('searchbox', {
      name: 'Search for a title',
      exact: true,
    });
    await expect(searchInput).toBeVisible();

    await page.keyboard.press('/');
    await expect(searchInput).toBeFocused();
    await expect(searchInput).toHaveValue('');
  });

  test('shows a decorative / keycap inside search on desktop without polluting its label', async ({
    page,
  }) => {
    await mockExternalBoundaries(page);
    await page.goto('/?ff=wigg-2-0', { waitUntil: 'domcontentloaded' });

    const keycap = page.locator('form[aria-label="Title search"] kbd');
    await expect(keycap).toBeVisible();
    await expect(keycap).toHaveText('/');
    await expect(keycap).toHaveAttribute('aria-hidden', 'true');
  });

  test('reserves a gradient highlight for the emphasized question phrase', async ({ page }) => {
    await mockExternalBoundaries(page);
    await page.goto('/?ff=wigg-2-0', { waitUntil: 'domcontentloaded' });

    const emphasis = page.locator('h1 em');
    await expect(emphasis).toHaveText('get good?');
    const bgImage = await emphasis.evaluate(
      (el) => window.getComputedStyle(el).backgroundImage,
    );
    expect(bgImage).toContain('gradient');
  });

  test('renders the question in editorial serif on its child spans and supporting copy in Geist', async ({
    page,
  }) => {
    await mockExternalBoundaries(page);
    await page.goto('/?ff=wigg-2-0', { waitUntil: 'domcontentloaded' });

    const fontFamilies = await page.evaluate(() => {
      const h1 = document.querySelector('h1');
      const lead = h1?.querySelector('span');
      const em = h1?.querySelector('em');
      const subcopy = h1?.nextElementSibling;
      const read = (el: Element | null | undefined) =>
        el ? window.getComputedStyle(el).fontFamily : '';
      return {
        lead: read(lead),
        em: read(em),
        subcopy: read(subcopy),
      };
    });

    expect(fontFamilies.lead).toContain('Instrument Serif');
    expect(fontFamilies.em).toContain('Instrument Serif');
    expect(fontFamilies.subcopy).toContain('Geist');
  });

  test('draws the pacing curve only when reduced motion is not requested', async ({ page }) => {
    await mockExternalBoundaries(page);
    await page.goto('/?ff=wigg-2-0', { waitUntil: 'domcontentloaded' });

    const curvePath = page.getByTestId('pacing-curve').locator('.wigg-curve-path');
    await expect(curvePath).toBeAttached();
    const normalMotionAnimation = await curvePath.evaluate(
      (el) => window.getComputedStyle(el).animationName,
    );
    expect(normalMotionAnimation).not.toBe('none');

    await page.emulateMedia({ reducedMotion: 'reduce' });
    const reducedMotionAnimation = await curvePath.evaluate(
      (el) => window.getComputedStyle(el).animationName,
    );
    expect(reducedMotionAnimation).toBe('none');
  });
});
