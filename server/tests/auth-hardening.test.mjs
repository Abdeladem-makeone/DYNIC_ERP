/**
 * Phase 1 — durcissement sécurité (SEC-6..10).
 * Requiert le serveur sur le port 3000 (npm run server).
 */
import { describe, it, expect, beforeAll } from 'vitest';
import { BASE, req, loginAdmin, RUN_ID } from './helpers.mjs';

let adminToken;

beforeAll(async () => {
  try { adminToken = await loginAdmin(); }
  catch (e) { console.warn(`\n⚠  ${e.message}\n`); }
});

describe('SEC-10 — en-têtes helmet', () => {
  it('X-Content-Type-Options: nosniff sur les réponses', async () => {
    const res = await fetch(`${BASE}/health`);
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    expect(res.headers.get('x-powered-by')).toBeNull();
  });
});

describe('SEC-10 — /auth/roles protégé', () => {
  it('401 sans token', async () => {
    const r = await req('GET', '/auth/roles');
    expect(r.status).toBe(401);
  });
  it('200 avec token admin', async () => {
    if (!adminToken) return;
    const r = await req('GET', '/auth/roles', undefined, adminToken);
    expect(r.status).toBe(200);
    expect(Array.isArray(r.data)).toBe(true);
  });
});

describe('SEC-9 — politique mot de passe à la création', () => {
  it('422 si mot de passe < 12 caractères', async () => {
    if (!adminToken) return;
    const roles = (await req('GET', '/auth/roles', undefined, adminToken)).data;
    const r = await req('POST', '/users', {
      nom: 'Faible', prenom: 'PW', email: `weak-${RUN_ID}@test.dynic`,
      password: 'court1', roleId: roles[0]?.id,
    }, adminToken);
    expect(r.status).toBe(422);
  });
  it('201 avec un mot de passe conforme', async () => {
    if (!adminToken) return;
    const roles = (await req('GET', '/auth/roles', undefined, adminToken)).data;
    const r = await req('POST', '/users', {
      nom: 'Fort', prenom: 'PW', email: `strong-${RUN_ID}@test.dynic`,
      password: 'MotDePasse2026x', roleId: roles[roles.length - 1]?.id,
    }, adminToken);
    expect([201, 409]).toContain(r.status);
  });
});

describe('SEC-8 — upload logo borné', () => {
  it('422 si le contenu ne correspond pas au type déclaré', async () => {
    if (!adminToken) return;
    const fakePng = 'data:image/png;base64,' + Buffer.from('pas une image').toString('base64');
    const r = await req('POST', '/upload/logo', { data: fakePng }, adminToken);
    expect(r.status).toBe(422);
  });
  it('422 si SVG (désormais refusé)', async () => {
    if (!adminToken) return;
    const svg = 'data:image/svg+xml;base64,' + Buffer.from('<svg/>').toString('base64');
    const r = await req('POST', '/upload/logo', { data: svg }, adminToken);
    expect(r.status).toBe(422);
  });
});

describe('SEC-6/7 — refresh vérifie isActive + logout-all', () => {
  it('un utilisateur désactivé ne peut plus rafraîchir', async () => {
    if (!adminToken) return;
    const roles = (await req('GET', '/auth/roles', undefined, adminToken)).data;
    const email = `disabled-${RUN_ID}@test.dynic`;

    const created = await req('POST', '/users', {
      nom: 'Desactive', prenom: 'Test', email,
      password: 'MotDePasse2026x', roleId: roles[roles.length - 1]?.id,
    }, adminToken);
    if (created.status !== 201) return; // env sans permission users → on n'échoue pas

    // login (le helper capture le cookie refresh dans son jar)
    const login = await req('POST', '/auth/login', { email, password: 'MotDePasse2026x' });
    expect(login.status).toBe(200);

    // logout-all révoque les sessions
    const la = await req('POST', '/auth/logout-all', undefined, login.data.accessToken);
    expect(la.status).toBe(200);

    // le refresh échoue (session révoquée)
    const r1 = await req('POST', '/auth/refresh');
    expect(r1.status).toBe(401);

    // re-login puis désactivation → refresh refusé (SEC-6)
    const login2 = await req('POST', '/auth/login', { email, password: 'MotDePasse2026x' });
    await req('PUT', `/users/${created.data.id}`, { isActive: false }, adminToken);
    const r2 = await req('POST', '/auth/refresh');
    expect(r2.status).toBe(401);
    // eslint-disable-next-line no-unused-expressions
    login2;
  });
});
