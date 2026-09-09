/**
 * Robustness tests — API down, timeout, malformed payloads.
 *
 * These tests verify the client-side resilience patterns and
 * that the server handles edge cases without crashing (500).
 */

import { describe, it, expect, beforeAll } from 'vitest';
import { req, loginAdmin, BASE, today } from './helpers.mjs';

let token;

beforeAll(async () => {
  token = await loginAdmin();
});

// ─── 1. Malformed JSON payloads ───────────────────────────────────────────────

describe('Malformed payloads', () => {
  it('POST /clients with raw invalid JSON → 400', async () => {
    const res = await fetch(`${BASE}/clients`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body:    '{ not valid json !!!',
    });
    // Express JSON parser returns 400 for malformed body
    expect(res.status).toBe(400);
  });

  it('POST /factures with wrong Content-Type (no JSON) → rejects gracefully', async () => {
    const res = await fetch(`${BASE}/factures`, {
      method:  'POST',
      headers: { 'Content-Type': 'text/plain', Authorization: `Bearer ${token}` },
      body:    'hello world',
    });
    // Should be 400 or 422, not a 500 crash
    expect(res.status).not.toBe(500);
    expect(res.status).toBeGreaterThanOrEqual(400);
  });

  it('POST /clients with deeply nested object → no crash', async () => {
    const r = await req('POST', '/clients', {
      nom: 'x'.repeat(10_000), // extremely long string
    }, token);
    // Should be 422 (too long) or 201 (no length validation) — never 500
    expect(r.status).not.toBe(500);
  });

  it('PUT /clients/:id with null values → no crash', async () => {
    const r = await req('PUT', '/clients/00000000-0000-0000-0000-000000000000', {
      nom:   null,
      email: null,
    }, token);
    // 404 (not found) or 422 (validation) — never 500
    expect([404, 422, 400]).toContain(r.status);
  });
});

// ─── 2. Timeout simulation (AbortController) ──────────────────────────────────

describe('Request timeout handling', () => {
  it('Request aborted via AbortController does not leave server in bad state', async () => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 1); // abort immediately

    let aborted = false;
    try {
      await fetch(`${BASE}/clients`, {
        headers: { Authorization: `Bearer ${token}` },
        signal:  controller.signal,
      });
    } catch (e) {
      aborted = e.name === 'AbortError';
    } finally {
      clearTimeout(timeout);
    }

    // After abort, server should still respond normally
    const r = await req('GET', '/health');
    expect(r.status).toBe(200);
    // And the abort was correctly detected client-side
    expect(aborted).toBe(true);
  });

  it('Slow endpoint does not crash server (health check still works)', async () => {
    // Fire a complex dashboard request (multiple DB queries)
    const dashboardReq = req('GET', '/dashboard/kpis', undefined, token);
    // Simultaneously check health
    const healthReq    = req('GET', '/health');

    const [, health] = await Promise.all([dashboardReq, healthReq]);
    expect(health.status).toBe(200);
  });
});

// ─── 3. Server error recovery ─────────────────────────────────────────────────

describe('Error recovery', () => {
  it('Invalid UUID in path param → 400 or 404 (not 500)', async () => {
    const r = await req('GET', '/clients/not-a-uuid', undefined, token);
    expect(r.status).not.toBe(500);
    expect(r.status).toBeGreaterThanOrEqual(400);
  });

  it('SQL injection attempt in query param → handled safely', async () => {
    // Prisma parameterizes all queries — this should return empty results or 400
    const res = await fetch(`${BASE}/clients?search=${encodeURIComponent("'; DROP TABLE clients; --")}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(res.status).not.toBe(500);
  });

  it('XSS payload in body → stored safely (no script execution risk)', async () => {
    const r = await req('POST', '/clients', {
      nom:  '<script>alert("xss")</script>',
      type: 'PARTICULIER',
    }, token);
    // 201 = stored (Prisma escapes it), 422 = rejected by validation
    expect([201, 422]).toContain(r.status);
    if (r.status === 201 && r.data?.nom) {
      // The value should be stored as-is (HTML escaping is a frontend concern)
      // but the API must not execute it
      expect(typeof r.data.nom).toBe('string');
      // Cleanup
      if (r.data.id) await req('DELETE', `/clients/${r.data.id}`, undefined, token);
    }
  });

  it('Concurrent requests do not produce 500 errors', async () => {
    const requests = Array.from({ length: 5 }, () =>
      req('GET', '/clients', undefined, token)
    );
    const results = await Promise.all(requests);
    for (const r of results) {
      expect(r.status).toBe(200);
    }
  });
});

// ─── 4. API "down" simulation ─────────────────────────────────────────────────

describe('API unreachable simulation', () => {
  it('fetch to wrong port rejects with network error (not unhandled crash)', async () => {
    let caught = null;
    try {
      await fetch('http://localhost:19999/api/clients', { signal: AbortSignal.timeout(1000) });
    } catch (e) {
      caught = e;
    }
    // Should be a network error, not an unhandled rejection
    expect(caught).not.toBeNull();
    expect(['TypeError', 'AbortError']).toContain(caught.name);
  });
});
