import { defineConfig, devices } from '@playwright/test';

// Serves the production Pages build through the GitHub Pages emulation (shared/scripts/pages-preview.mjs).
const PORT = Number(process.env['E2E_PORT'] ?? 4173);
const BASE_PATH = '/signuture-demo/';

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env['CI'],
  retries: process.env['CI'] ? 1 : 0,
  reporter: process.env['CI'] ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    trace: 'on-first-retry',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    command: `node scripts/pages-preview.mjs --dir dist/signuture-demo/browser --base ${BASE_PATH} --port ${PORT}`,
    url: `http://127.0.0.1:${PORT}${BASE_PATH}`,
    reuseExistingServer: !process.env['CI'],
    timeout: 30_000,
  },
});
