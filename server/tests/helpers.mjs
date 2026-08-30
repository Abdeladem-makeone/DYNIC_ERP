/**
 * Shared test utilities for API tests.
 *
 * All test records use a unique RUN_ID prefix so they can be
 * identified and cleaned up after each test suite.
 */

export const BASE    = process.env.TEST_API_URL || 'http://localhost:3000/api';
export const RUN_ID  = `TEST-${Date.now()}`;

// ─── HTTP helpers ─────────────────────────────────────────────────────────────

let _jar = ''; // cookie jar (refresh token)

/**
 * Raw fetch with optional Bearer token and cookie forwarding.
 */
export async function req(method, path, body, token) {
  const headers = { 'Content-Type': 'application/json' };
  if (token)   headers['Authorization'] = `Bearer ${token}`;
  if (_jar)    headers['Cookie']        = _jar;

  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body:        body ? JSON.stringify(body) : undefined,
    credentials: 'include',
  });

  const sc = res.headers.get('set-cookie');
  if (sc) _jar = sc.split(';')[0];

  const text = await res.text();
  let data;
  try { data = JSON.parse(text); } catch { data = text; }

  return { status: res.status, data, headers: res.headers };
}

// ─── Auth helpers ─────────────────────────────────────────────────────────────

/**
 * Login as admin and return an access token.
 * Throws if the server is not reachable (skips the test suite gracefully).
 */
export async function loginAdmin() {
  const email    = process.env.TEST_EMAIL    || 'admin@dynic.ma';
  const password = process.env.TEST_PASSWORD || 'Admin@2026';

  let r;
  try {
    r = await req('POST', '/auth/login', { email, password });
  } catch (e) {
    throw new Error(`Server unreachable at ${BASE} — start it with: npm run server\n${e.message}`);
  }

  if (r.status !== 200) throw new Error(`Login failed: ${JSON.stringify(r.data)}`);
  return r.data.accessToken;
}

/**
 * Register a restricted user with no permissions and return their token.
 * Used for 403 role tests.
 */
export async function loginRestricted() {
  const email    = `restricted-${RUN_ID}@test.dynic`;
  const password = 'TestPass123!';

  // Get roles to find one with no permissions (non-admin)
  const rolesRes = await req('GET', '/auth/roles');
  const roles    = rolesRes.data;

  // Try to find a role with no/minimal permissions, otherwise use first
  const roleId = Array.isArray(roles) ? roles[roles.length - 1]?.id : undefined;
  if (!roleId) throw new Error('No roles found');

  const reg = await req('POST', '/auth/register', { email, password, nom: 'Restricted', prenom: 'User', roleId });
  if (reg.status !== 201 && reg.status !== 200) {
    throw new Error(`Register failed: ${JSON.stringify(reg.data)}`);
  }

  const login = await req('POST', '/auth/login', { email, password });
  if (login.status !== 200) throw new Error(`Login restricted failed: ${JSON.stringify(login.data)}`);
  return { token: login.data.accessToken, email };
}

// ─── Data cleanup ─────────────────────────────────────────────────────────────

/**
 * Delete all resources created during a test run.
 * Pass an array of { path: '/api/clients/:id' } objects.
 */
export async function cleanup(token, paths) {
  for (const path of paths.reverse()) {
    try { await req('DELETE', path.replace('/api', ''), undefined, token); } catch {}
  }
}

// ─── Today's ISO date ─────────────────────────────────────────────────────────

export const today = () => `${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`;
