/**
 * Intégration WhatsApp (Meta Cloud API).
 * En NODE_ENV=test l'envoi est simulé (dry-run) : on vérifie le flux, pas Meta.
 * Requiert le serveur sur le port 3000.
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { req, loginAdmin, RUN_ID, today } from './helpers.mjs';

let t;
let clientTel;
let clientSansTel;

const mkFacture = (clientId, statut) => req('POST', '/factures', {
  clientId, date: today(), ...(statut ? { statut } : {}),
  lignes: [{ designation: `WA ${RUN_ID}`, quantite: 1, prixUnitaire: 300, tva: 20 }],
}, t);

beforeAll(async () => {
  t = await loginAdmin();
  clientTel = (await req('POST', '/clients', {
    nom: `WA-tel-${RUN_ID}`, type: 'ENTREPRISE', telephone: '0612345678',
  }, t)).data.id;
  clientSansTel = (await req('POST', '/clients', { nom: `WA-notel-${RUN_ID}`, type: 'ENTREPRISE' }, t)).data.id;
});

afterAll(async () => {
  if (t) await req('PUT', '/company', { whatsappActif: false, whatsappPhoneId: '' }, t);
});

describe('WhatsApp', () => {
  it('lien wa.me pré-rempli : numéro marocain normalisé en E.164', async () => {
    if (!t) return;
    const f = await mkFacture(clientTel);
    const r = await req('GET', `/factures/${f.data.id}/whatsapp-lien`, undefined, t);
    expect(r.status).toBe(200);
    expect(r.data.lien).toMatch(/^https:\/\/wa\.me\/212612345678\?text=/);
  });

  it('envoi WhatsApp sans configuration → 422', async () => {
    if (!t) return;
    await req('PUT', '/company', { whatsappActif: false }, t);
    const f = await mkFacture(clientTel);
    const r = await req('POST', `/factures/${f.data.id}/whatsapp`, {}, t);
    expect(r.status).toBe(422);
  });

  it('WhatsApp configuré → envoi simulé, facture ENVOYEE + envoyeLe', async () => {
    if (!t) return;
    await req('PUT', '/company', {
      whatsappActif: true, whatsappPhoneId: '111111111', whatsappToken: 'TESTTOKEN',
    }, t);

    const f = await mkFacture(clientTel); // BROUILLON par défaut
    const r = await req('POST', `/factures/${f.data.id}/whatsapp`, {}, t);
    expect(r.status).toBe(200);
    expect(r.data._whatsapp.dryRun).toBe(true);
    expect(r.data._whatsapp.to).toBe('212612345678');
    expect(r.data.envoyeLe).toBeTruthy();

    const chk = await req('GET', `/factures/${f.data.id}`, undefined, t);
    expect(chk.data.statut).toBe('ENVOYEE'); // BROUILLON → ENVOYEE à l'envoi
  });

  it('client sans numéro → 422', async () => {
    if (!t) return;
    const f = await mkFacture(clientSansTel);
    const r = await req('POST', `/factures/${f.data.id}/whatsapp`, {}, t);
    expect(r.status).toBe(422);
  });

  it('devis : envoi WhatsApp simulé', async () => {
    if (!t) return;
    const d = await req('POST', '/devis', {
      clientId: clientTel, date: today(),
      lignes: [{ designation: `WA-dev ${RUN_ID}`, quantite: 1, prixUnitaire: 100, tva: 20 }],
    }, t);
    const r = await req('POST', `/devis/${d.data.id}/whatsapp`, {}, t);
    expect(r.status).toBe(200);
    expect(r.data.statut).toBe('ENVOYE');
  });

  it('/company n\'expose jamais le token en clair', async () => {
    if (!t) return;
    const r = await req('GET', '/company', undefined, t);
    expect(r.data.whatsappToken).toBeUndefined();
    expect(r.data.whatsappTokenDefini).toBe(true);
  });
});
