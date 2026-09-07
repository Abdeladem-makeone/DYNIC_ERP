import { prisma } from '../db.js';
import { nextNumero } from '../utils/reference.js';

// ─── Helpers ──────────────────────────────────────────────────────────────────

const parseDate = (d) =>
  d ? new Date(String(d).length === 10 ? `${d}T00:00:00.000Z` : d) : undefined;

const num = (v) => (v === '' || v === null || v === undefined ? undefined : Number(v));

/** Champs acceptés en création / mise à jour d'une machine. */
const MACHINE_FIELDS = [
  'nom', 'type', 'modele', 'marque', 'numeroSerie', 'fournisseurId',
  'localisation', 'surfaceTravail', 'puissance', 'notes', 'actif',
];
const MACHINE_DECIMALS = ['prixAchat', 'tauxHoraire', 'coutFeuille', 'coutPiece'];
const MACHINE_DATES = ['dateAchat', 'garantieFin'];

const MACHINE_NULLABLE = ['modele', 'marque', 'numeroSerie', 'fournisseurId', 'localisation', 'surfaceTravail', 'puissance', 'notes'];

function pickMachine(body) {
  const data = {};
  for (const k of MACHINE_FIELDS) {
    if (body[k] === undefined) continue;
    data[k] = MACHINE_NULLABLE.includes(k) ? (body[k] || null) : body[k];
  }
  // '' → null pour les tarifs optionnels (coutFeuille / coutPiece / prixAchat).
  // tauxHoraire n'est pas nullable : '' → 0.
  for (const k of MACHINE_DECIMALS) {
    if (body[k] === undefined) continue;
    const empty = body[k] === '' || body[k] === null;
    data[k] = empty ? (k === 'tauxHoraire' ? 0 : null) : Number(body[k]);
  }
  for (const k of MACHINE_DATES) if (body[k] !== undefined) data[k] = parseDate(body[k]) ?? null;
  if (body.heuresUsage !== undefined) data.heuresUsage = Number(body.heuresUsage) || 0;
  return data;
}

function pickComposant(body) {
  const data = {};
  if (body.libelle !== undefined) data.libelle = body.libelle;
  if (body.produitId !== undefined) data.produitId = body.produitId || null;
  if (body.notes !== undefined) data.notes = body.notes || null;
  if (body.actif !== undefined) data.actif = Boolean(body.actif);
  if (body.dureeVieHeures !== undefined) data.dureeVieHeures = num(body.dureeVieHeures) ?? null;
  if (body.heuresDepuisRemplacement !== undefined) data.heuresDepuisRemplacement = Number(body.heuresDepuisRemplacement) || 0;
  if (body.stockMini !== undefined) data.stockMini = Number(body.stockMini) || 0;
  if (body.dateDernierRemplacement !== undefined) data.dateDernierRemplacement = parseDate(body.dateDernierRemplacement) ?? null;
  return data;
}

const JOB_FIELDS = ['titre', 'description', 'machineId', 'projetId', 'matierePremiereId', 'matiereLibre', 'fichierUrl', 'statut'];
function pickJob(body) {
  const data = {};
  for (const k of JOB_FIELDS) if (body[k] !== undefined) data[k] = body[k] === '' ? null : body[k];
  if (body.titre !== undefined) data.titre = body.titre;
  for (const k of ['epaisseurMm', 'longueurDecoupeM', 'surfaceM2', 'tempsEstimeMin', 'tempsReelMin']) {
    if (body[k] !== undefined) data[k] = num(body[k]) ?? null;
  }
  if (body.quantite !== undefined) data.quantite = Number(body.quantite) || 1;
  for (const k of ['dateDebut', 'dateFin']) if (body[k] !== undefined) data[k] = parseDate(body[k]) ?? null;
  return data;
}

// ─── Service ──────────────────────────────────────────────────────────────────

export const machinesService = {

  async findAll({ page = 1, limit = 50, type, actif, search } = {}) {
    const skip = (page - 1) * limit;
    const where = {
      ...(type ? { type } : {}),
      ...(actif !== undefined ? { actif } : {}),
      ...(search ? {
        OR: [
          { nom:         { contains: search, mode: 'insensitive' } },
          { modele:      { contains: search, mode: 'insensitive' } },
          { marque:      { contains: search, mode: 'insensitive' } },
          { numeroSerie: { contains: search, mode: 'insensitive' } },
        ],
      } : {}),
    };
    const [items, total] = await Promise.all([
      prisma.machine.findMany({
        where, skip, take: limit,
        orderBy: { nom: 'asc' },
        include: {
          fournisseur: { select: { id: true, nom: true } },
          _count: { select: { composants: true, parametres: true, jobs: true } },
        },
      }),
      prisma.machine.count({ where }),
    ]);
    return { items, total, page, limit, pages: Math.ceil(total / limit) };
  },

  async findOne(id) {
    const m = await prisma.machine.findUnique({
      where: { id },
      include: {
        fournisseur: { select: { id: true, nom: true } },
        composants: {
          orderBy: { libelle: 'asc' },
          include: {
            produit: { select: { id: true, reference: true, nom: true, stockActuel: true, stockMin: true, unite: true } },
          },
        },
        parametres: {
          orderBy: [{ matiereLibre: 'asc' }, { epaisseurMm: 'asc' }],
          include: { matierePremiere: { select: { id: true, reference: true, designation: true, matiere: true } } },
        },
        jobs: {
          orderBy: { createdAt: 'desc' },
          take: 50,
          include: {
            projet: { select: { id: true, numero: true, nom: true } },
            matierePremiere: { select: { id: true, designation: true } },
          },
        },
      },
    });
    if (!m) throw Object.assign(new Error('Machine introuvable'), { status: 404 });
    return m;
  },

  async create(body) {
    const data = pickMachine(body);
    if (!data.nom) throw Object.assign(new Error('Le nom de la machine est obligatoire.'), { status: 400 });
    return prisma.machine.create({ data });
  },

  async update(id, body) {
    await machinesService.ensure(id);
    return prisma.machine.update({ where: { id }, data: pickMachine(body) });
  },

  async remove(id) {
    await machinesService.ensure(id);
    const jobs = await prisma.jobProduction.count({ where: { machineId: id } });
    if (jobs > 0) {
      throw Object.assign(
        new Error(`Impossible de supprimer : ${jobs} job(s) de production sont liés à cette machine. Désactivez-la à la place.`),
        { status: 409 },
      );
    }
    await prisma.machine.delete({ where: { id } });
  },

  async ensure(id) {
    const m = await prisma.machine.findUnique({ where: { id }, select: { id: true } });
    if (!m) throw Object.assign(new Error('Machine introuvable'), { status: 404 });
    return m;
  },

  // ── Composants ────────────────────────────────────────────────────────────

  async addComposant(machineId, body) {
    await machinesService.ensure(machineId);
    if (!body.libelle) throw Object.assign(new Error('Le libellé du composant est obligatoire.'), { status: 400 });
    return prisma.machineComposant.create({
      data: { ...pickComposant(body), machineId },
      include: { produit: { select: { id: true, reference: true, nom: true } } },
    });
  },

  async updateComposant(composantId, body) {
    return prisma.machineComposant.update({
      where: { id: composantId },
      data: pickComposant(body),
      include: { produit: { select: { id: true, reference: true, nom: true } } },
    });
  },

  async removeComposant(composantId) {
    await prisma.machineComposant.delete({ where: { id: composantId } });
  },

  // ── Jobs de production ────────────────────────────────────────────────────

  async listJobs({ page = 1, limit = 50, machineId, projetId, statut } = {}) {
    const skip = (page - 1) * limit;
    const where = {
      ...(machineId ? { machineId } : {}),
      ...(projetId ? { projetId } : {}),
      ...(statut ? { statut } : {}),
    };
    const [items, total] = await Promise.all([
      prisma.jobProduction.findMany({
        where, skip, take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          machine: { select: { id: true, nom: true } },
          projet: { select: { id: true, numero: true, nom: true } },
        },
      }),
      prisma.jobProduction.count({ where }),
    ]);
    return { items, total, page, limit, pages: Math.ceil(total / limit) };
  },

  async createJob(body) {
    const data = pickJob(body);
    if (!data.machineId) throw Object.assign(new Error('La machine est obligatoire.'), { status: 400 });
    if (!data.titre) throw Object.assign(new Error('Le titre du job est obligatoire.'), { status: 400 });
    await machinesService.ensure(data.machineId);

    return prisma.$transaction(async (tx) => {
      const numero = await nextNumero(tx, 'MACHINE_JOB');
      const job = await tx.jobProduction.create({ data: { ...data, numero } });
      await applyCompteur(tx, null, job);
      return tx.jobProduction.findUnique({
        where: { id: job.id },
        include: { machine: { select: { id: true, nom: true } }, projet: { select: { id: true, numero: true, nom: true } } },
      });
    });
  },

  async updateJob(id, body) {
    const before = await prisma.jobProduction.findUnique({ where: { id } });
    if (!before) throw Object.assign(new Error('Job introuvable'), { status: 404 });
    const data = pickJob(body);
    delete data.machineId; // la machine d'un job ne se réaffecte pas

    return prisma.$transaction(async (tx) => {
      const job = await tx.jobProduction.update({ where: { id }, data });
      await applyCompteur(tx, before, job);
      return tx.jobProduction.findUnique({
        where: { id },
        include: { machine: { select: { id: true, nom: true } }, projet: { select: { id: true, numero: true, nom: true } } },
      });
    });
  },

  async removeJob(id) {
    const job = await prisma.jobProduction.findUnique({ where: { id } });
    if (!job) throw Object.assign(new Error('Job introuvable'), { status: 404 });
    await prisma.$transaction(async (tx) => {
      // Rendre le compteur avant suppression si le job l'avait crédité.
      await applyCompteur(tx, job, { ...job, statut: 'ANNULE', compteurApplique: false });
      await tx.jobProduction.delete({ where: { id } });
    });
  },
};

/**
 * Réconcilie `Machine.heuresUsage` avec l'état d'un job.
 * Crédite (une fois) quand le job passe TERMINE avec un temps réel ;
 * débite si le job quitte TERMINE après avoir été crédité.
 * L'idempotence repose sur `JobProduction.compteurApplique`.
 */
async function applyCompteur(tx, before, after) {
  const wasApplied = Boolean(before?.compteurApplique);
  const shouldApply = after.statut === 'TERMINE' && Number(after.tempsReelMin) > 0;

  if (!wasApplied && shouldApply) {
    const heures = Number(after.tempsReelMin) / 60;
    await tx.machine.update({
      where: { id: after.machineId },
      data: { heuresUsage: { increment: heures } },
    });
    await tx.jobProduction.update({ where: { id: after.id }, data: { compteurApplique: true } });
  } else if (wasApplied && !shouldApply) {
    const heures = Number(before.tempsReelMin) / 60;
    await tx.machine.update({
      where: { id: before.machineId },
      data: { heuresUsage: { decrement: heures } },
    });
    await tx.jobProduction.update({ where: { id: after.id }, data: { compteurApplique: false } });
  } else if (wasApplied && shouldApply && Number(before.tempsReelMin) !== Number(after.tempsReelMin)) {
    // Toujours TERMINE mais temps réel corrigé → ajuster le delta.
    const delta = (Number(after.tempsReelMin) - Number(before.tempsReelMin)) / 60;
    await tx.machine.update({
      where: { id: after.machineId },
      data: { heuresUsage: { increment: delta } },
    });
  }
}
