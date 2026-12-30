import { defineConfig } from '@playwright/test';

const executablePath = process.env.WIGG_CHROMIUM;
const baseURL = executablePath ? 'http://127.0.0.1:4173' : process.env.WIGG_PREVIEW_URL;
if (!executablePath && (!baseURL || !/^https:\/\/wigg-[a-z0-9-]+\.vercel\.app$/.test(baseURL))) {
  throw new Error('Set WIGG_PREVIEW_URL to the WIGG Vercel preview origin');
}

export default defineConfig({
  testDir: './tests',
  testMatch: ['game-search.spec.ts', 'auth-return.spec.ts'],
  workers: 1,
  retries: 0,
  forbidOnly: true,
  timeout: 75000,
  expect: { timeout: 10000 },
  reporter: 'list',
  webServer: executablePath ? {
    command: 'npm run preview -- --host 127.0.0.1 --port 4173 --strictPort',
    url: baseURL,
  } : undefined,
  use: { launchOptions: { executablePath, args: ['--disable-gpu'] }, baseURL, browserName: 'chromium', screenshot: 'only-on-failure', actionTimeout: 12000 },
});
