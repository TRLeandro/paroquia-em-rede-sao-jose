import { defineConfig } from '@playwright/test';
const front = Number(process.env['E2E_FRONT_PORT'] ?? 4202);
const api = Number(process.env['E2E_API_PORT'] ?? 8000);
export default defineConfig({
  testDir: './e2e/real',
  testMatch: '**/*.spec.ts',
  outputDir: './test-results/real/artifacts',
  snapshotPathTemplate: '{testDir}/../visual/baselines/{projectName}/{arg}{ext}',
  workers: 1,
  fullyParallel: false,
  retries: 0,
  timeout: 60000,
  expect: { timeout: 10000 },
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report/real' }]],
  use: {
    actionTimeout: 15000,
    navigationTimeout: 30000,
    baseURL: `http://127.0.0.1:${front}`,
    timezoneId: 'America/Sao_Paulo',
    reducedMotion: 'reduce',
    viewport: { width: 1440, height: 1000 },
    // Tokens e dados pessoais não são anexados a traces de sucesso.
    trace: 'off',
    launchOptions: process.env['PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH']
      ? {
          executablePath: process.env['PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH'],
          args: ['--no-sandbox', '--disable-dev-shm-usage'],
        }
      : {},
  },
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
  webServer: [
    {
      command:
        process.env['E2E_EXTERNAL_DB'] === '1'
          ? 'node e2e/real/backend.mjs'
          : 'node e2e/real/podman.mjs && node e2e/real/backend.mjs',
      url: `http://127.0.0.1:${api}/api/schema/`,
      reuseExistingServer: false,
      timeout: 120000,
    },
    {
      command: 'node e2e/real/frontend.mjs',
      url: `http://127.0.0.1:${front}`,
      reuseExistingServer: false,
      timeout: 120000,
    },
  ],
});
