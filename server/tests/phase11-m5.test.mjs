/**
 * Phase 11 / M5 — Multi-devise : saisie en devise étrangère, stockage en devise
 * de base (MAD), comptabilité / TVA inchangées.
 * Requiert le serveur sur le port 3000.
 */
import { describe, it, expect, beforeAll } from 'vitest';
import { req, loginAdmin, RUN_ID, today } from './helpers.mjs';

let t;
let clientId;

beforeAll(async () => {
  t = await loginAdmin();
  clientId = (await req('POST', '/clients', { nom: `M5-cli-${RUN_ID}`, type: 'ENTREPRISE' }, t)).data.id;
});

describe('M5 — multi-devise', () => {
  it('facture en EUR → montants convertis et stockés en MAD', async () => {
    if (!t) return;
    const r = await req('POST', '/factures', {
      clientId, date: today(), statut: 'EN_ATTENTE',
      devise: 'EUR', tauxChange: 11,
      lignes: [{ designation: `M5 ${RUN_ID}`, quantite: 2, prixUnitaire: 100, tva: 20 }],
    }, t);
    expect(r.status).toBe(201);
    expect(r.data.devise).toBe('EUR');
    expect(Number(r.data.tauxChange)).toBeCloseTo(11, 4);
    // 100 € × 11 = 1100 MAD ; 2 × 1100 = 2200 HT ; TVA 440 ; TTC 2640
    expect(Number(r.data.sousTotal)).toBeCloseTo(2200, 2);
    expect(Number(r.data.montantTva)).toBeCloseTo(440, 2);
    expect(Number(r.data.total)).toBeCloseTo(2640, 2);
    expect(Number(r.data.lignes[0].prixUnitaire)).toBeCloseTo(1100, 2);

    // règlement en MAD → PAYEE
    const pay = await req('POST', `/factures/${r.data.id}/paiements`, { montant: 2640, mode: 'VIREMENT', date: today() }, t);
    expect(pay.status).toBe(201);
    expect(pay.data.facture.statut).toBe('PAYEE');

    // écriture comptable en MAD (3421 débit = 2640)
    const ec = await req('GET', `/ecritures?sourceType=FACTURE&limit=300`, undefined, t);
    const lignes = ec.data.items.filter((e) => e.sourceId === r.data.id);
    const c3421 = lignes.find((e) => e.compte === '3421');
    expect(Number(c3421.debit)).toBeCloseTo(2640, 2);
  });

  it('sans devise → défaut MAD / taux 1, comportement inchangé', async () => {
    if (!t) return;
    const r = await req('POST', '/factures', {
      clientId, date: today(), statut: 'EN_ATTENTE',
      lignes: [{ designation: `M5b ${RUN_ID}`, quantite: 1, prixUnitaire: 500, tva: 20 }],
    }, t);
    expect(r.data.devise).toBe('MAD');
    expect(Number(r.data.tauxChange)).toBe(1);
    expect(Number(r.data.total)).toBeCloseTo(600, 2);
  });

  it('devis en USD converti puis transformé en commande garde la devise', async () => {
    if (!t) return;
    const d = await req('POST', '/devis', {
      clientId, date: today(), devise: 'USD', tauxChange: 10,
      lignes: [{ designation: `M5d ${RUN_ID}`, quantite: 1, prixUnitaire: 200, tva: 20 }],
    }, t);
    expect(d.data.devise).toBe('USD');
    expect(Number(d.data.total)).toBeCloseTo(200 * 10 * 1.2, 2); // 2400

    await req('PUT', `/devis/${d.data.id}`, { statut: 'ACCEPTE' }, t);
    const cmd = await req('POST', `/devis/${d.data.id}/convertir`, {}, t);
    expect(cmd.status).toBe(201);
    expect(cmd.data.devise).toBe('USD');
    expect(Number(cmd.data.total)).toBeCloseTo(2400, 2); // pas de double conversion
  });

  it('GET /company expose tauxDevises', async () => {
    if (!t) return;
    const r = await req('GET', '/company', undefined, t);
    expect(r.status).toBe(200);
    expect(Array.isArray(r.data.tauxDevises)).toBe(true);
  });
});
