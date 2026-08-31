/**
 * Phase 4 — stock ⇄ facturation unifié (LOG-2/3/4).
 * Requiert le serveur sur le port 3000.
 */
import { describe, it, expect, beforeAll } from 'vitest';
import { req, loginAdmin, RUN_ID, today } from './helpers.mjs';

let t;
let clientId;
let prodId;
const REF = `P4-${RUN_ID}`;

async function stockDe(ref) {
  const r = await req('GET', `/stock?search=${encodeURIComponent(ref)}&limit=50`, undefined, t);
  const p = (r.data.items || []).find((x) => x.reference === ref);
  return p ? Number(p.stockTotal) : null;
}

beforeAll(async () => {
  t = await loginAdmin();
  clientId = (await req('POST', '/clients', { nom: `P4-cli-${RUN_ID}`, type: 'ENTREPRISE' }, t)).data.id;

  const p = await req('POST', '/produits', {
    reference: REF, nom: `Produit P4 ${RUN_ID}`, prix: 100, tva: 20,
    type: 'PRODUIT_FINI', unite: 'pcs', gererStock: true, vendable: true, actif: true,
  }, t);
  prodId = p.data.id;

  // Stock initial = 5
  await req('POST', '/stock/ajuster', { produitId: prodId, quantite: 5, type: 'AJUSTEMENT' }, t);
});

const mkFactureBrouillon = (qte) => req('POST', '/factures', {
  clientId, date: today(),
  lignes: [{ produitId: prodId, designation: `Produit P4 ${RUN_ID}`, quantite: qte, prixUnitaire: 100, tva: 20 }],
}, t);

describe('LOG-2/3 — le stock est engagé quand la facture est confirmée', () => {
  it('facture brouillon → stock inchangé ; passage EN_ATTENTE → stock décrémenté', async () => {
    if (!t) return;
    expect(await stockDe(REF)).toBe(5);

    const fac = await mkFactureBrouillon(3);
    expect(fac.status).toBe(201);
    expect(fac.data.statut).toBe('BROUILLON');
    expect(await stockDe(REF)).toBe(5); // brouillon : rien ne bouge

    const up = await req('PUT', `/factures/${fac.data.id}`, { statut: 'EN_ATTENTE' }, t);
    expect(up.status).toBe(200);
    expect(await stockDe(REF)).toBe(2); // 5 − 3

    // idempotence : re-confirmer ne re-décrémente pas
    await req('PUT', `/factures/${fac.data.id}`, { statut: 'ENVOYEE' }, t);
    expect(await stockDe(REF)).toBe(2);

    // LOG-4 — annulation → restitution
    const cancel = await req('PUT', `/factures/${fac.data.id}`, { statut: 'ANNULEE' }, t);
    expect(cancel.status).toBe(200);
    expect(await stockDe(REF)).toBe(5);
  });

  it('confirmer une facture au-delà du stock disponible → 422', async () => {
    if (!t) return;
    expect(await stockDe(REF)).toBe(5);
    const fac = await mkFactureBrouillon(10);
    expect(fac.status).toBe(201);
    const up = await req('PUT', `/factures/${fac.data.id}`, { statut: 'EN_ATTENTE' }, t);
    expect(up.status).toBe(422);
    expect(await stockDe(REF)).toBe(5); // rien décrémenté
  });
});
