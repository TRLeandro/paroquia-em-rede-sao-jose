import { defineConfig } from '@playwright/test';
import base from './playwright.config';
const httpPort = Number(process.env['PLAYWRIGHT_HTTP_PORT'] ?? 4201);
export default defineConfig({
  ...base,
  testMatch: '**/http.spec.ts',
  testIgnore: [],
  outputDir: './test-results/http',
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report/http' }]],
  use: { ...base.use, baseURL: `http://127.0.0.1:${httpPort}` },
  webServer: {
    command: 'node e2e/serve-production.mjs',
    url: `http://127.0.0.1:${httpPort}`,
    reuseExistingServer: !process.env['CI'],
  },
});
