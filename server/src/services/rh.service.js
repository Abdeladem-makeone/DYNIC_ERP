import { prisma } from '../db.js';

// ═════════════════════════════════════════════════════════════════════════════
// RH (M9) — congés & soldes, contrats, heures supplémentaires, ébauche de paie.
// La paie est une ESTIMATION (barème IR / taux CNSS-AMO Maroc, sans régimes
// particuliers). À faire valider par un expert-comptable avant usage réel.
// ═════════════════════════════════════════════════════════════════════════════

const err = (message, status) => Object.assign(new Error(message), { status });
const n = (x) => Number(x ?? 0);
const r2 = (x) => Math.round(x * 100) / 100;
const toDate = (d) => (d ? new Date(d.length === 10 ? `${d}T00:00:00.000Z` : d) : undefined);

/** Nombre de jours ouvrés (lun–ven) entre deux dates incluses. */
function joursOuvres(debut, fin) {
  const a = new Date(debut); a.setUTCHours(0, 0, 0, 0);
  const b = new Date(fin);   b.setUTCHours(0, 0, 0, 0);
  if (b < a) return 0;
  let count = 0;
  for (let d = new Date(a); d <= b; d.setUTCDate(d.getUTCDate() + 1)) {
    const jour = d.getUTCDay();
    if (jour !== 0 && jour !== 6) count++;
  }
  return count;
}

function* joursOuvresIter(debut, fin) {
  const a = new Date(debut); a.setUTCHours(0, 0, 0, 0);
  const b = new Date(fin);   b.setUTCHours(0, 0, 0, 0);
  for (let d = new Date(a); d <= b; d.setUTCDate(d.getUTCDate() + 1)) {
    const j = d.getUTCDay();
    if (j !== 0 && j !== 6) yield new Date(d);
  }
}

// ── Barème IR mensuel Maroc (tranches 2024) ─────────────────────────────────
function irMensuel(netImposable) {
  const t = netImposable;
  if (t <= 2500)  return 0;
  if (t <= 4166)  return t * 0.10 - 250;
  if (t <= 5000)  return t * 0.20 - 666.67;
  if (t <= 6666)  return t * 0.30 - 1166.67;
  if (t <= 15000) return t * 0.34 - 1433.33;
  return t * 0.38 - 2033.33;
}

export const rhService = {

  // ─── Congés ──────────────────────────────────────────────────────────────

  async congesList({ employeId, statut, annee } = {}) {
    const where = {
      ...(employeId && { employeId }),
      ...(statut && { statut }),
      ...(annee && {
        dateDebut: { gte: new Date(Date.UTC(Number(annee), 0, 1)), lt: new Date(Date.UTC(Number(annee) + 1, 0, 1)) },
      }),
    };
    return prisma.demandeConge.findMany({
      where,
      orderBy: { dateDebut: 'desc' },
      include: { employe: { select: { id: true, nom: true, prenom: true } } },
    });
  },

  async demanderConge({ employeId, type = 'CONGE_PAYE', dateDebut, dateFin, nbJours, motif }) {
    const emp = await prisma.employe.findUnique({ where: { id: employeId }, select: { id: true } });
    if (!emp) throw err('Employé introuvable', 404);

    const d = toDate(dateDebut);
    const f = toDate(dateFin);
    if (!d || !f) throw err('Dates de début et de fin requises', 422);
    if (f < d) throw err('La date de fin précède la date de début', 422);

    const jours = nbJours != null ? Number(nbJours) : joursOuvres(d, f);
    if (!(jours > 0)) throw err('La période ne contient aucun jour ouvré', 422);

    return prisma.demandeConge.create({
      data: { employeId, type, dateDebut: d, dateFin: f, nbJours: jours, motif: motif ?? null, statut: 'DEMANDE' },
      include: { employe: { select: { id: true, nom: true, prenom: true } } },
    });
  },

  async deciderConge(id, { decision, decidePar, commentaire } = {}) {
    if (!['APPROUVE', 'REFUSE'].includes(decision)) throw err('Décision invalide (APPROUVE | REFUSE)', 422);
    const dc = await prisma.demandeConge.findUnique({ where: { id } });
    if (!dc) throw err('Demande introuvable', 404);
    if (dc.statut !== 'DEMANDE') throw err(`Demande déjà ${dc.statut.toLowerCase()}`, 422);

    return prisma.$transaction(async (tx) => {
      const updated = await tx.demandeConge.update({
        where: { id },
        data: { statut: decision, decidePar: decidePar ?? null, decideLe: new Date(), commentaireDecision: commentaire ?? null },
        include: { employe: { select: { id: true, nom: true, prenom: true } } },
      });

      if (decision === 'APPROUVE') {
        // Marque les jours ouvrés en CONGE dans les présences.
        for (const jour of joursOuvresIter(dc.dateDebut, dc.dateFin)) {
          await tx.presence.upsert({
            where:  { employeId_date: { employeId: dc.employeId, date: jour } },
            create: { employeId: dc.employeId, date: jour, statut: 'CONGE' },
            update: { statut: 'CONGE' },
          });
        }
        // Décompte du solde pour un congé payé.
        if (dc.type === 'CONGE_PAYE') {
          const annee = new Date(dc.dateDebut).getUTCFullYear();
          await tx.soldeConge.upsert({
            where:  { employeId_annee: { employeId: dc.employeId, annee } },
            create: { employeId: dc.employeId, annee, pris: dc.nbJours },
            update: { pris: { increment: dc.nbJours } },
          });
        }
      }
      return updated;
    });
  },

  async annulerConge(id, { par } = {}) {
    const dc = await prisma.demandeConge.findUnique({ where: { id } });
    if (!dc) throw err('Demande introuvable', 404);
    if (dc.statut === 'ANNULE') return dc;

    return prisma.$transaction(async (tx) => {
      const wasApprouve = dc.statut === 'APPROUVE';
      const updated = await tx.demandeConge.update({
        where: { id },
        data: { statut: 'ANNULE', decidePar: par ?? dc.decidePar, decideLe: new Date() },
        include: { employe: { select: { id: true, nom: true, prenom: true } } },
      });

      if (wasApprouve) {
        for (const jour of joursOuvresIter(dc.dateDebut, dc.dateFin)) {
          await tx.presence.deleteMany({ where: { employeId: dc.employeId, date: jour, statut: 'CONGE' } });
        }
        if (dc.type === 'CONGE_PAYE') {
          const annee = new Date(dc.dateDebut).getUTCFullYear();
          await tx.soldeConge.updateMany({
            where: { employeId: dc.employeId, annee },
            data:  { pris: { decrement: dc.nbJours } },
          });
        }
      }
      return updated;
    });
  },

  // ─── Soldes ──────────────────────────────────────────────────────────────

  async soldeGet({ employeId, annee }) {
    const y = Number(annee) || new Date().getUTCFullYear();
    const s = await prisma.soldeConge.upsert({
      where:  { employeId_annee: { employeId, annee: y } },
      create: { employeId, annee: y },
      update: {},
    });
    return { ...s, acquis: n(s.acquis), pris: n(s.pris), restant: r2(n(s.acquis) - n(s.pris)) };
  },

  async soldesAnnee({ annee }) {
    const y = Number(annee) || new Date().getUTCFullYear();
    const employes = await prisma.employe.findMany({ where: { actif: true }, select: { id: true, nom: true, prenom: true } });
    const soldes = await prisma.soldeConge.findMany({ where: { annee: y } });
    const map = new Map(soldes.map((s) => [s.employeId, s]));
    return employes.map((e) => {
      const s = map.get(e.id);
      const acquis = s ? n(s.acquis) : 18;
      const pris   = s ? n(s.pris)   : 0;
      return { employeId: e.id, employe: `${e.prenom} ${e.nom}`, annee: y, acquis, pris, restant: r2(acquis - pris) };
    });
  },

  async soldeSet({ employeId, annee, acquis, pris }) {
    const y = Number(annee) || new Date().getUTCFullYear();
    const data = {};
    if (acquis != null) data.acquis = Number(acquis);
    if (pris   != null) data.pris   = Number(pris);
    const s = await prisma.soldeConge.upsert({
      where:  { employeId_annee: { employeId, annee: y } },
      create: { employeId, annee: y, ...data },
      update: data,
    });
    return { ...s, acquis: n(s.acquis), pris: n(s.pris), restant: r2(n(s.acquis) - n(s.pris)) };
  },

  // ─── Contrats ────────────────────────────────────────────────────────────

  async contratsList(employeId) {
    return prisma.contrat.findMany({
      where: employeId ? { employeId } : {},
      orderBy: { dateDebut: 'desc' },
      include: { employe: { select: { id: true, nom: true, prenom: true } } },
    });
  },

  async contratCreate(data) {
    const emp = await prisma.employe.findUnique({ where: { id: data.employeId }, select: { id: true } });
    if (!emp) throw err('Employé introuvable', 404);
    return prisma.contrat.create({
      data: {
        ...data,
        dateDebut: toDate(data.dateDebut),
        dateFin:   toDate(data.dateFin) ?? null,
      },
    });
  },

  async contratUpdate(id, data) {
    const patch = { ...data };
    if (data.dateDebut !== undefined) patch.dateDebut = toDate(data.dateDebut);
    if (data.dateFin   !== undefined) patch.dateFin   = toDate(data.dateFin) ?? null;
    return prisma.contrat.update({ where: { id }, data: patch });
  },

  async contratRemove(id) {
    await prisma.contrat.delete({ where: { id } });
  },

  // ─── Heures supplémentaires ──────────────────────────────────────────────

  async heuresSup({ debut, fin, employeId }) {
    const gte = toDate(debut) ?? new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1));
    const lte = toDate(fin)   ?? new Date();
    lte.setUTCHours(23, 59, 59, 999);

    const presences = await prisma.presence.findMany({
      where: {
        date: { gte, lte },
        entree: { not: null }, sortie: { not: null },
        ...(employeId && { employeId }),
      },
      include: { employe: { select: { id: true, nom: true, prenom: true, salaireHoraire: true } } },
    });

    const map = new Map();
    for (const p of presences) {
      const h = (new Date(p.sortie) - new Date(p.entree)) / 3_600_000;
      const sup = Math.max(0, h - 8);
      if (sup <= 0) continue;
      const e = p.employe;
      if (!map.has(e.id)) map.set(e.id, { employeId: e.id, employe: `${e.prenom} ${e.nom}`, taux: n(e.salaireHoraire), heures: 0 });
      map.get(e.id).heures += sup;
    }
    const rows = [...map.values()].map((x) => ({
      ...x,
      heures:   r2(x.heures),
      majoration: 1.25,
      montant:  r2(x.heures * x.taux * 1.25),
    })).sort((a, b) => b.montant - a.montant);
    return { debut: gte.toISOString().slice(0, 10), fin: lte.toISOString().slice(0, 10), rows,
             total: r2(rows.reduce((s, r) => s + r.montant, 0)) };
  },

  // ─── Ébauche de paie ─────────────────────────────────────────────────────

  async paie({ mois }) {
    const now = new Date();
    const [y, m] = mois
      ? mois.split('-').map(Number)
      : [now.getUTCFullYear(), now.getUTCMonth() + 1];
    const gte = new Date(Date.UTC(y, m - 1, 1));
    const lt  = new Date(Date.UTC(y, m, 1));

    const [employes, presences] = await Promise.all([
      prisma.employe.findMany({
        where: { actif: true },
        select: { id: true, nom: true, prenom: true, salaireHoraire: true, heuresHebdo: true,
                  contrats: { where: { actif: true }, orderBy: { dateDebut: 'desc' }, take: 1,
                              select: { salaireMensuel: true, tempsPartielPct: true } } },
      }),
      prisma.presence.findMany({ where: { date: { gte, lt } } }),
    ]);

    // Heures sup du mois
    const hsup = await this.heuresSup({ debut: gte.toISOString().slice(0, 10), fin: new Date(lt - 1).toISOString().slice(0, 10) });
    const hsupMap = new Map(hsup.rows.map((r) => [r.employeId, r]));

    const presByEmp = new Map();
    for (const p of presences) {
      if (!presByEmp.has(p.employeId)) presByEmp.set(p.employeId, []);
      presByEmp.get(p.employeId).push(p);
    }

    const rows = employes.map((e) => {
      const ps = presByEmp.get(e.id) ?? [];
      const joursTravailles = ps.filter((p) => ['PRESENT', 'TELETRAVAIL', 'RETARD'].includes(p.statut)).length;
      const joursConge      = ps.filter((p) => p.statut === 'CONGE').length;
      const joursAbsent     = ps.filter((p) => p.statut === 'ABSENT').length;

      const tp = e.contrats[0]?.tempsPartielPct != null ? n(e.contrats[0].tempsPartielPct) / 100 : 1;
      const base = e.contrats[0]?.salaireMensuel != null
        ? n(e.contrats[0].salaireMensuel) * tp
        : r2(n(e.salaireHoraire) * n(e.heuresHebdo) * 52 / 12 * tp);

      const hs = hsupMap.get(e.id);
      const nbHSup = hs ? hs.heures : 0;
      const montantHSup = hs ? hs.montant : 0;

      const brut = r2(base + montantHSup);
      const cnss = r2(Math.min(brut, 6000) * 0.0448);
      const amo  = r2(brut * 0.0226);
      const fraisPro = Math.min(brut * 0.20, 2500);
      const netImposable = Math.max(0, brut - cnss - amo - fraisPro);
      const ir = r2(Math.max(0, irMensuel(netImposable)));
      const net = r2(brut - cnss - amo - ir);

      return {
        employeId: e.id, employe: `${e.prenom} ${e.nom}`,
        joursTravailles, joursConge, joursAbsent,
        nbHeuresSup: r2(nbHSup), montantHeuresSup: montantHSup,
        salaireBase: r2(base), brut, cnss, amo, ir, netEstime: net,
      };
    });

    const totalKey = (k) => r2(rows.reduce((s, r) => s + r[k], 0));
    return {
      mois: `${y}-${String(m).padStart(2, '0')}`,
      avertissement: 'Estimation indicative (barème IR / CNSS-AMO Maroc simplifié). À valider par la paie.',
      rows,
      totaux: { brut: totalKey('brut'), cnss: totalKey('cnss'), amo: totalKey('amo'), ir: totalKey('ir'), netEstime: totalKey('netEstime') },
    };
  },
};
