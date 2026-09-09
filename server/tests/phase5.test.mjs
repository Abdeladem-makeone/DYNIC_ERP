/**
 * Phase 5 — Avoirs / notes de crédit (M2, LOG-4).
 * Requiert le serveur sur le port 3000.
 */
import { describe, it, expect, beforeAll } from 'vitest';
import { req, loginAdmin, RUN_ID, today } from './helpers.mjs';

let t;
let clientId;
let prodId;
const REF = `P5-${RUN_ID}`;

async function stockDe(ref) {
  const r = await req('GET', `/stock?search=${encodeURIComponent(ref)}&limit=50`, undefined, t);
  const p = (r.data.items || []).find((x) => x.reference === ref);
  return p ? Number(p.stockTotal) : null;
}

async function mkFactureConfirmee(qte) {
  const f = await req('POST', '/factures', {
    clientId, date: today(),
    lignes: [{ produitId: prodId, designation: `Produit P5 ${RUN_ID}`, quantite: qte, prixUnitaire: 100, tva: 20 }],
  }, t);
  await req('PUT', `/factures/${f.data.id}`, { statut: 'EN_ATTENTE' }, t);
  return f.data;
}

beforeAll(async () => {
  t = await loginAdmin();
  clientId = (await req('POST', '/clients', { nom: `P5-cli-${RUN_ID}`, type: 'ENTREPRISE' }, t)).data.id;

  const p = await req('POST', '/produits', {
    reference: REF, nom: `Produit P5 ${RUN_ID}`, prix: 100, tva: 20,
    type: 'PRODUIT_FINI', unite: 'pcs', gererStock: true, vendable: true, actif: true,
  }, t);
  prodId = p.data.id;

  await req('POST', '/stock/ajuster', { produitId: prodId, quantite: 20, type: 'AJUSTEMENT' }, t);
});

describe('LOG-4 — avoir total depuis une facture', () => {
  it('émet un avoir : stock restitué, facture soldée par l\'avoir', async () => {
    if (!t) return;
    const stockAvant = await stockDe(REF); // 20
    const fac = await mkFactureConfirmee(5);
    expect(await stockDe(REF)).toBe(stockAvant - 5); // vente engagée

    const av = await req('POST', `/factures/${fac.id}/avoir`, {}, t);
    expect(av.status).toBe(201);
    expect(av.data.statut).toBe('EMIS');
    expect(av.data.numero).toMatch(/^AVR-\d{4}-\d{4}$/);
    expect(Number(av.data.total)).toBeCloseTo(600, 2); // 5 × 100 + TVA 20%

    // stock revenu à son niveau d'avant la facture
    expect(await stockDe(REF)).toBe(stockAvant);

    // facture : dû imputé → PAYEE
    const f2 = await req('GET', `/factures/${fac.id}`, undefined, t);
    expect(f2.data.statut).toBe('PAYEE');
    expect(Number(f2.data.montantPaye)).toBeCloseTo(Number(f2.data.total), 2);

    // annulation de l'avoir → tout revient en arrière
    const cancel = await req('PUT', `/avoirs/${av.data.id}`, { statut: 'ANNULE' }, t);
    expect(cancel.status).toBe(200);
    expect(cancel.data.statut).toBe('ANNULE');
    expect(await stockDe(REF)).toBe(stockAvant - 5);

    const f3 = await req('GET', `/factures/${fac.id}`, undefined, t);
    expect(Number(f3.data.montantPaye)).toBeCloseTo(0, 2);
  });

  it('avoir partiel : seule la quantité créditée revient en stock', async () => {
    if (!t) return;
    const stockAvant = await stockDe(REF);
    const fac = await mkFactureConfirmee(6);
    expect(await stockDe(REF)).toBe(stockAvant - 6);

    const av = await req('POST', `/factures/${fac.id}/avoir`, {
      motif: 'Retour partiel',
      lignes: [{ produitId: prodId, designation: `Produit P5 ${RUN_ID}`, quantite: 2, prixUnitaire: 100, tva: 20 }],
    }, t);
    expect(av.status).toBe(201);
    expect(Number(av.data.total)).toBeCloseTo(240, 2);
    expect(await stockDe(REF)).toBe(stockAvant - 6 + 2);

    const f2 = await req('GET', `/factures/${fac.id}`, undefined, t);
    expect(Number(f2.data.montantPaye)).toBeCloseTo(240, 2);
    expect(f2.data.statut).toBe('PARTIELLEMENT_PAYEE');
  });

  it('supprimer un avoir émis → 409 ; liste filtrable par client', async () => {
    if (!t) return;
    const list = await req('GET', `/avoirs?clientId=${clientId}&limit=50`, undefined, t);
    expect(list.status).toBe(200);
    expect(list.data.data.length).toBeGreaterThanOrEqual(1);

    const emis = list.data.data.find((a) => a.statut === 'EMIS');
    if (emis) {
      const del = await req('DELETE', `/avoirs/${emis.id}`, undefined, t);
      expect(del.status).toBe(409);
    }
  });

  it('avoir sur facture inexistante → 404', async () => {
    if (!t) return;
    const r = await req('POST', '/factures/facture-inexistante-xyz/avoir', {}, t);
    expect(r.status).toBe(404);
  });
});
