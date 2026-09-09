/**
 * Phase 11 / M14 — Trésorerie prévisionnelle.
 * Requiert le serveur sur le port 3000.
 */
import { describe, it, expect, beforeAll } from 'vitest';
import { req, loginAdmin, RUN_ID, today } from './helpers.mjs';

let t;
let clientId;

const isoInDays = (n) =>
  `${new Date(Date.now() + n * 86400000).toISOString().slice(0, 10)}T00:00:00.000Z`;

beforeAll(async () => {
  t = await loginAdmin();
  clientId = (await req('POST', '/clients', { nom: `M14-cli-${RUN_ID}`, type: 'ENTREPRISE' }, t)).data.id;
  // Facture non soldée, échéance dans 20 j → encaissement attendu
  await req('POST', '/factures', {
    clientId, date: today(), echeance: isoInDays(20), statut: 'EN_ATTENTE',
    lignes: [{ designation: `M14 ${RUN_ID}`, quantite: 1, prixUnitaire: 1000, tva: 20 }],
  }, t);
  // Dépense en attente → décaissement attendu
  await req('POST', '/depenses', {
    montant: 400, categorie: 'MATERIEL', date: isoInDays(10), fournisseur: `M14-fou-${RUN_ID}`,
  }, t);
});

describe('M14 — /api/tresorerie/previsionnel', () => {
  it('renvoie une projection structurée', async () => {
    if (!t) return;
    const r = await req('GET', '/tresorerie/previsionnel?jours=90', undefined, t);
    expect(r.status).toBe(200);
    const d = r.data;
    expect(typeof d.soldeActuel).toBe('number');
    expect(Array.isArray(d.serie)).toBe(true);
    expect(d.serie.length).toBeGreaterThan(1);
    expect(Array.isArray(d.horizons)).toBe(true);
    expect(d.horizons[0]).toHaveProperty('soldeProjete');
    expect(Array.isArray(d.flux)).toBe(true);
    expect(typeof d.alerte).toBe('boolean');
  });

  it('intègre la facture (encaissement) et la dépense (décaissement) attendus', async () => {
    if (!t) return;
    const r = await req('GET', '/tresorerie/previsionnel?jours=90', undefined, t);
    const h90 = r.data.horizons.find((x) => x.jours === 90);
    expect(h90.encaissements).toBeGreaterThanOrEqual(1200); // 1000 + TVA 20 %
    expect(h90.decaissements).toBeGreaterThanOrEqual(400);

    const h30 = r.data.horizons.find((x) => x.jours === 30);
    // solde projeté = solde actuel + enc(≤N j) − dec(≤N j)
    expect(h30.soldeProjete).toBeCloseTo(r.data.soldeActuel + h30.encaissements - h30.decaissements, 2);
  });

  it('borne le paramètre jours (7..365)', async () => {
    if (!t) return;
    const r = await req('GET', '/tresorerie/previsionnel?jours=99999', undefined, t);
    expect(r.status).toBe(200);
    expect(r.data.jours).toBe(365);
  });
});
