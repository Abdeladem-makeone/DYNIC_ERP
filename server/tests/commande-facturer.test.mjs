/**
 * Tests — Conversion Commande → Facture
 *
 * Vérifie que POST /commandes/:id/facturer produit une facture
 * identique à la commande (client + lignes + totaux).
 *
 * Requires: npm run server (port 3000)
 */

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { req, loginAdmin, today, RUN_ID, cleanup } from './helpers.mjs';

let token;
const created = [];

beforeAll(async () => {
  token = await loginAdmin();
});

afterAll(async () => {
  await cleanup(token, created);
});

// ─── Helpers ──────────────────────────────────────────────────────────────────

let _clientSeq = 0;
async function createClient() {
  const uid = `${RUN_ID}-${++_clientSeq}`;
  const r = await req('POST', '/clients', {
    nom:       `Client-${uid}`,
    email:     `client-${uid}@test.dynic`,
    telephone: '0600000000',
  }, token);
  expect(r.status).toBe(201);
  created.push(`/clients/${r.data.id}`);
  return r.data;
}

async function createCommande(clientId, lignes) {
  const r = await req('POST', '/commandes', {
    clientId,
    objet:  `CMD-test-${RUN_ID}`,
    date:   today(),
    lignes,
  }, token);
  expect(r.status).toBe(201);
  created.push(`/commandes/${r.data.id}`);
  return r.data;
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('POST /commandes/:id/facturer', () => {

  it('crée une facture avec le bon client et les 2 lignes copiées', async () => {
    const client = await createClient();

    const lignes = [
      { designation: 'Prestation A', quantite: 2, prixUnitaire: 1000, tva: 20, remise: 0 },
      { designation: 'Prestation B', quantite: 1, prixUnitaire: 500,  tva: 20, remise: 10 },
    ];

    const commande = await createCommande(client.id, lignes);

    // Facturer
    const r = await req('POST', `/commandes/${commande.id}/facturer`, {}, token);
    expect(r.status, `Erreur: ${JSON.stringify(r.data)}`).toBe(201);

    const facture = r.data;
    created.push(`/factures/${facture.id}`);

    // Client correct
    expect(facture.clientId).toBe(client.id);
    expect(facture.client).toBeDefined();
    expect(facture.client.id).toBe(client.id);
    expect(facture.client.nom).toBe(client.nom);

    // Lignes copiées — même nombre
    expect(facture.lignes).toBeDefined();
    expect(facture.lignes).toHaveLength(2);

    // Ligne 0 — "Prestation A"
    const l0 = facture.lignes.find(l => l.designation === 'Prestation A');
    expect(l0).toBeDefined();
    expect(Number(l0.quantite)).toBe(2);
    expect(Number(l0.prixUnitaire)).toBe(1000);
    expect(Number(l0.tva)).toBe(20);

    // Ligne 1 — "Prestation B" avec remise
    const l1 = facture.lignes.find(l => l.designation === 'Prestation B');
    expect(l1).toBeDefined();
    expect(Number(l1.quantite)).toBe(1);
    expect(Number(l1.prixUnitaire)).toBe(500);
    expect(Number(l1.remise)).toBe(10);

    // Totaux identiques à la commande
    expect(Number(facture.total)).toBeCloseTo(Number(commande.total), 1);
    expect(Number(facture.sousTotal)).toBeCloseTo(Number(commande.sousTotal), 1);
    expect(Number(facture.montantTva)).toBeCloseTo(Number(commande.montantTva), 1);

    // La commande passe EN_COURS
    const cmdR = await req('GET', `/commandes/${commande.id}`, undefined, token);
    expect(cmdR.data.statut).toBe('EN_COURS');
  });

  it('retourne 409 si la commande est déjà facturée', async () => {
    const client = await createClient();
    const commande = await createCommande(client.id, [
      { designation: 'Article unique', quantite: 1, prixUnitaire: 200, tva: 20 },
    ]);

    // Première facturation
    const r1 = await req('POST', `/commandes/${commande.id}/facturer`, {}, token);
    expect(r1.status).toBe(201);
    created.push(`/factures/${r1.data.id}`);

    // Deuxième tentative → 409
    const r2 = await req('POST', `/commandes/${commande.id}/facturer`, {}, token);
    expect(r2.status).toBe(409);
    expect(r2.data).toHaveProperty('error');
  });

  it('retourne 404 pour un id inexistant', async () => {
    const r = await req('POST', '/commandes/id-qui-nexiste-pas/facturer', {}, token);
    expect(r.status).toBe(404);
    expect(r.data).toHaveProperty('error');
  });

  it('retourne 422 pour une commande annulée', async () => {
    const client = await createClient();
    const commande = await createCommande(client.id, [
      { designation: 'Produit test', quantite: 1, prixUnitaire: 100, tva: 20 },
    ]);

    // Annuler la commande
    await req('PUT', `/commandes/${commande.id}`, { statut: 'ANNULEE' }, token);

    // Tentative de facturation
    const r = await req('POST', `/commandes/${commande.id}/facturer`, {}, token);
    expect(r.status).toBe(422);
    expect(r.data).toHaveProperty('error');
  });

});
