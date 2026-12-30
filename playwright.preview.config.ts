import { defineConfig } from '@playwright/test';

const baseURL = process.env.WIGG_PREVIEW_URL;
if (!baseURL || !/^https:\/\/wigg-[a-z0-9-]+\.vercel\.app$/.test(baseURL)) {
  throw new Error('Set WIGG_PREVIEW_URL to the WIGG Vercel preview origin');
}

export default defineConfig({
  testDir: './tests',
  testMatch: 'game-search.spec.ts',
  workers: 1,
  retries: 0,
  forbidOnly: true,
  timeout: 75000,
  expect: { timeout: 10000 },
  reporter: 'list',
  use: { baseURL, browserName: 'chromium', screenshot: 'only-on-failure', actionTimeout: 12000 },
});
