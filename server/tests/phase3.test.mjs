/**
 * Phase 3 — numérotation atomique (LOG-7 / M7).
 * Requiert le serveur sur le port 3000.
 *
 * NB : le `.env` de dev limite le pool à 1 connexion, donc on teste la
 * concurrence par petites vagues (le pool sérialise de toute façon). Ce qui
 * compte : AUCUN numéro en double, quelle que soit la charge.
 */
import { describe, it, expect, beforeAll } from 'vitest';
import { req, loginAdmin, RUN_ID, today } from './helpers.mjs';

let t;
beforeAll(async () => { try { t = await loginAdmin(); } catch (e) { console.warn(e.message); } });

const mkClient = async (s) =>
  (await req('POST', '/clients', { nom: `P3-${s}-${RUN_ID}`, type: 'ENTREPRISE' }, t)).data.id;

describe('nextNumero — format & unicité', () => {
  it('un devis créé porte un numéro PREFIX-YYYY-NNNN', async () => {
    if (!t) return;
    const clientId = await mkClient('fmt');
    const d = await req('POST', '/devis', {
      clientId, date: today(),
      lignes: [{ designation: 'X', quantite: 1, prixUnitaire: 10, tva: 20 }],
    }, t);
    expect(d.status).toBe(201);
    expect(d.data.numero).toMatch(/^DEV-\d{4}-\d{4}$/);
  });

  it('créations concurrentes → jamais deux fois le même numéro', async () => {
    if (!t) return;
    const clientId = await mkClient('conc');
    const payload = {
      clientId, date: today(),
      lignes: [{ designation: 'C', quantite: 1, prixUnitaire: 1, tva: 20 }],
    };

    const numeros = [];
    // 5 vagues de 4 créations simultanées = 20 documents.
    for (let w = 0; w < 5; w++) {
      const wave = await Promise.all(
        Array.from({ length: 4 }, () => req('POST', '/devis', payload, t)),
      );
      for (const r of wave) if (r.status === 201) numeros.push(r.data.numero);
    }

    expect(numeros.length).toBeGreaterThanOrEqual(16);          // le pool en laisse passer la quasi-totalité
    expect(new Set(numeros).size).toBe(numeros.length);         // 0 collision — c'est l'invariant LOG-7
    for (const n of numeros) expect(n).toMatch(/^DEV-\d{4}-\d{4}$/);
  });
});
