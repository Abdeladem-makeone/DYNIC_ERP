import { prisma } from '../db.js';
import { Decimal } from '@prisma/client/runtime/library';
import { nextNumero } from '../utils/reference.js';
import { restituerStockAvoir, reprendreStockAvoir } from './stockMvt.service.js';
import { comptabiliserAvoir, extourneSource } from './compta.service.js';

// ─── Helpers ─────────────────────────────────────────────────────────────────

const err = (message, status) => Object.assign(new Error(message), { status });

/** Calcule sousTotal / TVA / total et normalise les lignes (même logique que factures). */
function calcAvoirTotaux(lignes) {
  let sousTotal = new Decimal(0);
  const lignesCalc = lignes.map((l, i) => {
    const base  = new Decimal(l.prixUnitaire).mul(l.quantite);
    const apres = base.mul(1 - (Number(l.remise) || 0) / 100);
    sousTotal   = sousTotal.add(apres);
    return {
      produitId:    l.produitId ?? null,
      ordre:        i,
      designation:  l.designation,
      description:  l.description ?? null,
      quantite:     l.quantite,
      unite:        l.unite || 'pcs',
      prixUnitaire: l.prixUnitaire,
      remise:       Number(l.remise) || 0,
      tva:          l.tva ?? 20,
      total:        apres,
    };
  });
  const montantTva = lignes.reduce((acc, l) => {
    const ht = new Decimal(l.prixUnitaire).mul(l.quantite).mul(1 - (Number(l.remise) || 0) / 100);
    return acc.add(ht.mul((l.tva ?? 20) / 100));
  }, new Decimal(0));
  return { lignesCalc, sousTotal, montantTva, total: sousTotal.add(montantTva) };
}

const parseDate = (d) => (d ? new Date(d.length === 10 ? `${d}T00:00:00.000Z` : d) : undefined);

const statutFactureDepuisPaye = (paye, total, fallback) => {
  const p = new Decimal(paye);
  const t = new Decimal(total);
  if (p.gte(t.mul(0.999))) return 'PAYEE';
  if (p.gt(0))             return 'PARTIELLEMENT_PAYEE';
  return fallback;
};

/** Impute le montant de l'avoir sur le dû de la facture liée (LOG-4). */
async function imputerSurFacture(tx, avoir) {
  if (!avoir.factureId) return;
  const f = await tx.facture.findUnique({
    where:  { id: avoir.factureId },
    select: { id: true, total: true, montantPaye: true, statut: true },
  });
  if (!f || f.statut === 'ANNULEE') return;

  const reste     = new Decimal(f.total).sub(f.montantPaye);
  const montant   = new Decimal(avoir.total);
  const imputable = reste.lte(0) ? new Decimal(0) : (montant.gt(reste) ? reste : montant);
  const nouvPaye  = new Decimal(f.montantPaye).add(imputable);

  await tx.facture.update({
    where: { id: f.id },
    data:  { montantPaye: nouvPaye, statut: statutFactureDepuisPaye(nouvPaye, f.total, f.statut) },
  });
  await tx.avoir.update({ where: { id: avoir.id }, data: { montantImpute: imputable } });
}

/** Annule l'imputation d'un avoir sur sa facture (annulation de l'avoir). */
async function desimputerFacture(tx, avoir) {
  if (!avoir.factureId || new Decimal(avoir.montantImpute).eq(0)) return;
  const f = await tx.facture.findUnique({
    where:  { id: avoir.factureId },
    select: { id: true, total: true, montantPaye: true },
  });
  if (!f) return;

  let nouvPaye = new Decimal(f.montantPaye).sub(avoir.montantImpute);
  if (nouvPaye.lt(0)) nouvPaye = new Decimal(0);

  await tx.facture.update({
    where: { id: f.id },
    data:  { montantPaye: nouvPaye, statut: statutFactureDepuisPaye(nouvPaye, f.total, 'EN_ATTENTE') },
  });
  await tx.avoir.update({ where: { id: avoir.id }, data: { montantImpute: 0 } });
}

const INCLUDE = {
  client:  { select: { id: true, nom: true } },
  facture: { select: { id: true, numero: true, total: true } },
  lignes:  { orderBy: { ordre: 'asc' } },
};

// ─── Service ─────────────────────────────────────────────────────────────────

export const avoirsService = {

  async findAll({ statut, clientId, factureId, page = 1, limit = 20 }) {
    const skip  = (page - 1) * limit;
    const where = {
      ...(statut    && { statut }),
      ...(clientId  && { clientId }),
      ...(factureId && { factureId }),
    };
    const [data, total] = await Promise.all([
      prisma.avoir.findMany({ where, skip, take: limit, orderBy: { date: 'desc' }, include: INCLUDE }),
      prisma.avoir.count({ where }),
    ]);
    return { data, total, page, pages: Math.ceil(total / limit) };
  },

  async findOne(id) {
    const a = await prisma.avoir.findUnique({
      where:   { id },
      include: { client: true, facture: { select: { id: true, numero: true, total: true } }, lignes: { orderBy: { ordre: 'asc' } } },
    });
    if (!a) throw err('Avoir introuvable', 404);
    return a;
  },

  /** Avoir « libre » (ou pré-rempli). Créé en BROUILLON — aucun effet stock / règlement. */
  async create({ lignes = [], factureId, clientId, ...data }) {
    if (!lignes.length) throw err('Au moins une ligne est requise', 422);

    const client = await prisma.client.findUnique({ where: { id: clientId }, select: { id: true } });
    if (!client) throw err('Client introuvable', 404);

    if (factureId) {
      const f = await prisma.facture.findUnique({ where: { id: factureId }, select: { id: true, clientId: true } });
      if (!f) throw err('Facture introuvable', 404);
      if (f.clientId !== clientId) throw err('La facture ne correspond pas au client', 422);
    }

    // M5 — conversion des prix saisis vers la devise de base.
    const taux = Number(data.tauxChange) || 1;
    const devise = (data.devise || 'MAD').toUpperCase();
    const lignesConv = taux === 1
      ? lignes
      : lignes.map((l) => ({ ...l, prixUnitaire: Number(l.prixUnitaire) * taux }));

    const { lignesCalc, sousTotal, montantTva, total } = calcAvoirTotaux(lignesConv);

    return prisma.$transaction(async (tx) => {
      const numero = await nextNumero(tx, 'AVOIR');
      return tx.avoir.create({
        data: {
          ...data,
          devise,
          tauxChange: taux,
          numero,
          clientId,
          factureId: factureId ?? null,
          date:      parseDate(data.date),
          statut:    'BROUILLON',
          sousTotal, montantTva, total,
          lignes: { create: lignesCalc },
        },
        include: INCLUDE,
      });
    });
  },

  /**
   * Émet un avoir depuis une facture (avoir total par défaut, ou lignes fournies).
   * En une transaction : copie des lignes, restitution du stock, imputation du dû.
   */
  async createFromFacture(factureId, { motif, date, notes, lignes } = {}) {
    const facture = await prisma.facture.findUnique({
      where:   { id: factureId },
      include: { lignes: { orderBy: { ordre: 'asc' } } },
    });
    if (!facture) throw err('Facture introuvable', 404);
    // Les lignes copiées sont déjà en devise de base : on n'applique pas le taux,
    // on hérite seulement de la devise/taux de la facture pour l'affichage.
    if (facture.statut === 'ANNULEE') throw err('Impossible d\'émettre un avoir sur une facture annulée', 422);

    // Lignes : celles fournies, sinon copie intégrale de la facture.
    const src = (lignes && lignes.length)
      ? lignes
      : facture.lignes.map((l) => ({
          produitId:    l.produitId,
          designation:  l.designation,
          description:  l.description,
          quantite:     Number(l.quantite),
          unite:        l.unite,
          prixUnitaire: Number(l.prixUnitaire),
          remise:       Number(l.remise),
          tva:          Number(l.tva),
        }));
    if (!src.length) throw err('Aucune ligne à créditer', 422);

    const { lignesCalc, sousTotal, montantTva, total } = calcAvoirTotaux(src);

    return prisma.$transaction(async (tx) => {
      const numero = await nextNumero(tx, 'AVOIR');
      const avoir = await tx.avoir.create({
        data: {
          numero,
          clientId:  facture.clientId,
          factureId: facture.id,
          motif:     motif ?? `Avoir sur facture ${facture.numero}`,
          date:      parseDate(date),
          notes:     notes ?? null,
          statut:    'EMIS',
          devise:     facture.devise,
          tauxChange: facture.tauxChange,
          sousTotal, montantTva, total,
          lignes: { create: lignesCalc },
        },
        include: { lignes: true },
      });

      await restituerStockAvoir(tx, { ...avoir, stockRestitue: false });
      await imputerSurFacture(tx, avoir);
      await comptabiliserAvoir(tx, avoir);

      return tx.avoir.findUnique({ where: { id: avoir.id }, include: INCLUDE });
    });
  },

  /** BROUILLON → EMIS : applique les effets stock + règlement. */
  async emettre(id) {
    const a = await prisma.avoir.findUnique({
      where:  { id },
      select: {
        id: true, statut: true, numero: true, factureId: true, date: true,
        total: true, sousTotal: true, montantTva: true, stockRestitue: true,
        lignes: { select: { produitId: true, quantite: true } },
      },
    });
    if (!a) throw err('Avoir introuvable', 404);
    if (a.statut !== 'BROUILLON') throw err(`Avoir déjà ${a.statut.toLowerCase()}`, 422);

    return prisma.$transaction(async (tx) => {
      await tx.avoir.update({ where: { id }, data: { statut: 'EMIS' } });
      await restituerStockAvoir(tx, a);
      await imputerSurFacture(tx, a);
      await comptabiliserAvoir(tx, a);
      return tx.avoir.findUnique({ where: { id }, include: INCLUDE });
    });
  },

  /** Notes / motif librement ; `statut: 'ANNULE'` déclenche la reprise des effets. */
  async update(id, data) {
    const a = await prisma.avoir.findUnique({
      where:  { id },
      select: {
        id: true, statut: true, numero: true, factureId: true, montantImpute: true, stockRestitue: true,
        lignes: { select: { produitId: true, quantite: true } },
      },
    });
    if (!a) throw err('Avoir introuvable', 404);

    if (data.statut && data.statut !== 'ANNULE' && data.statut !== a.statut) {
      throw err('Transition de statut non autorisée (utilisez « émettre » ou « annuler »)', 422);
    }

    const champs = {};
    if (data.motif !== undefined) champs.motif = data.motif;
    if (data.notes !== undefined) champs.notes = data.notes;

    if (data.statut === 'ANNULE' && a.statut !== 'ANNULE') {
      return prisma.$transaction(async (tx) => {
        await tx.avoir.update({ where: { id }, data: { ...champs, statut: 'ANNULE' } });
        if (a.stockRestitue)                       await reprendreStockAvoir(tx, { ...a, stockRestitue: true });
        if (!new Decimal(a.montantImpute).eq(0))   await desimputerFacture(tx, a);
        await extourneSource(tx, 'AVOIR', id, { libelle: `Annulation avoir ${a.numero}` });
        return tx.avoir.findUnique({ where: { id }, include: INCLUDE });
      });
    }

    return prisma.avoir.update({ where: { id }, data: champs, include: INCLUDE });
  },

  /** Suppression réservée aux brouillons. */
  async remove(id) {
    const a = await prisma.avoir.findUnique({ where: { id }, select: { id: true, statut: true } });
    if (!a) throw err('Avoir introuvable', 404);
    if (a.statut !== 'BROUILLON') {
      throw err('Seul un avoir en brouillon peut être supprimé — annulez-le d\'abord', 409);
    }
    await prisma.avoir.delete({ where: { id } });
  },
};
