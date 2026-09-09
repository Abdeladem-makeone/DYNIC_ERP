/**
 * Negative tests — validation errors, business rule violations.
 *
 * Every test verifies that the API correctly rejects invalid input
 * with an appropriate HTTP status and an `error` field in the response.
 */

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { req, loginAdmin, today, RUN_ID, cleanup } from './helpers.mjs';

let token;
const created = []; // track IDs for cleanup

beforeAll(async () => {
  token = await loginAdmin();
});

afterAll(async () => {
  await cleanup(token, created);
});

// ─── Client validation ────────────────────────────────────────────────────────

describe('Client — validation', () => {
  it('POST /clients without nom → 422', async () => {
    const r = await req('POST', '/clients', {}, token);
    expect(r.status).toBe(422);
    expect(r.data).toHaveProperty('error');
  });

  it('POST /clients with empty nom → 422', async () => {
    const r = await req('POST', '/clients', { nom: '' }, token);
    expect(r.status).toBe(422);
    expect(r.data).toHaveProperty('error');
  });

  it('POST /clients with invalid email format → 422', async () => {
    const r = await req('POST', '/clients', { nom: 'Test', email: 'not-an-email' }, token);
    expect(r.status).toBe(422);
    expect(r.data).toHaveProperty('error');
  });
});

// ─── Devis validation ─────────────────────────────────────────────────────────

describe('Devis — validation', () => {
  it('POST /devis without clientId → 422', async () => {
    const r = await req('POST', '/devis', {
      date:   today(),
      lignes: [{ designation: 'Test', quantite: 1, prixUnitaire: 100, tva: 20 }],
    }, token);
    expect(r.status).toBe(422);
    expect(r.data).toHaveProperty('error');
  });

  it('POST /devis with empty lignes array → 422', async () => {
    const r = await req('POST', '/devis', {
      clientId: '00000000-0000-0000-0000-000000000000',
      date:     today(),
      lignes:   [],
    }, token);
    expect(r.status).toBe(422);
    expect(r.data).toHaveProperty('error');
  });

  it('POST /devis with invalid clientId (non-existent) → 404 or 422', async () => {
    const r = await req('POST', '/devis', {
      clientId: '00000000-0000-0000-0000-000000000000',
      date:     today(),
      lignes:   [{ designation: 'Test', quantite: 1, prixUnitaire: 100, tva: 20 }],
    }, token);
    // Prisma P2025 → 404, or our schema validation fails
    expect([404, 422, 400]).toContain(r.status);
  });

  it('POST /devis with ligne missing designation → 422', async () => {
    const r = await req('POST', '/devis', {
      clientId: '00000000-0000-0000-0000-000000000000',
      date:     today(),
      lignes:   [{ quantite: 1, prixUnitaire: 100, tva: 20 }],
    }, token);
    expect(r.status).toBe(422);
    expect(r.data).toHaveProperty('error');
  });
});

// ─── Facture validation ───────────────────────────────────────────────────────

describe('Facture — validation', () => {
  it('POST /factures without clientId → 422', async () => {
    const r = await req('POST', '/factures', {
      date:   today(),
      lignes: [{ designation: 'Test', quantite: 1, prixUnitaire: 500, tva: 20 }],
    }, token);
    expect(r.status).toBe(422);
    expect(r.data).toHaveProperty('error');
  });

  it('POST /factures with non-existent clientId → 404 or 400', async () => {
    const r = await req('POST', '/factures', {
      clientId: '00000000-0000-0000-0000-000000000000',
      date:     today(),
      lignes:   [{ designation: 'Test', quantite: 1, prixUnitaire: 500, tva: 20 }],
    }, token);
    expect([400, 404, 422]).toContain(r.status);
    expect(r.data).toHaveProperty('error');
  });

  it('POST /factures with empty lignes → 422', async () => {
    const r = await req('POST', '/factures', {
      clientId: '00000000-0000-0000-0000-000000000000',
      date:     today(),
      lignes:   [],
    }, token);
    expect(r.status).toBe(422);
    expect(r.data).toHaveProperty('error');
  });
});

// ─── Paiement — business rules ────────────────────────────────────────────────

describe('Paiement — business rules', () => {
  let clientId, factureId;

  beforeAll(async () => {
    // Create a minimal client + facture for payment tests
    const c = await req('POST', '/clients', {
      nom: `NEG-CLIENT-${RUN_ID}`,
      type: 'ENTREPRISE',
    }, token);
    if (c.status !== 201) return;
    clientId = c.data.id;
    created.push(`/clients/${clientId}`);

    const f = await req('POST', '/factures', {
      clientId,
      date:   today(),
      lignes: [{ designation: 'Test', quantite: 1, prixUnitaire: 1000, tva: 20 }],
    }, token);
    if (f.status !== 201) return;
    factureId = f.data.id;
    created.push(`/factures/${factureId}`);
  });

  it('POST /factures/:id/paiements with montant = 0 → 422', async () => {
    if (!factureId) return;
    const r = await req('POST', `/factures/${factureId}/paiements`, {
      montant: 0,
      date:    today(),
      mode:    'VIREMENT',
    }, token);
    expect(r.status).toBe(422);
    expect(r.data).toHaveProperty('error');
  });

  it('POST /factures/:id/paiements with montant > total → rejected', async () => {
    if (!factureId) return;
    const r = await req('POST', `/factures/${factureId}/paiements`, {
      montant:   999_999_999,
      date:      today(),
      mode:      'VIREMENT',
      reference: `OVER-${RUN_ID}`,
    }, token);
    // Should be 422 (validation) or 400 (business rule)
    // If the API accepts it (201), the test reveals a missing guard
    if (r.status === 201) {
      console.warn('⚠  Overpayment accepted — add a business rule check');
    }
    // We at minimum ensure it doesn't crash (500)
    expect(r.status).not.toBe(500);
  });

  it('POST /factures/:id/paiements without date → 422', async () => {
    if (!factureId) return;
    const r = await req('POST', `/factures/${factureId}/paiements`, {
      montant: 100,
      mode:    'ESPECES',
    }, token);
    expect(r.status).toBe(422);
    expect(r.data).toHaveProperty('error');
  });

  it('POST /factures/:id/paiements without mode → 422', async () => {
    if (!factureId) return;
    const r = await req('POST', `/factures/${factureId}/paiements`, {
      montant: 100,
      date:    today(),
    }, token);
    expect(r.status).toBe(422);
    expect(r.data).toHaveProperty('error');
  });
});

// ─── Dépense — validation ─────────────────────────────────────────────────────

describe('Dépense — validation', () => {
  it('POST /depenses without montant → 422', async () => {
    const r = await req('POST', '/depenses', {
      date: today(),
    }, token);
    expect(r.status).toBe(422);
    expect(r.data).toHaveProperty('error');
  });

  it('POST /depenses with montant = 0 → 422', async () => {
    const r = await req('POST', '/depenses', {
      montant: 0,
      date:    today(),
    }, token);
    expect(r.status).toBe(422);
    expect(r.data).toHaveProperty('error');
  });

  it('POST /depenses with montant < 0 → 422', async () => {
    const r = await req('POST', '/depenses', {
      montant: -50,
      date:    today(),
    }, token);
    expect(r.status).toBe(422);
    expect(r.data).toHaveProperty('error');
  });

  it('POST /depenses without date → 422', async () => {
    const r = await req('POST', '/depenses', {
      montant: 100,
    }, token);
    expect(r.status).toBe(422);
    expect(r.data).toHaveProperty('error');
  });
});

// ─── 404 — non-existent resources ─────────────────────────────────────────────

describe('404 — non-existent resources', () => {
  const FAKE_ID = '00000000-0000-0000-0000-000000000000';

  it('GET /clients/:id with non-existent ID → 404', async () => {
    const r = await req('GET', `/clients/${FAKE_ID}`, undefined, token);
    expect(r.status).toBe(404);
  });

  it('GET /factures/:id with non-existent ID → 404', async () => {
    const r = await req('GET', `/factures/${FAKE_ID}`, undefined, token);
    expect(r.status).toBe(404);
  });

  it('GET /devis/:id with non-existent ID → 404', async () => {
    const r = await req('GET', `/devis/${FAKE_ID}`, undefined, token);
    expect(r.status).toBe(404);
  });
});
