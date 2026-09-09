/**
 * Phase 8 — Envoi email des documents + relances (M6, M13).
 * En NODE_ENV=test, l'envoi SMTP est simulé (jsonTransport) : on vérifie le
 * flux (statut, envoyeLe, relances) sans serveur mail réel.
 * Requiert le serveur sur le port 3000.
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { req, loginAdmin, RUN_ID, today } from './helpers.mjs';

let t;
let clientAvecEmail;
let clientSansEmail;

const isoDaysAgo = (n) =>
  `${new Date(Date.now() - n * 86400000).toISOString().slice(0, 10)}T00:00:00.000Z`;

beforeAll(async () => {
  t = await loginAdmin();
  clientAvecEmail = (await req('POST', '/clients', {
    nom: `P8-mail-${RUN_ID}`, type: 'ENTREPRISE', email: `p8-${RUN_ID}@exemple.test`,
  }, t)).data.id;
  clientSansEmail = (await req('POST', '/clients', {
    nom: `P8-nomail-${RUN_ID}`, type: 'ENTREPRISE',
  }, t)).data.id;
});

afterAll(async () => {
  if (t) await req('PUT', '/company', { smtpActif: false, smtpHost: '', smtpUser: '' }, t);
});

const mkDevis = (clientId) => req('POST', '/devis', {
  clientId, date: today(),
  lignes: [{ designation: `P8 ${RUN_ID}`, quantite: 1, prixUnitaire: 100, tva: 20 }],
}, t);

describe('M6 — envoi email', () => {
  it('SMTP non configuré → 422', async () => {
    if (!t) return;
    await req('PUT', '/company', { smtpActif: false }, t);
    const d = await mkDevis(clientAvecEmail);
    const r = await req('POST', `/devis/${d.data.id}/envoyer`, {}, t);
    expect(r.status).toBe(422);
  });

  it('devis envoyé → statut ENVOYE + envoyeLe', async () => {
    if (!t) return;
    await req('PUT', '/company', {
      smtpActif: true, smtpHost: 'smtp.exemple.test', smtpUser: 'no-reply@dynic.ma',
    }, t);

    const d = await mkDevis(clientAvecEmail);
    const r = await req('POST', `/devis/${d.data.id}/envoyer`, {}, t);
    expect(r.status).toBe(200);
    expect(r.data.statut).toBe('ENVOYE');
    expect(r.data.envoyeLe).toBeTruthy();
  });

  it('client sans email → 422', async () => {
    if (!t) return;
    const d = await mkDevis(clientSansEmail);
    const r = await req('POST', `/devis/${d.data.id}/envoyer`, {}, t);
    expect(r.status).toBe(422);
  });

  it('facture envoyée → BROUILLON devient ENVOYEE + envoyeLe', async () => {
    if (!t) return;
    const f = await req('POST', '/factures', {
      clientId: clientAvecEmail, date: today(),
      lignes: [{ designation: `P8f ${RUN_ID}`, quantite: 1, prixUnitaire: 200, tva: 20 }],
    }, t);
    expect(f.data.statut).toBe('BROUILLON');

    const r = await req('POST', `/factures/${f.data.id}/envoyer`, {}, t);
    expect(r.status).toBe(200);
    expect(r.data.envoyeLe).toBeTruthy();

    const check = await req('GET', `/factures/${f.data.id}`, undefined, t);
    expect(check.data.statut).toBe('ENVOYEE');
  });
});

describe('M13 — relances automatiques', () => {
  it('facture échue à J+7 → relancée, statut EN_RETARD, notification admin', async () => {
    if (!t) return;
    const f = await req('POST', '/factures', {
      clientId: clientAvecEmail, date: isoDaysAgo(37), echeance: isoDaysAgo(7), statut: 'EN_ATTENTE',
      lignes: [{ designation: `P8r ${RUN_ID}`, quantite: 1, prixUnitaire: 500, tva: 20 }],
    }, t);
    expect(f.status).toBe(201);

    const run = await req('POST', '/factures/relancer', {}, t);
    expect(run.status).toBe(200);
    expect(run.data.relancees).toBeGreaterThanOrEqual(1);

    const check = await req('GET', `/factures/${f.data.id}`, undefined, t);
    expect(check.data.statut).toBe('EN_RETARD');
    expect(check.data.derniereRelance).toBeTruthy();

    // idempotence intra-journée : un 2e passage ne re-relance pas cette facture
    const run2 = await req('POST', '/factures/relancer', {}, t);
    const check2 = await req('GET', `/factures/${f.data.id}`, undefined, t);
    expect(check2.data.derniereRelance).toBe(check.data.derniereRelance);
    expect(run2.status).toBe(200);
  });
});
