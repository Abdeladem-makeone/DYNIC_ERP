import { prisma } from '../db.js';

// ═════════════════════════════════════════════════════════════════════════════
// États réglementaires (M8) — journal des ventes, balance âgée, CA, TVA.
// Source : documents commerciaux (Facture, Avoir, Achat). Lecture seule.
// ═════════════════════════════════════════════════════════════════════════════

const n = (x) => Number(x ?? 0);
const r2 = (x) => Math.round(x * 100) / 100;
const toDate = (d, fallback) => (d ? new Date(d.length === 10 ? `${d}T00:00:00.000Z` : d) : fallback);
const ligneHT = (l) => n(l.prixUnitaire) * n(l.quantite) * (1 - n(l.remise) / 100);

function periode({ debut, fin, annee, mois } = {}) {
  if (annee) {
    const y = Number(annee);
    const m = mois ? Number(mois) : null;
    return m
      ? { gte: new Date(Date.UTC(y, m - 1, 1)), lt: new Date(Date.UTC(y, m, 1)) }
      : { gte: new Date(Date.UTC(y, 0, 1)),     lt: new Date(Date.UTC(y + 1, 0, 1)) };
  }
  const gte = toDate(debut, new Date(Date.UTC(new Date().getUTCFullYear(), 0, 1)));
  const lte = toDate(fin, new Date());
  lte.setUTCHours(23, 59, 59, 999);
  return { gte, lte };
}

export const rapportsService = {

  /** Journal des ventes : factures (+) et avoirs (−) de la période, ventilés par taux de TVA. */
  async journalVentes({ debut, fin } = {}) {
    const where = { date: periode({ debut, fin }) };
    const [factures, avoirs] = await Promise.all([
      prisma.facture.findMany({
        where:   { ...where, statut: { notIn: ['BROUILLON', 'ANNULEE'] } },
        include: { client: { select: { nom: true, ice: true } }, lignes: true },
      }),
      prisma.avoir.findMany({
        where:   { ...where, statut: 'EMIS' },
        include: { client: { select: { nom: true, ice: true } }, lignes: true },
      }),
    ]);

    const taux = new Set();
    const rows = [];
    const build = (doc, type, s) => {
      const parTaux = {};
      for (const l of doc.lignes) {
        const t = n(l.tva);
        taux.add(t);
        parTaux[t] = (parTaux[t] ?? 0) + ligneHT(l) * s;
      }
      rows.push({
        date:       doc.date,
        type,
        numero:     doc.numero,
        client:     doc.client?.nom ?? '',
        ice:        doc.client?.ice ?? '',
        sousTotal:  r2(s * n(doc.sousTotal)),
        montantTva: r2(s * n(doc.montantTva)),
        total:      r2(s * n(doc.total)),
        baseParTaux: Object.fromEntries(Object.entries(parTaux).map(([k, v]) => [k, r2(v)])),
      });
    };
    factures.forEach((f) => build(f, 'FACTURE', 1));
    avoirs.forEach((a) => build(a, 'AVOIR', -1));
    rows.sort((a, b) => new Date(a.date) - new Date(b.date));

    const totaux = rows.reduce(
      (t, x) => ({ sousTotal: t.sousTotal + x.sousTotal, montantTva: t.montantTva + x.montantTva, total: t.total + x.total }),
      { sousTotal: 0, montantTva: 0, total: 0 },
    );
    return {
      taux:   [...taux].sort((a, b) => b - a),
      rows,
      totaux: { sousTotal: r2(totaux.sousTotal), montantTva: r2(totaux.montantTva), total: r2(totaux.total) },
    };
  },

  /** Balance âgée clients : reste dû par client, ventilé par ancienneté du retard. */
  async agingClients({ date } = {}) {
    const ref = toDate(date, new Date());
    ref.setUTCHours(0, 0, 0, 0);

    const factures = await prisma.facture.findMany({
      where:  { statut: { not: 'ANNULEE' } },
      select: { total: true, montantPaye: true, echeance: true, date: true, client: { select: { id: true, nom: true } } },
    });

    const map = new Map();
    const BUCKETS = ['nonEchu', 'j0_30', 'j31_60', 'j61_90', 'j90plus'];
    for (const f of factures) {
      const reste = n(f.total) - n(f.montantPaye);
      if (reste <= 0.01) continue;
      const id = f.client?.id ?? '—';
      if (!map.has(id)) {
        map.set(id, { clientId: id, client: f.client?.nom ?? '—', total: 0, nonEchu: 0, j0_30: 0, j31_60: 0, j61_90: 0, j90plus: 0 });
      }
      const row = map.get(id);
      row.total += reste;
      const ech = f.echeance ? new Date(f.echeance) : new Date(f.date);
      const j = Math.floor((ref - ech) / 86400000);
      const bucket = j <= 0 ? 'nonEchu' : j <= 30 ? 'j0_30' : j <= 60 ? 'j31_60' : j <= 90 ? 'j61_90' : 'j90plus';
      row[bucket] += reste;
    }

    const rows = [...map.values()]
      .map((r) => { for (const k of ['total', ...BUCKETS]) r[k] = r2(r[k]); return r; })
      .sort((a, b) => b.total - a.total);
    const totaux = rows.reduce((t, r) => {
      for (const k of ['total', ...BUCKETS]) t[k] = r2((t[k] ?? 0) + r[k]);
      return t;
    }, {});
    return { date: ref.toISOString().slice(0, 10), rows, totaux };
  },

  /** Chiffre d'affaires (facturé net d'avoirs) par mois ou par client. */
  async caParPeriode({ debut, fin, group = 'mois' } = {}) {
    const where = { date: periode({ debut, fin }) };
    const sel = { sousTotal: true, montantTva: true, total: true, date: true, client: { select: { nom: true } } };
    const [factures, avoirs] = await Promise.all([
      prisma.facture.findMany({ where: { ...where, statut: { notIn: ['BROUILLON', 'ANNULEE'] } }, select: sel }),
      prisma.avoir.findMany({ where: { ...where, statut: 'EMIS' }, select: sel }),
    ]);

    const keyOf = (x) => (group === 'client' ? (x.client?.nom || '—') : new Date(x.date).toISOString().slice(0, 7));
    const map = new Map();
    const add = (list, s) => {
      for (const x of list) {
        const k = keyOf(x);
        if (!map.has(k)) map.set(k, { periode: k, ht: 0, tva: 0, ttc: 0, nb: 0 });
        const row = map.get(k);
        row.ht += s * n(x.sousTotal);
        row.tva += s * n(x.montantTva);
        row.ttc += s * n(x.total);
        row.nb += s;
      }
    };
    add(factures, 1);
    add(avoirs, -1);

    const rows = [...map.values()]
      .map((r) => ({ ...r, ht: r2(r.ht), tva: r2(r.tva), ttc: r2(r.ttc) }))
      .sort((a, b) => (group === 'client' ? b.ttc - a.ttc : a.periode.localeCompare(b.periode)));
    const total = rows.reduce((t, r) => ({ ht: r2(t.ht + r.ht), tva: r2(t.tva + r.tva), ttc: r2(t.ttc + r.ttc) }), { ht: 0, tva: 0, ttc: 0 });
    return { group, rows, total };
  },

  /** Déclaration TVA : collectée par taux (factures − avoirs), déductible (achats), TVA nette. */
  async tvaDeclaration({ annee, mois } = {}) {
    const p = periode({ annee: annee || new Date().getUTCFullYear(), mois });
    const [factures, avoirs, achats] = await Promise.all([
      prisma.facture.findMany({ where: { date: p, statut: { notIn: ['BROUILLON', 'ANNULEE'] } }, select: { lignes: true } }),
      prisma.avoir.findMany({ where: { date: p, statut: 'EMIS' }, select: { lignes: true } }),
      prisma.achat.findMany({ where: { date: p, statut: { in: ['COMMANDE', 'PARTIELLEMENT_RECU', 'RECU'] } }, select: { lignes: true } }),
    ]);

    const bag = {};
    const acc = (lignes, s, target) => {
      for (const l of lignes) {
        const base = ligneHT(l) * s;
        const t = n(l.tva);
        target[t] = target[t] ?? { taux: t, base: 0, taxe: 0 };
        target[t].base += base;
        target[t].taxe += (base * t) / 100;
      }
    };
    const collectee = {};
    const deductible = {};
    factures.forEach((f) => acc(f.lignes, 1, collectee));
    avoirs.forEach((a) => acc(a.lignes, -1, collectee));
    achats.forEach((a) => acc(a.lignes, 1, deductible));

    const norm = (o) => Object.values(o)
      .map((x) => ({ taux: x.taux, base: r2(x.base), taxe: r2(x.taxe) }))
      .sort((a, b) => b.taux - a.taux);
    const c = norm(collectee);
    const d = norm(deductible);
    const totC = r2(c.reduce((s, x) => s + x.taxe, 0));
    const totD = r2(d.reduce((s, x) => s + x.taxe, 0));
    const net = r2(totC - totD);

    return {
      periode:        mois ? `${annee}-${String(mois).padStart(2, '0')}` : String(annee || new Date().getUTCFullYear()),
      collectee:      c,
      deductible:     d,
      totalCollectee: totC,
      totalDeductible: totD,
      net,
      aVerser:        Math.max(0, net),
      creditReporte:  Math.max(0, -net),
    };
  },
};
