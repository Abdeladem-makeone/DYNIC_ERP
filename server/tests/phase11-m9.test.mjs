/**
 * Phase 11 / M9 — RH : congés + soldes, contrats, heures sup, ébauche de paie.
 * Requiert le serveur sur le port 3000.
 */
import { describe, it, expect, beforeAll } from 'vitest';
import { req, loginAdmin, RUN_ID } from './helpers.mjs';

let t;
let employeId;
let roleId;
const annee = new Date().getUTCFullYear();

beforeAll(async () => {
  t = await loginAdmin();
  const roles = await req('GET', '/auth/roles', undefined, t);
  roleId = (Array.isArray(roles.data) ? roles.data : roles.data.items ?? [])[0]?.id;
  const e = await req('POST', '/employes', {
    nom: `M9-${RUN_ID}`, prenom: 'Test', email: `m9-${RUN_ID}@dynic.test`,
    roleId, salaireHoraire: 50, actif: true,
  }, t);
  employeId = e.data.id;
});

describe('M9 — congés & soldes', () => {
  it('demande → approbation décompte le solde et pose les présences CONGE', async () => {
    if (!t) return;
    const s0 = await req('GET', `/rh/soldes/${employeId}?annee=${annee}`, undefined, t);
    expect(s0.data.pris).toBe(0);
    expect(s0.data.restant).toBeCloseTo(s0.data.acquis, 2);

    // lundi → mercredi de la semaine prochaine (3 jours ouvrés)
    const base = new Date();
    base.setUTCDate(base.getUTCDate() + (8 - base.getUTCDay()) % 7 + 7); // un lundi futur
    const lundi = base.toISOString().slice(0, 10);
    const merc = new Date(base.getTime() + 2 * 86400000).toISOString().slice(0, 10);

    const dc = await req('POST', '/rh/conges', {
      employeId, type: 'CONGE_PAYE', dateDebut: lundi, dateFin: merc, motif: `M9 ${RUN_ID}`,
    }, t);
    expect(dc.status).toBe(201);
    expect(Number(dc.data.nbJours)).toBe(3);
    expect(dc.data.statut).toBe('DEMANDE');

    const dec = await req('POST', `/rh/conges/${dc.data.id}/decision`, { decision: 'APPROUVE' }, t);
    expect(dec.status).toBe(200);
    expect(dec.data.statut).toBe('APPROUVE');

    const s1 = await req('GET', `/rh/soldes/${employeId}?annee=${annee}`, undefined, t);
    expect(s1.data.pris).toBeCloseTo(3, 2);
    expect(s1.data.restant).toBeCloseTo(s1.data.acquis - 3, 2);

    // présence CONGE posée sur le lundi
    const pres = await req('GET', `/employes/presences?debut=${lundi}&fin=${merc}`, undefined, t);
    const items = pres.data.items ?? pres.data ?? [];
    const conge = items.filter((p) => p.employeId === employeId && p.statut === 'CONGE');
    expect(conge.length).toBeGreaterThanOrEqual(1);

    // annulation → solde rendu
    const ann = await req('POST', `/rh/conges/${dc.data.id}/annuler`, {}, t);
    expect(ann.status).toBe(200);
    const s2 = await req('GET', `/rh/soldes/${employeId}?annee=${annee}`, undefined, t);
    expect(s2.data.pris).toBeCloseTo(0, 2);
  });

  it('ajustement manuel du solde acquis', async () => {
    if (!t) return;
    const r = await req('PUT', `/rh/soldes/${employeId}`, { annee, acquis: 22 }, t);
    expect(r.status).toBe(200);
    expect(r.data.acquis).toBe(22);
    expect(r.data.restant).toBeCloseTo(22 - r.data.pris, 2);
  });

  it('décision invalide → 422', async () => {
    if (!t) return;
    const dc = await req('POST', '/rh/conges', {
      employeId, type: 'MALADIE', dateDebut: '2030-01-07', dateFin: '2030-01-08',
    }, t);
    const bad = await req('POST', `/rh/conges/${dc.data.id}/decision`, { decision: 'PEUT_ETRE' }, t);
    expect(bad.status).toBe(422);
  });
});

describe('M9 — contrats & paie', () => {
  it('crée un contrat', async () => {
    if (!t) return;
    const r = await req('POST', '/rh/contrats', {
      employeId, type: 'CDI', dateDebut: '2025-01-01', salaireMensuel: 8000, poste: 'Testeur',
    }, t);
    expect(r.status).toBe(201);
    expect(Number(r.data.salaireMensuel)).toBe(8000);
  });

  it('ébauche de paie du mois : brut / CNSS / net cohérents', async () => {
    if (!t) return;
    const mois = new Date().toISOString().slice(0, 7);
    const r = await req('GET', `/rh/paie?mois=${mois}`, undefined, t);
    expect(r.status).toBe(200);
    expect(r.data.avertissement).toMatch(/[Ee]stimation/);
    const row = r.data.rows.find((x) => x.employeId === employeId);
    expect(row).toBeTruthy();
    // contrat 8000 → brut ~8000, CNSS plafonnée 6000×4.48 %
    expect(row.brut).toBeGreaterThanOrEqual(8000);
    expect(row.cnss).toBeCloseTo(6000 * 0.0448, 1);
    expect(row.netEstime).toBeLessThan(row.brut);
    expect(r.data.totaux.netEstime).toBeGreaterThan(0);
  });

  it('heures sup : rapport structuré', async () => {
    if (!t) return;
    const r = await req('GET', '/rh/heures-sup', undefined, t);
    expect(r.status).toBe(200);
    expect(Array.isArray(r.data.rows)).toBe(true);
    expect(typeof r.data.total).toBe('number');
  });
});
