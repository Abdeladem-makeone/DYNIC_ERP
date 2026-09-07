/**
 * Récupération / réinitialisation de mot de passe.
 *  - self-service : POST /auth/forgot-password → POST /auth/reset-password
 *  - admin : PUT /api/users/:id { password }
 * Le jeton est renvoyé dans la réponse UNIQUEMENT en NODE_ENV=test.
 * Requiert le serveur sur le port 3000.
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { req, loginAdmin, RUN_ID } from './helpers.mjs';

let t;
let staffId;
const STAFF_EMAIL = `reset-${RUN_ID}@dynic.test`;
const STRONG = 'MotDePasse2026xx';
const STRONG2 = 'AutreMotDePasse99';

beforeAll(async () => {
  t = await loginAdmin();
  const roles = await req('GET', '/auth/roles', undefined, t);
  const roleId = (Array.isArray(roles.data) ? roles.data : roles.data.items ?? [])[0]?.id;
  const u = await req('POST', '/users', { nom: `Reset ${RUN_ID}`, email: STAFF_EMAIL, password: STRONG, roleId }, t);
  staffId = u.data.id;
});

afterAll(async () => {
  if (t && staffId) await req('DELETE', `/users/${staffId}`, undefined, t);
});

describe('mot de passe oublié — self-service', () => {
  it('email inconnu → 200 sans fuite', async () => {
    const r = await req('POST', '/auth/forgot-password', { email: `nobody-${RUN_ID}@x.test` });
    expect(r.status).toBe(200);
    expect(r.data._token).toBeUndefined();
  });

  it('email connu → jeton émis, reset OK, ancien mot de passe invalide', async () => {
    const fp = await req('POST', '/auth/forgot-password', { email: STAFF_EMAIL });
    expect(fp.status).toBe(200);
    expect(fp.data._token).toBeTruthy();

    // mot de passe trop faible → 422
    const weak = await req('POST', '/auth/reset-password', { token: fp.data._token, password: 'court' });
    expect(weak.status).toBe(422);

    const rp = await req('POST', '/auth/reset-password', { token: fp.data._token, password: STRONG2 });
    expect(rp.status).toBe(200);

    // le jeton ne fonctionne qu'une fois
    const again = await req('POST', '/auth/reset-password', { token: fp.data._token, password: STRONG2 });
    expect(again.status).toBe(400);

    // connexion avec le NOUVEAU mot de passe
    const okLogin = await req('POST', '/auth/login', { email: STAFF_EMAIL, password: STRONG2 });
    expect(okLogin.status).toBe(200);
    // connexion avec l'ANCIEN → 401
    const koLogin = await req('POST', '/auth/login', { email: STAFF_EMAIL, password: STRONG });
    expect(koLogin.status).toBe(401);
  });

  it('jeton bidon → 400', async () => {
    const r = await req('POST', '/auth/reset-password', { token: 'x'.repeat(64), password: STRONG2 });
    expect(r.status).toBe(400);
  });
});

describe('réinitialisation par l\'admin', () => {
  it('PUT /users/:id { password } → connexion avec le nouveau mot de passe', async () => {
    const adminNew = 'AdminResetPar99xx';
    const r = await req('PUT', `/users/${staffId}`, { password: adminNew }, t);
    expect(r.status).toBe(200);
    const login = await req('POST', '/auth/login', { email: STAFF_EMAIL, password: adminNew });
    expect(login.status).toBe(200);
  });

  it('PUT /users/:id { password } trop faible → 422', async () => {
    const r = await req('PUT', `/users/${staffId}`, { password: 'faible' }, t);
    expect(r.status).toBe(422);
  });
});
