/**
 * Phase 6 — Comptabilité partie double générée depuis les opérations (M1).
 * Requiert le serveur sur le port 3000.
 */
import { describe, it, expect, beforeAll } from 'vitest';
import { req, loginAdmin, RUN_ID, today } from './helpers.mjs';

let t;
let clientId;
let prodId;
const REF = `P6-${RUN_ID}`;
const annee = new Date().getFullYear();

const sum = (arr, k) => arr.reduce((s, x) => s + Number(x[k] ?? 0), 0);

async function ecrituresDe(sourceType, sourceId) {
  const r = await req('GET', `/ecritures?sourceType=${sourceType}&limit=500`, undefined, t);
  return (r.data.items || []).filter((e) => e.sourceId === sourceId);
}

beforeAll(async () => {
  t = await loginAdmin();
  clientId = (await req('POST', '/clients', { nom: `P6-cli-${RUN_ID}`, type: 'ENTREPRISE' }, t)).data.id;
  const p = await req('POST', '/produits', {
    reference: REF, nom: `Produit P6 ${RUN_ID}`, prix: 100, tva: 20,
    type: 'PRODUIT_FINI', unite: 'pcs', gererStock: true, vendable: true, actif: true,
  }, t);
  prodId = p.data.id;
  await req('POST', '/stock/ajuster', { produitId: prodId, quantite: 50, type: 'AJUSTEMENT' }, t);
});

describe('M1 — écritures de vente & encaissement', () => {
  it('facture confirmée → pièce 3421 / 7111 / 4455 équilibrée + idempotente', async () => {
    if (!t) return;
    const fac = await req('POST', '/factures', {
      clientId, date: today(), statut: 'EN_ATTENTE',
      lignes: [{ produitId: prodId, designation: `P6 ${RUN_ID}`, quantite: 4, prixUnitaire: 100, tva: 20 }],
    }, t);
    expect(fac.status).toBe(201);

    const ec = await ecrituresDe('FACTURE', fac.data.id);
    expect(ec.length).toBe(3);
    expect(sum(ec, 'debit')).toBeCloseTo(sum(ec, 'credit'), 2);
    expect(sum(ec, 'debit')).toBeCloseTo(480, 2);

    const c3421 = ec.find((e) => e.compte === '3421');
    const c7111 = ec.find((e) => e.compte === '7111');
    const c4455 = ec.find((e) => e.compte === '4455');
    expect(Number(c3421.debit)).toBeCloseTo(480, 2);
    expect(Number(c7111.credit)).toBeCloseTo(400, 2);
    expect(Number(c4455.credit)).toBeCloseTo(80, 2);
    expect(c3421.lettrage).toBe(fac.data.numero);

    // idempotence : re-confirmer ne recrée pas de pièce
    await req('PUT', `/factures/${fac.data.id}`, { statut: 'ENVOYEE' }, t);
    const ec2 = await ecrituresDe('FACTURE', fac.data.id);
    expect(ec2.length).toBe(3);
  });

  it('règlement → pièce 5141 / 3421 lettrée sur la facture', async () => {
    if (!t) return;
    const fac = await req('POST', '/factures', {
      clientId, date: today(), statut: 'EN_ATTENTE',
      lignes: [{ produitId: prodId, designation: `P6b ${RUN_ID}`, quantite: 2, prixUnitaire: 100, tva: 20 }],
    }, t);
    const pay = await req('POST', `/factures/${fac.data.id}/paiements`, {
      montant: 240, mode: 'VIREMENT', date: today(),
    }, t);
    expect(pay.status).toBe(201);

    const ec = await ecrituresDe('PAIEMENT', pay.data.paiement.id);
    expect(ec.length).toBe(2);
    expect(sum(ec, 'debit')).toBeCloseTo(sum(ec, 'credit'), 2);
    const banque = ec.find((e) => e.compte === '5141');
    const client = ec.find((e) => e.compte === '3421');
    expect(Number(banque.debit)).toBeCloseTo(240, 2);
    expect(Number(client.credit)).toBeCloseTo(240, 2);
    expect(client.lettrage).toBe(fac.data.numero);
  });

  it('avoir émis → pièce 7119 / 4455 / 3421 ; annulation → extourne', async () => {
    if (!t) return;
    const fac = await req('POST', '/factures', {
      clientId, date: today(), statut: 'EN_ATTENTE',
      lignes: [{ produitId: prodId, designation: `P6c ${RUN_ID}`, quantite: 3, prixUnitaire: 100, tva: 20 }],
    }, t);
    const av = await req('POST', `/factures/${fac.data.id}/avoir`, {}, t);
    expect(av.status).toBe(201);

    const ec = await ecrituresDe('AVOIR', av.data.id);
    expect(ec.length).toBe(3);
    expect(sum(ec, 'debit')).toBeCloseTo(sum(ec, 'credit'), 2);
    expect(Number(ec.find((e) => e.compte === '3421').credit)).toBeCloseTo(360, 2);

    await req('PUT', `/avoirs/${av.data.id}`, { statut: 'ANNULE' }, t);
    const ext = await ecrituresDe('EXTOURNE:AVOIR', av.data.id);
    expect(ext.length).toBe(3);
    expect(sum(ext, 'debit')).toBeCloseTo(sum(ext, 'credit'), 2);
  });

  it('dépense approuvée → pièce 6xxx / 4411', async () => {
    if (!t) return;
    const dep = await req('POST', '/depenses', {
      montant: 1200, categorie: 'LOYER', date: today(), fournisseur: `Bailleur ${RUN_ID}`,
    }, t);
    expect(dep.status).toBe(201);
    const ap = await req('POST', `/depenses/${dep.data.id}/approuver`, {}, t);
    expect(ap.status).toBe(200);

    const ec = await ecrituresDe('DEPENSE', dep.data.id);
    expect(ec.length).toBe(2);
    expect(sum(ec, 'debit')).toBeCloseTo(sum(ec, 'credit'), 2);
    expect(Number(ec.find((e) => e.compte === '6131').debit)).toBeCloseTo(1200, 2);
    expect(Number(ec.find((e) => e.compte === '4411').credit)).toBeCloseTo(1200, 2);
  });

  it('balance générale équilibrée & TVA collectée non nulle', async () => {
    if (!t) return;
    const bal = await req('GET', `/ecritures/balance?annee=${annee}`, undefined, t);
    expect(bal.status).toBe(200);
    const d = sum(bal.data, 'totalDebit');
    const c = sum(bal.data, 'totalCredit');
    expect(d).toBeCloseTo(c, 1);

    const tva = await req('GET', `/ecritures/tva?annee=${annee}`, undefined, t);
    expect(tva.status).toBe(200);
    expect(tva.data.collectee).toBeGreaterThan(0);
  });

  it('suppression d\'une écriture auto → 409', async () => {
    if (!t) return;
    const r = await req('GET', `/ecritures?sourceType=FACTURE&limit=1`, undefined, t);
    const id = r.data.items?.[0]?.id;
    if (!id) return;
    const del = await req('DELETE', `/ecritures/${id}`, undefined, t);
    expect(del.status).toBe(409);
  });
});
