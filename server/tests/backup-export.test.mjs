/**
 * Le fichier de sauvegarde ne doit contenir QUE des données métier :
 *  - aucune table d'authentification (users, roles, sessions, jetons)
 *  - aucun secret d'intégration (smtpPass, whatsappToken)
 * Test en lecture seule (n'écrit rien) — requiert le serveur sur le port 3000.
 */
import { describe, it, expect, beforeAll } from 'vitest';
import { req, loginAdmin } from './helpers.mjs';

let t;
beforeAll(async () => { t = await loginAdmin(); });

describe('backup — séparation comptes / données', () => {
  it('GET /backup/export → pas de comptes ni de secrets', async () => {
    const r = await req('GET', '/backup/export', undefined, t);
    expect(r.status).toBe(200);

    const data = r.data?.data ?? {};
    for (const k of ['user', 'role', 'session', 'passwordResetToken']) {
      expect(data[k], `la clé "${k}" ne doit pas être exportée`).toBeUndefined();
    }

    for (const c of data.company ?? []) {
      expect(c.smtpPass, 'smtpPass ne doit jamais être sérialisé').toBeUndefined();
      expect(c.whatsappToken, 'whatsappToken ne doit jamais être sérialisé').toBeUndefined();
    }

    // Les données métier, elles, sont bien présentes.
    expect(data).toHaveProperty('client');
  });
});
