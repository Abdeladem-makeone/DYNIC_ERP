/**
 * Phase 11 / M10 — Dettes fournisseurs / 3-way match.
 * Requiert le serveur sur le port 3000.
 */
import { describe, it, expect, beforeAll } from 'vitest';
import { req, loginAdmin, RUN_ID, today } from './helpers.mjs';

let t;
let prodId;
let achatId;
const REF = `M10-${RUN_ID}`;

const isoInDays = (n) => `${new Date(Date.now() + n * 86400000).toISOString().slice(0, 10)}T00:00:00.000Z`;

async function mkAchatRecu(total) {
  // total visé = 1 ligne, PU = total / 1.2 (TVA 20 %), qté 1
  const puHT = +(total / 1.2).toFixed(2);
  const a = await req('POST', '/achats', {
    fournisseur: `M10-fou-${RUN_ID}`, date: today(),
    lignes: [{ designation: `M10 art ${RUN_ID}`, produitId: prodId, quantite: 1, prixUnitaire: puHT, tva: 20 }],
    statut: 'COMMANDE',
  }, t);
  await req('POST', `/achats/${a.data.id}/reception`, {}, t);
  return a.data;
}

const mkLignes = (puHT) => [{ designation: `M10 art ${RUN_ID}`, quantite: 1, prixUnitaire: puHT, tva: 20 }];

beforeAll(async () => {
  t = await loginAdmin();
  const p = await req('POST', '/produits', {
    reference: REF, nom: `Produit M10 ${RUN_ID}`, prix: 100, tva: 20,
    type: 'PRODUIT_FINI', unite: 'pcs', gererStock: true, actif: true,
  }, t);
  prodId = p.data.id;
  const a = await mkAchatRecu(1200); // total BC ≈ 1200
  achatId = a.id;
});

describe('M10 — factures fournisseurs & 3-way match', () => {
  it('facture alignée sur le BC → matchStatut OK, statut A_PAYER + pièce comptable', async () => {
    if (!t) return;
    const r = await req('POST', '/factures-fournisseurs', {
      fournisseur: `M10-fou-${RUN_ID}`, achatId, date: today(), echeance: isoInDays(30),
      lignes: mkLignes(1000), // 1000 + 20 % = 1200 → écart nul
    }, t);
    expect(r.status).toBe(201);
    expect(r.data.numero).toMatch(/^FF-\d{4}-\d{4}$/);
    expect(r.data.matchStatut).toBe('OK');
    expect(r.data.statut).toBe('A_PAYER');
    expect(Number(r.data.total)).toBeCloseTo(1200, 2);

    // écriture comptable AC générée
    const ec = await req('GET', `/ecritures?sourceType=FACTURE_FRN&limit=200`, undefined, t);
    const lignes = ec.data.items.filter((e) => e.sourceId === r.data.id);
    expect(lignes.length).toBeGreaterThanOrEqual(2);
    const debit = lignes.reduce((s, e) => s + Number(e.debit ?? 0), 0);
    const credit = lignes.reduce((s, e) => s + Number(e.credit ?? 0), 0);
    expect(debit).toBeCloseTo(credit, 2);
  });

  it('facture avec écart significatif → LITIGE ; résolution → A_PAYER', async () => {
    if (!t) return;
    const r = await req('POST', '/factures-fournisseurs', {
      fournisseur: `M10-fou-${RUN_ID}`, achatId, date: today(),
      lignes: mkLignes(1500), // 1800 TTC vs BC 1200 → écart 600
    }, t);
    expect(r.status).toBe(201);
    expect(r.data.matchStatut).toBe('ECART');
    expect(r.data.statut).toBe('LITIGE');

    // paiement refusé tant que litige
    const pay = await req('POST', `/factures-fournisseurs/${r.data.id}/paiements`, { montant: 100, mode: 'VIREMENT', date: today() }, t);
    expect(pay.status).toBe(422);

    const resolve = await req('POST', `/factures-fournisseurs/${r.data.id}/resoudre-litige`, { accepter: true }, t);
    expect(resolve.status).toBe(200);
    expect(resolve.data.statut).toBe('A_PAYER');
  });

  it('règlement partiel puis solde → PARTIELLEMENT_PAYEE puis PAYEE', async () => {
    if (!t) return;
    const r = await req('POST', '/factures-fournisseurs', {
      fournisseur: `M10-fou-${RUN_ID}`, date: today(), echeance: isoInDays(15),
      lignes: mkLignes(500), // 600 TTC, sans BC
    }, t);
    expect(r.data.matchStatut).toBe('NON_RAPPROCHE');

    const p1 = await req('POST', `/factures-fournisseurs/${r.data.id}/paiements`, { montant: 200, mode: 'VIREMENT', date: today() }, t);
    expect(p1.status).toBe(201);
    expect(p1.data.facture.statut).toBe('PARTIELLEMENT_PAYEE');

    const p2 = await req('POST', `/factures-fournisseurs/${r.data.id}/paiements`, { montant: 400, mode: 'CHEQUE', date: today() }, t);
    expect(p2.data.facture.statut).toBe('PAYEE');

    // surpaiement refusé
    const p3 = await req('POST', `/factures-fournisseurs/${r.data.id}/paiements`, { montant: 50, mode: 'CASH', date: today() }, t);
    expect(p3.status).toBe(422);
  });

  it('échéancier + stats exposent la dette ouverte', async () => {
    if (!t) return;
    const stats = await req('GET', '/factures-fournisseurs/stats', undefined, t);
    expect(stats.status).toBe(200);
    expect(typeof stats.data.totalDu).toBe('number');

    const ech = await req('GET', '/factures-fournisseurs/echeancier', undefined, t);
    expect(ech.status).toBe(200);
    expect(ech.data.buckets).toHaveProperty('j0_30');
    expect(Array.isArray(ech.data.lignes)).toBe(true);
  });

  it('la trésorerie prévisionnelle intègre la dette fournisseur', async () => {
    if (!t) return;
    const r = await req('GET', '/tresorerie/previsionnel?jours=90', undefined, t);
    const out = r.data.flux.filter((f) => f.sens === 'out' && /Facture frn/.test(f.libelle));
    expect(out.length).toBeGreaterThanOrEqual(1);
  });
});
