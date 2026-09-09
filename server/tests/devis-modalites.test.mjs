/**
 * Devis — modalités de paiement (conditions) + bascule d'affichage.
 * Requiert le serveur sur le port 3000.
 */
import { describe, it, expect, beforeAll } from 'vitest';
import { req, loginAdmin, RUN_ID, today } from './helpers.mjs';

let t;
let clientId;

const mkDevis = (extra = {}) => req('POST', '/devis', {
  clientId, date: today(),
  lignes: [{ designation: `MP ${RUN_ID}`, quantite: 1, prixUnitaire: 1000, tva: 20 }],
  ...extra,
}, t);

beforeAll(async () => {
  t = await loginAdmin();
  clientId = (await req('POST', '/clients', { nom: `MP-cli-${RUN_ID}`, type: 'ENTREPRISE' }, t)).data.id;
});

describe('Devis — modalités de paiement', () => {
  it('conditions + conditionsVisibles persistées à la création', async () => {
    if (!t) return;
    const r = await mkDevis({ conditions: '50 % à la commande, 50 % à la livraison', conditionsVisibles: true });
    expect(r.status).toBe(201);
    const g = await req('GET', `/devis/${r.data.id}`, undefined, t);
    expect(g.data.conditions).toBe('50 % à la commande, 50 % à la livraison');
    expect(g.data.conditionsVisibles).toBe(true);
  });

  it('conditionsVisibles=false → masqué', async () => {
    if (!t) return;
    const r = await mkDevis({ conditions: 'Paiement comptant', conditionsVisibles: false });
    const g = await req('GET', `/devis/${r.data.id}`, undefined, t);
    expect(g.data.conditionsVisibles).toBe(false);
    expect(g.data.conditions).toBe('Paiement comptant');
  });

  it('valeur par défaut = true si non fournie', async () => {
    if (!t) return;
    const r = await mkDevis({ conditions: 'Acompte 30 %' });
    const g = await req('GET', `/devis/${r.data.id}`, undefined, t);
    expect(g.data.conditionsVisibles).toBe(true);
  });

  it('modification de la bascule après conversion en commande reste permise', async () => {
    if (!t) return;
    const d = await mkDevis({ conditions: 'X', conditionsVisibles: true });
    await req('PUT', `/devis/${d.data.id}`, { statut: 'ACCEPTE' }, t);
    await req('POST', `/devis/${d.data.id}/convertir`, {}, t);

    // le TEXTE reste verrouillé
    const lockText = await req('PUT', `/devis/${d.data.id}`, { conditions: 'Y' }, t);
    expect(lockText.status).toBe(409);

    // la BASCULE d'affichage reste modifiable
    const toggle = await req('PUT', `/devis/${d.data.id}`, { conditionsVisibles: false }, t);
    expect(toggle.status).toBe(200);
    const g = await req('GET', `/devis/${d.data.id}`, undefined, t);
    expect(g.data.conditionsVisibles).toBe(false);
  });

  it('/company expose un gabarit modalitesPaiement', async () => {
    if (!t) return;
    const r = await req('GET', '/company', undefined, t);
    expect(typeof r.data.modalitesPaiement).toBe('string');
  });
});
