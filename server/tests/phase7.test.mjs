/**
 * Phase 7 — Facturation partielle / situations (LOG-9, M4).
 * Requiert le serveur sur le port 3000.
 */
import { describe, it, expect, beforeAll } from 'vitest';
import { req, loginAdmin, RUN_ID, today } from './helpers.mjs';

let t;
let clientId;

const LIGNES = [
  { designation: 'Prestation A', quantite: 2, prixUnitaire: 1000, tva: 20, remise: 0 },
  { designation: 'Prestation B', quantite: 1, prixUnitaire: 500,  tva: 20, remise: 10 },
];
// sousTotal 2450 · TVA 490 · total 2940

async function mkCommande() {
  const r = await req('POST', '/commandes', {
    clientId, objet: `P7 ${RUN_ID}`, date: today(), lignes: LIGNES,
  }, t);
  expect(r.status).toBe(201);
  return r.data;
}

beforeAll(async () => {
  t = await loginAdmin();
  clientId = (await req('POST', '/clients', { nom: `P7-cli-${RUN_ID}`, type: 'ENTREPRISE' }, t)).data.id;
});

describe('LOG-9 — facturation en plusieurs fois', () => {
  it('30 % puis solde → 2 factures, reste à facturer = 0', async () => {
    if (!t) return;
    const cmd = await mkCommande();
    expect(Number(cmd.total)).toBeCloseTo(2940, 2);

    const f1 = await req('POST', `/commandes/${cmd.id}/facturer`, { mode: 'pourcentage', valeur: 30 }, t);
    expect(f1.status).toBe(201);
    expect(Number(f1.data.total)).toBeCloseTo(882, 0); // 2940 × 30 %

    let c = await req('GET', `/commandes/${cmd.id}`, undefined, t);
    expect(Number(c.data.resteAFacturer)).toBeCloseTo(2058, 0);
    expect(c.data.pourcentageFacture).toBeCloseTo(30, 0);

    const f2 = await req('POST', `/commandes/${cmd.id}/facturer`, { mode: 'solde' }, t);
    expect(f2.status).toBe(201);
    expect(Number(f2.data.total)).toBeCloseTo(2058, 0);

    c = await req('GET', `/commandes/${cmd.id}`, undefined, t);
    expect(Number(c.data.resteAFacturer)).toBeLessThan(1);
    expect(c.data.factures.length).toBe(2);
    const somme = c.data.factures.reduce((s, f) => s + Number(f.total), 0);
    expect(somme).toBeCloseTo(2940, 0);

    // 3e tentative → plus rien à facturer
    const f3 = await req('POST', `/commandes/${cmd.id}/facturer`, {}, t);
    expect(f3.status).toBe(409);
  });

  it('sur-facturation refusée', async () => {
    if (!t) return;
    const cmd = await mkCommande();
    const r = await req('POST', `/commandes/${cmd.id}/facturer`, { mode: 'pourcentage', valeur: 150 }, t);
    expect(r.status).toBe(422);
  });

  it('mode lignes : quantité > commande → 422 ; sous-ensemble valide → facture partielle', async () => {
    if (!t) return;
    const cmd = await mkCommande();
    const full = await req('GET', `/commandes/${cmd.id}`, undefined, t);
    const ligneA = full.data.lignes.find((l) => l.designation === 'Prestation A');

    const trop = await req('POST', `/commandes/${cmd.id}/facturer`, {
      mode: 'lignes', lignes: [{ ligneId: ligneA.id, quantite: 5 }],
    }, t);
    expect(trop.status).toBe(422);

    const ok = await req('POST', `/commandes/${cmd.id}/facturer`, {
      mode: 'lignes', lignes: [{ ligneId: ligneA.id, quantite: 1 }],
    }, t);
    expect(ok.status).toBe(201);
    expect(Number(ok.data.total)).toBeCloseTo(1200, 2); // 1 × 1000 + TVA 20 %

    const c = await req('GET', `/commandes/${cmd.id}`, undefined, t);
    expect(Number(c.data.resteAFacturer)).toBeCloseTo(1740, 0);
  });

  it('commande annulée → 422', async () => {
    if (!t) return;
    const cmd = await mkCommande();
    await req('PUT', `/commandes/${cmd.id}`, { statut: 'ANNULEE' }, t);
    const r = await req('POST', `/commandes/${cmd.id}/facturer`, { mode: 'solde' }, t);
    expect(r.status).toBe(422);
  });
});
