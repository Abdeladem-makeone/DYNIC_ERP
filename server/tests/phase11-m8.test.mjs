/**
 * Phase 11 / M8 — États réglementaires (journal des ventes, aging, CA, TVA).
 * Requiert le serveur sur le port 3000.
 */
import { describe, it, expect, beforeAll } from 'vitest';
import { req, loginAdmin, RUN_ID, today } from './helpers.mjs';

let t;
let clientId;
let factureNumero;
const annee = new Date().getFullYear();
const debut = `${annee}-01-01`;
const fin = new Date().toISOString().slice(0, 10);

const isoDaysAgo = (n) => `${new Date(Date.now() - n * 86400000).toISOString().slice(0, 10)}T00:00:00.000Z`;

beforeAll(async () => {
  t = await loginAdmin();
  clientId = (await req('POST', '/clients', { nom: `M8-cli-${RUN_ID}`, type: 'ENTREPRISE', ice: `ICE${Date.now()}` }, t)).data.id;
  const f = await req('POST', '/factures', {
    clientId, date: today(), echeance: isoDaysAgo(45), statut: 'EN_ATTENTE',
    lignes: [
      { designation: `M8 A ${RUN_ID}`, quantite: 2, prixUnitaire: 500, tva: 20 },
      { designation: `M8 B ${RUN_ID}`, quantite: 1, prixUnitaire: 300, tva: 14 },
    ],
  }, t);
  factureNumero = f.data.numero;
});

describe('M8 — /api/rapports', () => {
  it('journal des ventes : la facture apparaît, ventilée par taux', async () => {
    if (!t) return;
    const r = await req('GET', `/rapports/journal-ventes?debut=${debut}&fin=${fin}`, undefined, t);
    expect(r.status).toBe(200);
    expect(r.data.taux).toEqual(expect.arrayContaining([20, 14]));
    const row = r.data.rows.find((x) => x.numero === factureNumero);
    expect(row).toBeTruthy();
    expect(row.baseParTaux['20']).toBeCloseTo(1000, 2);
    expect(row.baseParTaux['14']).toBeCloseTo(300, 2);
    expect(row.total).toBeCloseTo(1000 * 1.2 + 300 * 1.14, 2);
    expect(r.data.totaux.total).toBeGreaterThanOrEqual(row.total);
  });

  it('balance âgée : le reste dû tombe dans le bucket 31–60 j', async () => {
    if (!t) return;
    const r = await req('GET', '/rapports/aging-clients', undefined, t);
    expect(r.status).toBe(200);
    const row = r.data.rows.find((x) => x.client === `M8-cli-${RUN_ID}`);
    expect(row).toBeTruthy();
    const ttc = 1000 * 1.2 + 300 * 1.14;
    expect(row.j31_60).toBeCloseTo(ttc, 2);
    expect(row.total).toBeCloseTo(ttc, 2);
  });

  it('CA par période (mois) : période courante ≥ facture', async () => {
    if (!t) return;
    const r = await req('GET', `/rapports/ca?debut=${debut}&fin=${fin}&group=mois`, undefined, t);
    expect(r.status).toBe(200);
    expect(r.data.group).toBe('mois');
    const moisCourant = new Date().toISOString().slice(0, 7);
    const row = r.data.rows.find((x) => x.periode === moisCourant);
    expect(row).toBeTruthy();
    expect(row.ht).toBeGreaterThanOrEqual(1300);
  });

  it('déclaration TVA : collectée par taux + net', async () => {
    if (!t) return;
    const r = await req('GET', `/rapports/tva?annee=${annee}`, undefined, t);
    expect(r.status).toBe(200);
    const t20 = r.data.collectee.find((x) => x.taux === 20);
    const t14 = r.data.collectee.find((x) => x.taux === 14);
    expect(t20.taxe).toBeGreaterThanOrEqual(200);   // 1000 × 20 %
    expect(t14.taxe).toBeGreaterThanOrEqual(42);    // 300 × 14 %
    expect(r.data.net).toBeCloseTo(r.data.totalCollectee - r.data.totalDeductible, 2);
    expect(r.data.aVerser).toBe(Math.max(0, r.data.net));
  });
});
