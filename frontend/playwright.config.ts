import { defineConfig } from '@playwright/test';
const mockPort = Number(process.env['PLAYWRIGHT_MOCK_PORT'] ?? 4200);

export default defineConfig({
  testDir: './e2e',
  testIgnore: ['**/http.spec.ts', '**/real/**'],
  outputDir: './test-results/mock',
  workers: 2,
  fullyParallel: true,
  forbidOnly: !!process.env['CI'],
  retries: process.env['CI'] ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report/mock' }]],
  use: {
    baseURL: `http://127.0.0.1:${mockPort}`,
    trace: 'retain-on-failure',
    launchOptions: process.env['PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH']
      ? {
          executablePath: process.env['PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH'],
          args: ['--no-sandbox', '--disable-dev-shm-usage'],
        }
      : {},
  },
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
  webServer: {
    command: `npm start -- --configuration mock --host 127.0.0.1 --port ${mockPort}`,
    url: `http://127.0.0.1:${mockPort}`,
    timeout: 120000,
    reuseExistingServer: !process.env['CI'],
  },
});
