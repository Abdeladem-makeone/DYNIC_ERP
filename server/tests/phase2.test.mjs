/**
 * Phase 2 — verrous documents & statuts dérivés (LOG-5, 6, 10, 12).
 * Requiert le serveur sur le port 3000.
 */
import { describe, it, expect, beforeAll } from 'vitest';
import { req, loginAdmin, RUN_ID, today } from './helpers.mjs';

let t;
beforeAll(async () => { try { t = await loginAdmin(); } catch (e) { console.warn(e.message); } });

const mkClient = async (suffix) => {
  const r = await req('POST', '/clients', {
    nom: `P2-${suffix}-${RUN_ID}`, type: 'ENTREPRISE',
  }, t);
  return r.data.id;
};
const mkDevis = async (clientId, extra = {}) => {
  const r = await req('POST', '/devis', {
    clientId, date: today(), validite: today(),
    lignes: [{ designation: 'Ligne A', quantite: 2, prixUnitaire: 1000, tva: 20 }],
    ...extra,
  }, t);
  return r.data;
};

describe('LOG-12 — remise globale appliquée aux totaux', () => {
  it('remiseGlobal 10% → total = lignes × 0,9 × 1,2', async () => {
    if (!t) return;
    const clientId = await mkClient('rg');
    const d = await mkDevis(clientId, { remiseGlobal: 10 });
    // 2 × 1000 = 2000 HT ; −10% = 1800 ; +20% TVA = 2160
    expect(Math.round(Number(d.total))).toBe(2160);
    expect(Math.round(Number(d.montantTva))).toBe(360);
  });
});

describe('LOG-5 — devis verrouillé après conversion', () => {
  it('PUT lignes sur un devis converti → 409', async () => {
    if (!t) return;
    const clientId = await mkClient('lock');
    const d = await mkDevis(clientId);
    await req('PUT', `/devis/${d.id}`, { statut: 'ACCEPTE' }, t);
    const conv = await req('POST', `/devis/${d.id}/convertir`, undefined, t);
    expect(conv.status).toBe(201);

    const bad = await req('PUT', `/devis/${d.id}`, {
      lignes: [{ designation: 'Modif interdite', quantite: 1, prixUnitaire: 5, tva: 20 }],
    }, t);
    expect(bad.status).toBe(409);

    // les notes restent modifiables
    const ok = await req('PUT', `/devis/${d.id}`, { notes: 'note ok' }, t);
    expect(ok.status).toBe(200);
  });
});

describe('LOG-6 — statut de règlement non saisissable', () => {
  it('PUT facture { statut: PAYEE } → 422', async () => {
    if (!t) return;
    const clientId = await mkClient('log6');
    const fac = await req('POST', '/factures', {
      clientId, date: today(),
      lignes: [{ designation: 'L', quantite: 1, prixUnitaire: 100, tva: 20 }],
    }, t);
    expect(fac.status).toBe(201);
    const bad = await req('PUT', `/factures/${fac.data.id}`, { statut: 'PAYEE' }, t);
    expect(bad.status).toBe(422);
    const badP = await req('PUT', `/factures/${fac.data.id}`, { statut: 'PARTIELLEMENT_PAYEE' }, t);
    expect(badP.status).toBe(422);
    const ok = await req('PUT', `/factures/${fac.data.id}`, { statut: 'EN_RETARD' }, t);
    expect(ok.status).toBe(200);
  });
});

describe('LOG-10 — suppression client rattaché refusée', () => {
  it('DELETE client avec un devis → 409', async () => {
    if (!t) return;
    const clientId = await mkClient('del');
    await mkDevis(clientId);
    const del = await req('DELETE', `/clients/${clientId}`, undefined, t);
    expect(del.status).toBe(409);
    expect(String(del.data?.error || '')).toMatch(/Inactif|rattaché/i);
  });
});
