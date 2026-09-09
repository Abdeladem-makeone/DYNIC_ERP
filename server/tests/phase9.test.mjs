/**
 * Phase 9 — Audit trail automatique + pièces jointes (M11, M12).
 * Requiert le serveur sur le port 3000.
 */
import { describe, it, expect, beforeAll } from 'vitest';
import { req, loginAdmin, RUN_ID, today } from './helpers.mjs';

let t;
let clientId;

// data URL d'un petit PNG 1×1 transparent
const PNG_1PX =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

beforeAll(async () => {
  t = await loginAdmin();
  clientId = (await req('POST', '/clients', { nom: `P9-cli-${RUN_ID}`, type: 'ENTREPRISE' }, t)).data.id;
});

describe('M11 — audit trail', () => {
  it('création + modification d\'une facture → lignes AuditLog (CREATE puis UPDATE)', async () => {
    if (!t) return;
    const fac = await req('POST', '/factures', {
      clientId, date: today(), statut: 'EN_ATTENTE',
      lignes: [{ designation: `P9 ${RUN_ID}`, quantite: 1, prixUnitaire: 100, tva: 20 }],
    }, t);
    expect(fac.status).toBe(201);

    await req('PUT', `/factures/${fac.data.id}`, { notes: 'note audit' }, t);

    // Laisser le temps aux écritures fire-and-forget de se poser.
    await new Promise((r) => setTimeout(r, 800));

    const audit = await req('GET', `/audit/Facture/${fac.data.id}`, undefined, t);
    expect(audit.status).toBe(200);
    const actions = audit.data.items.map((a) => a.action);
    expect(actions).toContain('CREATE');
    expect(actions).toContain('UPDATE');

    const upd = audit.data.items.find((a) => a.action === 'UPDATE');
    expect(upd.entityId).toBe(fac.data.id);
    expect(upd.apres?.notes).toBe('note audit');
    expect(upd.userId).toBeTruthy();
  });

  it('GET /audit filtrable par entityType', async () => {
    if (!t) return;
    const r = await req('GET', `/audit?entityType=Facture&limit=5`, undefined, t);
    expect(r.status).toBe(200);
    expect(Array.isArray(r.data.items)).toBe(true);
    expect(r.data.items.every((a) => a.entityType === 'Facture')).toBe(true);
  });
});

describe('M12 — pièces jointes', () => {
  it('upload → list → download URL → delete', async () => {
    if (!t) return;
    const up = await req('POST', '/fichiers', {
      nom: 'justificatif.png', entityType: 'Client', entityId: clientId, data: PNG_1PX,
    }, t);
    expect(up.status).toBe(201);
    expect(up.data.mimeType).toBe('image/png');
    expect(up.data.taille).toBeGreaterThan(0);

    const list = await req('GET', `/fichiers?entityType=Client&entityId=${clientId}`, undefined, t);
    expect(list.status).toBe(200);
    expect(list.data.length).toBe(1);
    expect(list.data[0].url.startsWith('data:image/png;base64,')).toBe(true);

    const del = await req('DELETE', `/fichiers/${up.data.id}`, undefined, t);
    expect(del.status).toBe(204);

    const after = await req('GET', `/fichiers?entityType=Client&entityId=${clientId}`, undefined, t);
    expect(after.data.length).toBe(0);
  });

  it('type de fichier non autorisé → 422', async () => {
    if (!t) return;
    const r = await req('POST', '/fichiers', {
      nom: 'x.bin', entityType: 'Client', entityId: clientId,
      data: 'data:application/x-msdownload;base64,QUJD',
    }, t);
    expect(r.status).toBe(422);
  });

  it('entityType inconnu → 422 (validation)', async () => {
    if (!t) return;
    const r = await req('POST', '/fichiers', {
      nom: 'x.png', entityType: 'Licorne', entityId: clientId, data: PNG_1PX,
    }, t);
    expect(r.status).toBe(422);
  });
});
