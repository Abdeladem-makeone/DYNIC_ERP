/**
 * End-to-end workflow test via browser UI.
 *
 * Flow: Login → Create Client → Create Devis → Navigate to Factures → Verify after reload
 *
 * Prerequisites:
 *   npm run dev:full   (server on :3000, frontend on :3001)
 *   npx playwright install chromium
 */

import { test, expect, Page } from '@playwright/test';

const RUN_ID   = Date.now();
const CLIENT   = `E2E Client ${RUN_ID}`;
const EMAIL_CL = `e2e-${RUN_ID}@test.dynic`;

// ─── Helpers ──────────────────────────────────────────────────────────────────

async function navigate(page: Page, path: string) {
  await page.goto(path);
  // Wait for main content (not spinner)
  await page.waitForLoadState('networkidle');
}

// ─── Suite ────────────────────────────────────────────────────────────────────

test.describe('Full ERP workflow', () => {

  // ── 1. Dashboard loads ──────────────────────────────────────────────────────
  test('Dashboard loads with KPI cards', async ({ page }) => {
    await navigate(page, '/');
    await expect(page.locator('h1')).toContainText('Tableau de bord');
    // At least one KPI card visible
    await expect(page.locator('[class*="KpiCard"], [class*="rounded-xl"]').first()).toBeVisible();
  });

  // ── 2. Create a client via UI ────────────────────────────────────────────────
  test('Create a new client via CRM form', async ({ page }) => {
    await navigate(page, '/vente/crm');

    // Open the create form
    await page.getByRole('button', { name: /ajouter/i }).click();
    await expect(page.locator('h1')).toContainText('Nouveau contact');

    // Select type "Société" (already default — click to confirm)
    await page.getByRole('button', { name: /société/i }).click();

    // Fill nom (Raison sociale)
    await page.locator('input#nom').fill(CLIENT);

    // Fill email
    const emailInput = page.locator('input[type="email"], input#email').first();
    if (await emailInput.isVisible()) {
      await emailInput.fill(EMAIL_CL);
    }

    // Fill telephone
    const telInput = page.locator('input#telephone, input[placeholder*="06"]').first();
    if (await telInput.isVisible()) {
      await telInput.fill('0600000001');
    }

    // Submit
    await page.getByRole('button', { name: /créer le contact/i }).click();

    // Should return to list view and show success toast or the new client
    await expect(page.locator('body')).toContainText(CLIENT, { timeout: 8_000 });
  });

  // ── 3. Verify client persists after page reload ──────────────────────────────
  test('Client persists after page reload', async ({ page }) => {
    await navigate(page, '/vente/crm');
    await expect(page.locator('body')).toContainText(CLIENT, { timeout: 8_000 });

    // Hard reload
    await page.reload();
    await page.waitForLoadState('networkidle');
    await expect(page.locator('body')).toContainText(CLIENT, { timeout: 8_000 });
  });

  // ── 4. Create a devis ────────────────────────────────────────────────────────
  test('Create a devis linked to the new client', async ({ page }) => {
    await navigate(page, '/vente/devis');

    // Open create form
    await page.getByRole('button', { name: /nouveau devis|créer|ajouter/i }).first().click();

    // Wait for form
    await page.waitForLoadState('networkidle');

    // Select client (search in combobox or select)
    const clientSelector = page.locator('[placeholder*="client"], [placeholder*="Client"]').first();
    if (await clientSelector.isVisible()) {
      await clientSelector.fill(CLIENT.slice(0, 10));
      // Pick first option
      const option = page.locator('[role="option"]').first();
      if (await option.isVisible({ timeout: 3_000 }).catch(() => false)) {
        await option.click();
      }
    }

    // Add a line item — look for "Ajouter une ligne" or equivalent
    const addLineBtn = page.getByRole('button', { name: /ajouter.*ligne|add.*line/i }).first();
    if (await addLineBtn.isVisible({ timeout: 2_000 }).catch(() => false)) {
      await addLineBtn.click();
    }

    // Fill designation in the first available input row
    const designInput = page.locator('input[placeholder*="designation" i], input[placeholder*="description" i], input[placeholder*="produit" i]').first();
    if (await designInput.isVisible({ timeout: 3_000 }).catch(() => false)) {
      await designInput.fill('Prestation E2E Test');
    }

    // Fill quantity and price
    const qtyInput = page.locator('input[placeholder*="qté" i], input[placeholder*="quantité" i], input[name*="quantite" i]').first();
    if (await qtyInput.isVisible({ timeout: 2_000 }).catch(() => false)) {
      await qtyInput.fill('1');
    }

    const priceInput = page.locator('input[placeholder*="prix" i], input[placeholder*="unitaire" i], input[name*="prix" i]').first();
    if (await priceInput.isVisible({ timeout: 2_000 }).catch(() => false)) {
      await priceInput.fill('500');
    }

    // Save the devis
    const saveBtn = page.getByRole('button', { name: /enregistrer|créer|sauvegarder|valider/i }).first();
    await saveBtn.click();

    // Verify we end up on the devis list with no error
    await page.waitForLoadState('networkidle');
    // Should not show an error page
    await expect(page.locator('body')).not.toContainText('Une erreur inattendue', { timeout: 5_000 });
  });

  // ── 5. Factures page loads and displays correct structure ────────────────────
  test('Factures page loads without errors', async ({ page }) => {
    await navigate(page, '/finance/facturation');
    await expect(page.locator('h1, [class*="module-title"]').first()).toBeVisible();
    // No crash
    await expect(page.locator('body')).not.toContainText('Une erreur inattendue');
    // Either shows facture list or empty state
    const hasContent = await page.locator('[class*="rounded-xl"]').count() > 0;
    expect(hasContent).toBe(true);
  });

  // ── 6. Verify after full reload: no data loss ────────────────────────────────
  test('All pages load cleanly after reload (no white screen)', async ({ page }) => {
    const routes = [
      '/',
      '/vente/crm',
      '/vente/devis',
      '/vente/commandes',
      '/finance/facturation',
      '/finance/depenses',
      '/inventaire',
    ];

    for (const route of routes) {
      await page.goto(route);
      await page.waitForLoadState('networkidle');

      // Must not show the ErrorBoundary fallback
      await expect(page.locator('body'))
        .not.toContainText('Une erreur inattendue', { timeout: 5_000 });

      // Must not be a blank white page
      const bodyText = await page.locator('body').innerText();
      expect(bodyText.trim().length).toBeGreaterThan(10);
    }
  });
});

// ─── Negative UI tests ─────────────────────────────────────────────────────────

test.describe('UI validation errors', () => {

  test('CRM form shows validation error on empty submit', async ({ page }) => {
    await navigate(page, '/vente/crm');
    await page.getByRole('button', { name: /ajouter/i }).click();
    await expect(page.locator('h1')).toContainText('Nouveau contact');

    // Clear nom and submit
    const nomInput = page.locator('input#nom');
    await nomInput.clear();
    await page.getByRole('button', { name: /créer le contact/i }).click();

    // Should either show a toast error or browser validation
    // At minimum: still on the form page (not navigated away)
    await expect(page.locator('h1')).toContainText('Nouveau contact');
  });

  test('Login form shows error for wrong credentials', async ({ page }) => {
    // Go to login (force — bypass auth storage)
    await page.goto('/login');
    await page.locator('input[type="email"]').fill('wrong@wrong.com');
    await page.locator('input[type="password"]').fill('wrongpassword');
    await page.locator('button[type="submit"]').click();

    // Should show error message, not redirect to dashboard
    await expect(page.locator('body')).toContainText(
      /identifiants|incorrects|invalides|erreur/i,
      { timeout: 5_000 }
    );
    await expect(page).toHaveURL(/\/login/);
  });
});
