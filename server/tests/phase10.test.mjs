/**
 * Phase 10 — pagination serveur + recherche + stats (UX-2).
 * Requiert le serveur sur le port 3000.
 */
import { describe, it, expect, beforeAll } from 'vitest';
import { req, loginAdmin, RUN_ID, today } from './helpers.mjs';

let t;
let clientId;
let numeros = [];

beforeAll(async () => {
  t = await loginAdmin();
  clientId = (await req('POST', '/clients', { nom: `P10-cli-${RUN_ID}`, type: 'ENTREPRISE' }, t)).data.id;
  for (let i = 0; i < 3; i++) {
    const f = await req('POST', '/factures', {
      clientId, date: today(),
      lignes: [{ designation: `P10 ${RUN_ID} #${i}`, quantite: 1, prixUnitaire: 100, tva: 20 }],
    }, t);
    numeros.push(f.data.numero);
  }
});

describe('UX-2 — pagination / recherche / stats', () => {
  it('page + limit → enveloppe { data, total, pages, page }', async () => {
    if (!t) return;
    const r = await req('GET', '/factures?page=1&limit=2', undefined, t);
    expect(r.status).toBe(200);
    expect(Array.isArray(r.data.data)).toBe(true);
    expect(r.data.data.length).toBeLessThanOrEqual(2);
    expect(r.data).toHaveProperty('total');
    expect(r.data).toHaveProperty('pages');
    expect(r.data.page).toBe(1);

    const p2 = await req('GET', '/factures?page=2&limit=2', undefined, t);
    expect(p2.data.page).toBe(2);
  });

  it('search filtre sur le numéro', async () => {
    if (!t) return;
    const cible = numeros[0];
    const r = await req('GET', `/factures?search=${encodeURIComponent(cible)}`, undefined, t);
    expect(r.status).toBe(200);
    expect(r.data.data.length).toBe(1);
    expect(r.data.data[0].numero).toBe(cible);
  });

  it('search sans correspondance → data vide', async () => {
    if (!t) return;
    const r = await req('GET', `/factures?search=ZZZ-inexistant-${RUN_ID}`, undefined, t);
    expect(r.status).toBe(200);
    expect(r.data.data.length).toBe(0);
    expect(r.data.total).toBe(0);
  });

  it('GET /factures/stats → agrégats', async () => {
    if (!t) return;
    const r = await req('GET', '/factures/stats', undefined, t);
    expect(r.status).toBe(200);
    for (const k of ['totalFacture', 'totalRegle', 'totalEnAttente', 'countRetard']) {
      expect(typeof r.data[k]).toBe('number');
    }
    expect(r.data.totalFacture).toBeGreaterThan(0);
  });
});
