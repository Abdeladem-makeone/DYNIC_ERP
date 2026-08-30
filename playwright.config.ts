import { defineConfig, devices } from '@playwright/test';

/**
 * Playwright configuration for DYNIC ERP end-to-end tests.
 *
 * Requires both server (port 3000) and frontend (port 3001) to be running.
 * Start with: npm run dev:full
 *
 * Auth state is saved to tests/e2e/.auth/user.json by the global setup.
 */
export default defineConfig({
  testDir:     './tests/e2e',
  outputDir:   './tests/e2e/results',

  // Run tests sequentially to avoid DB race conditions
  fullyParallel: false,
  workers:       1,

  // Retry once on CI
  retries: process.env.CI ? 1 : 0,

  reporter: [['html', { outputFolder: 'tests/e2e/report', open: 'never' }], ['list']],

  use: {
    baseURL:           'http://localhost:3001',
    trace:             'on-first-retry',
    screenshot:        'only-on-failure',
    video:             'retain-on-failure',
    actionTimeout:     10_000,
    navigationTimeout: 15_000,
  },

  projects: [
    // ── Auth setup (runs once before all tests) ────────────────────────────
    {
      name:    'setup',
      testMatch: '**/auth.setup.ts',
    },

    // ── Desktop Chrome ────────────────────────────────────────────────────
    {
      name:         'chromium',
      use: {
        ...devices['Desktop Chrome'],
        storageState: 'tests/e2e/.auth/user.json',
      },
      dependencies: ['setup'],
      testMatch:    '**/*.spec.ts',
    },
  ],
});
