/**
 * Playwright global auth setup.
 * Logs in once as admin and saves session state to .auth/user.json.
 * All other test files load this saved state — no repeated logins.
 */

import { test as setup, expect } from '@playwright/test';
import path from 'path';

const AUTH_FILE = path.join(__dirname, '.auth/user.json');

const EMAIL    = process.env.TEST_EMAIL    || 'admin@dynic.ma';
const PASSWORD = process.env.TEST_PASSWORD || 'Admin@2026';

setup('authenticate as admin', async ({ page }) => {
  await page.goto('/login');

  // Fill login form
  await page.locator('input[type="email"]').fill(EMAIL);
  await page.locator('input[type="password"]').fill(PASSWORD);
  await page.locator('button[type="submit"]').click();

  // Wait for redirect to dashboard (not login page anymore)
  await expect(page).not.toHaveURL(/\/login/, { timeout: 10_000 });

  // Persist sessionStorage token via localStorage bridge
  // (sessionStorage is per-tab, Playwright storageState captures localStorage + cookies)
  // We also save cookies for the refresh token
  await page.context().storageState({ path: AUTH_FILE });
});
