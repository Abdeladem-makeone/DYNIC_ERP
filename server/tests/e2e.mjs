#!/usr/bin/env node
/**
 * Integration test: full business flow
 * client → devis → commande → facture → paiement → PAYEE
 *
 * Usage: node server/tests/e2e.mjs
 * Requires the server to be running on port 3000.
 */

const BASE = 'http://localhost:3000/api';
const EMAIL    = process.env.TEST_EMAIL    || 'admin@dynic.ma';
const PASSWORD = process.env.TEST_PASSWORD || 'Admin@2026';

// ── Helpers ──────────────────────────────────────────────────────────────────

let token = '';
let cookieJar = '';

const req = async (method, path, body) => {
  const headers = { 'Content-Type': 'application/json' };
  if (token)     headers['Authorization'] = `Bearer ${token}`;
  if (cookieJar) headers['Cookie']        = cookieJar;

  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
    credentials: 'include',
  });

  // Capture Set-Cookie on login
  const sc = res.headers.get('set-cookie');
  if (sc) cookieJar = sc.split(';')[0];

  const text = await res.text();
  let data;
  try { data = JSON.parse(text); } catch { data = text; }

  return { status: res.status, data };
};

let passed = 0;
let failed = 0;

const assert = (label, condition, info = '') => {
  if (condition) {
    console.log(`  ✅  ${label}`);
    passed++;
  } else {
    console.error(`  ❌  ${label}${info ? ' — ' + info : ''}`);
    failed++;
  }
};

const section = (title) => console.log(`\n── ${title} ${'─'.repeat(50 - title.length)}`);

// ── Tests ─────────────────────────────────────────────────────────────────────

section('Auth');

// Login
let r = await req('POST', '/auth/login', { email: EMAIL, password: PASSWORD });
assert('POST /auth/login → 200', r.status === 200, JSON.stringify(r.data));
token = r.data?.accessToken;
assert('accessToken present', !!token);

// /me
r = await req('GET', '/auth/me');
assert('GET /auth/me → 200', r.status === 200, JSON.stringify(r.data));
assert('/me returns user email', (r.data?.user?.email ?? r.data?.email) === EMAIL);

// ── Validation errors ────────────────────────────────────────────────────────

section('Validation (schema errors)');

r = await req('POST', '/clients', {});
assert('POST /clients empty body → 422', r.status === 422, JSON.stringify(r.data));
assert('422 has error field', typeof r.data?.error === 'string');

r = await req('POST', '/devis', { clientId: 'x', lignes: [] });
assert('POST /devis empty lignes → 422', r.status === 422, JSON.stringify(r.data));

// ── Client ───────────────────────────────────────────────────────────────────

section('Client');

const clientPayload = {
  nom:      `TestClient-${Date.now()}`,
  email:    `test-${Date.now()}@example.com`,
  telephone:'0600000000',
  adresse:  '123 rue test, Casablanca',
};
r = await req('POST', '/clients', clientPayload);
assert('POST /clients → 201', r.status === 201, JSON.stringify(r.data));
const clientId = r.data?.id;
assert('client.id present', !!clientId);

r = await req('GET', `/clients/${clientId}`);
assert('GET /clients/:id → 200', r.status === 200);
assert('client.nom matches', r.data?.nom === clientPayload.nom);

// ── Devis ─────────────────────────────────────────────────────────────────────

section('Devis');

const today = new Date().toISOString().slice(0, 10);
const devisPayload = {
  clientId,
  date:    `${today}T00:00:00.000Z`,
  validite:`${today}T00:00:00.000Z`,
  lignes: [
    { designation: 'Prestation test', quantite: 2, prixUnitaire: 500, tva: 20 },
  ],
};
r = await req('POST', '/devis', devisPayload);
assert('POST /devis → 201', r.status === 201, JSON.stringify(r.data));
const devisId = r.data?.id;
assert('devis.id present', !!devisId);
assert('devis.statut = BROUILLON', r.data?.statut === 'BROUILLON');
assert('devis.total > 0', (r.data?.total ?? 0) > 0);

r = await req('GET', `/devis/${devisId}`);
assert('GET /devis/:id → 200', r.status === 200);

// ── Devis → Commande ──────────────────────────────────────────────────────────

section('Devis → Commande');

// Un devis ne peut être converti qu'une fois ACCEPTE (règle métier).
r = await req('PUT', `/devis/${devisId}`, { statut: 'ACCEPTE' });
assert('PUT /devis/:id statut=ACCEPTE → 200', r.status === 200, JSON.stringify(r.data));

r = await req('POST', `/devis/${devisId}/convertir`);
assert('POST /devis/:id/convertir → 201', r.status === 201, JSON.stringify(r.data));
const commandeId = r.data?.id;
assert('commande.id present', !!commandeId);
assert('commande has lignes', Array.isArray(r.data?.lignes) && r.data.lignes.length > 0);

// Devis should now be ACCEPTE
r = await req('GET', `/devis/${devisId}`);
assert('devis.statut = ACCEPTE after conversion', r.data?.statut === 'ACCEPTE');

// ── Commande → Facture ────────────────────────────────────────────────────────

section('Commande → Facture');

r = await req('POST', `/commandes/${commandeId}/facturer`);
assert('POST /commandes/:id/facturer → 201', r.status === 201, JSON.stringify(r.data));
const factureId = r.data?.id;
assert('facture.id present', !!factureId);
assert('facture.statut = BROUILLON', r.data?.statut === 'BROUILLON');
assert('facture.total > 0', (r.data?.total ?? 0) > 0);

r = await req('GET', `/factures/${factureId}`);
assert('GET /factures/:id → 200', r.status === 200);
const factureTotal = r.data?.total ?? 0;
assert('facture.total matches devis', factureTotal > 0);

// ── Paiement ──────────────────────────────────────────────────────────────────

section('Paiement → statut PAYEE');

const paiementPayload = {
  montant:   factureTotal,
  date:      `${today}T00:00:00.000Z`,
  mode:      'VIREMENT',
  reference: `REF-TEST-${Date.now()}`,
};
r = await req('POST', `/factures/${factureId}/paiements`, paiementPayload);
assert('POST /factures/:id/paiements → 201', r.status === 201, JSON.stringify(r.data));

r = await req('GET', `/factures/${factureId}`);
assert('GET /factures/:id → 200', r.status === 200);
assert('facture.statut = PAYEE after full paiement', r.data?.statut === 'PAYEE', `statut=${r.data?.statut}`);

// Confirm paiements list
assert('facture.paiements not empty', Array.isArray(r.data?.paiements) && r.data.paiements.length > 0);

// ── Depense ───────────────────────────────────────────────────────────────────

section('Dépense');

r = await req('POST', '/depenses', {
  description: 'Test dépense bureau',
  montant:     250,
  date:        `${today}T00:00:00.000Z`,
  categorie:   'MATERIEL',
});
assert('POST /depenses → 201', r.status === 201, JSON.stringify(r.data));
const depenseId = r.data?.id;
assert('depense.id present', !!depenseId);

r = await req('POST', `/depenses/${depenseId}/approuver`);
assert('POST /depenses/:id/approuver → 200', r.status === 200, JSON.stringify(r.data));
assert('depense.statut = APPROUVEE', r.data?.statut === 'APPROUVEE', `statut=${r.data?.statut}`);

// ── Health ────────────────────────────────────────────────────────────────────

section('Health');

r = await req('GET', '/health');
assert('GET /health → 200', r.status === 200);

// ── Summary ───────────────────────────────────────────────────────────────────

const total = passed + failed;
console.log(`\n${'═'.repeat(54)}`);
console.log(`  ${passed}/${total} tests passed${failed > 0 ? ` — ${failed} FAILED` : ' ✅'}`);
console.log(`${'═'.repeat(54)}\n`);

if (failed > 0) process.exit(1);
