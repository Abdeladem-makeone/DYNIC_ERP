import { prisma } from '../db.js';
import { Decimal } from '@prisma/client/runtime/library';
import { nextNumero } from '../utils/reference.js';
import {
  comptabiliserFactureFournisseur, comptabiliserPaiementFournisseur, extourneSource,
} from './compta.service.js';

// ═════════════════════════════════════════════════════════════════════════════
// Dettes fournisseurs / 3-way match (M10)
// BC (Achat) ⇄ réception (LigneAchat.stockMaj) ⇄ facture fournisseur.
// ═════════════════════════════════════════════════════════════════════════════

const err = (message, status) => Object.assign(new Error(message), { status });
const parseDate = (d) => (d ? new Date(d.length === 10 ? `${d}T00:00:00.000Z` : d) : undefined);

/** Totaux + normalisation des lignes (même logique que factures de vente). */
function calcTotaux(lignes) {
  let sousTotal = new Decimal(0);
  const lignesCalc = lignes.map((l, i) => {
    const base  = new Decimal(l.prixUnitaire).mul(l.quantite);
    const apres = base.mul(1 - (Number(l.remise) || 0) / 100);
    sousTotal   = sousTotal.add(apres);
    return {
      ordre: i,
      designation:  l.designation,
      quantite:     l.quantite,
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

/** Rapprochement 3-way : compare le total facture au total du BC. */
function evaluerMatch(totalFacture, achat) {
  if (!achat) return { matchStatut: 'NON_RAPPROCHE', ecart: new Decimal(0) };
  const ecart = new Decimal(totalFacture).sub(achat.total);
  const tol   = Math.max(10, Number(achat.total) * 0.005);
  const recu  = achat.statut === 'RECU' || achat.statut === 'PARTIELLEMENT_RECU';
  const ok    = Math.abs(Number(ecart)) <= tol && recu;
  return { matchStatut: ok ? 'OK' : 'ECART', ecart };
}

const statutDepuisPaye = (paye, total, litige) => {
  if (litige) return 'LITIGE';
  const p = new Decimal(paye), t = new Decimal(total);
  if (p.gte(t.mul(0.999))) return 'PAYEE';
  if (p.gt(0))             return 'PARTIELLEMENT_PAYEE';
  return 'A_PAYER';
};

const INCLUDE = {
  fournisseurRel: { select: { id: true, nom: true, code: true } },
  achat:          { select: { id: true, numero: true, total: true, statut: true } },
  lignes:         { orderBy: { ordre: 'asc' } },
  paiements:      { orderBy: { date: 'desc' } },
};

export const facturesFournisseursService = {

  async findAll({ statut, fournisseurId, search, page = 1, limit = 20 }) {
    const skip  = (page - 1) * limit;
    const where = {
      ...(statut && { statut }),
      ...(fournisseurId && { fournisseurId }),
      ...(search && {
        OR: [
          { numero:         { contains: search, mode: 'insensitive' } },
          { refFournisseur: { contains: search, mode: 'insensitive' } },
          { fournisseur:    { contains: search, mode: 'insensitive' } },
        ],
      }),
    };
    const [data, total] = await Promise.all([
      prisma.factureFournisseur.findMany({ where, skip, take: limit, orderBy: { date: 'desc' }, include: INCLUDE }),
      prisma.factureFournisseur.count({ where }),
    ]);
    return { data, total, page, pages: Math.ceil(total / limit) };
  },

  async findOne(id) {
    const ff = await prisma.factureFournisseur.findUnique({ where: { id }, include: INCLUDE });
    if (!ff) throw err('Facture fournisseur introuvable', 404);
    return ff;
  },

  async stats() {
    const [ouvertes, litige] = await Promise.all([
      prisma.factureFournisseur.findMany({
        where:  { statut: { in: ['A_PAYER', 'PARTIELLEMENT_PAYEE', 'LITIGE'] } },
        select: { total: true, montantPaye: true, echeance: true, statut: true },
      }),
      prisma.factureFournisseur.count({ where: { statut: 'LITIGE' } }),
    ]);
    const now = new Date();
    let totalDu = 0, echu = 0;
    for (const f of ouvertes) {
      const reste = Number(f.total) - Number(f.montantPaye);
      totalDu += reste;
      if (f.echeance && new Date(f.echeance) < now) echu += reste;
    }
    return {
      totalDu:  +totalDu.toFixed(2),
      echu:     +echu.toFixed(2),
      nbOuvertes: ouvertes.length,
      enLitige: litige,
    };
  },

  /** Échéancier des décaissements : dettes ouvertes regroupées par ancienneté d'échéance. */
  async echeancier() {
    const rows = await prisma.factureFournisseur.findMany({
      where:  { statut: { in: ['A_PAYER', 'PARTIELLEMENT_PAYEE', 'LITIGE'] } },
      select: { id: true, numero: true, fournisseur: true, total: true, montantPaye: true, echeance: true, date: true, statut: true },
      orderBy: { echeance: 'asc' },
    });
    const now = new Date(); now.setHours(0, 0, 0, 0);
    const buckets = { enRetard: 0, j0_30: 0, j31_60: 0, j61_90: 0, au_dela: 0 };
    const lignes = rows.map((f) => {
      const reste = +(Number(f.total) - Number(f.montantPaye)).toFixed(2);
      const ech = f.echeance ? new Date(f.echeance) : new Date(f.date);
      const j = Math.floor((ech - now) / 86400000);
      const bucket = j < 0 ? 'enRetard' : j <= 30 ? 'j0_30' : j <= 60 ? 'j31_60' : j <= 90 ? 'j61_90' : 'au_dela';
      buckets[bucket] += reste;
      return { id: f.id, numero: f.numero, fournisseur: f.fournisseur, echeance: (f.echeance ?? f.date), reste, statut: f.statut, jours: j };
    });
    for (const k of Object.keys(buckets)) buckets[k] = +buckets[k].toFixed(2);
    return { buckets, lignes };
  },

  /** Crée la facture fournisseur (+ pièce comptable). Rapprochement auto si `achatId`. */
  async create({ lignes = [], fournisseur, fournisseurId, achatId, refFournisseur, date, echeance, notes }) {
    if (!lignes.length) throw err('Au moins une ligne est requise', 422);

    if (fournisseurId) {
      const f = await prisma.fournisseur.findUnique({ where: { id: fournisseurId }, select: { id: true, nom: true } });
      if (!f) throw err('Fournisseur introuvable', 404);
      fournisseur = fournisseur || f.nom;
    }

    let achat = null;
    if (achatId) {
      achat = await prisma.achat.findUnique({ where: { id: achatId }, select: { id: true, total: true, statut: true } });
      if (!achat) throw err('Bon de commande introuvable', 404);
    }

    const { lignesCalc, sousTotal, montantTva, total } = calcTotaux(lignes);
    const { matchStatut, ecart } = evaluerMatch(total, achat);
    const enLitige = matchStatut === 'ECART';

    return prisma.$transaction(async (tx) => {
      const numero = await nextNumero(tx, 'FACTURE_FOURNISSEUR');
      const ff = await tx.factureFournisseur.create({
        data: {
          numero,
          fournisseur,
          fournisseurId: fournisseurId ?? null,
          achatId:       achatId ?? null,
          refFournisseur: refFournisseur ?? null,
          date:     parseDate(date),
          echeance: parseDate(echeance),
          statut:   enLitige ? 'LITIGE' : 'A_PAYER',
          sousTotal, montantTva, total,
          ecartMontant: ecart,
          matchStatut,
          notes: notes ?? null,
          lignes: { create: lignesCalc },
        },
        include: { lignes: true },
      });

      await comptabiliserFactureFournisseur(tx, ff);
      return tx.factureFournisseur.findUnique({ where: { id: ff.id }, include: INCLUDE });
    });
  },

  async update(id, data) {
    const ff = await prisma.factureFournisseur.findUnique({
      where: { id }, select: { id: true, statut: true, numero: true },
    });
    if (!ff) throw err('Facture fournisseur introuvable', 404);

    if (data.statut && data.statut !== 'ANNULEE' && data.statut !== ff.statut) {
      throw err('Transition de statut non autorisée', 422);
    }

    const champs = {};
    if (data.echeance !== undefined)       champs.echeance = parseDate(data.echeance) ?? null;
    if (data.refFournisseur !== undefined) champs.refFournisseur = data.refFournisseur;
    if (data.notes !== undefined)          champs.notes = data.notes;

    if (data.statut === 'ANNULEE' && ff.statut !== 'ANNULEE') {
      return prisma.$transaction(async (tx) => {
        await tx.factureFournisseur.update({ where: { id }, data: { ...champs, statut: 'ANNULEE' } });
        await extourneSource(tx, 'FACTURE_FRN', id, { libelle: `Annulation facture fournisseur ${ff.numero}` });
        return tx.factureFournisseur.findUnique({ where: { id }, include: INCLUDE });
      });
    }
    return prisma.factureFournisseur.update({ where: { id }, data: champs, include: INCLUDE });
  },

  /** (Re)lie un BC et recalcule le rapprochement. */
  async rapprocher(id, { achatId }) {
    const ff = await prisma.factureFournisseur.findUnique({
      where: { id }, select: { id: true, total: true, statut: true },
    });
    if (!ff) throw err('Facture fournisseur introuvable', 404);
    if (ff.statut === 'ANNULEE' || ff.statut === 'PAYEE') throw err('Facture non rapprochable dans cet état', 422);

    const achat = await prisma.achat.findUnique({ where: { id: achatId }, select: { id: true, total: true, statut: true } });
    if (!achat) throw err('Bon de commande introuvable', 404);

    const { matchStatut, ecart } = evaluerMatch(ff.total, achat);
    const nouvStatut = matchStatut === 'ECART' ? 'LITIGE'
      : (ff.statut === 'LITIGE' ? 'A_PAYER' : ff.statut);

    return prisma.factureFournisseur.update({
      where: { id },
      data:  { achatId, matchStatut, ecartMontant: ecart, statut: nouvStatut },
      include: INCLUDE,
    });
  },

  /** Tranche un litige : `accepter` → A_PAYER (validé pour paiement), sinon ANNULEE. */
  async resoudreLitige(id, { accepter = true } = {}) {
    const ff = await prisma.factureFournisseur.findUnique({
      where: { id }, select: { id: true, statut: true, numero: true },
    });
    if (!ff) throw err('Facture fournisseur introuvable', 404);
    if (ff.statut !== 'LITIGE') throw err('Cette facture n\'est pas en litige', 422);

    if (accepter) {
      return prisma.factureFournisseur.update({
        where: { id }, data: { statut: 'A_PAYER', matchStatut: 'OK' }, include: INCLUDE,
      });
    }
    return prisma.$transaction(async (tx) => {
      await tx.factureFournisseur.update({ where: { id }, data: { statut: 'ANNULEE' } });
      await extourneSource(tx, 'FACTURE_FRN', id, { libelle: `Rejet facture fournisseur ${ff.numero}` });
      return tx.factureFournisseur.findUnique({ where: { id }, include: INCLUDE });
    });
  },

  async addPaiement(factureId, { montant, mode = 'VIREMENT', date, reference, notes }) {
    if (!montant || Number(montant) <= 0) throw err('Le montant doit être supérieur à 0', 422);

    return prisma.$transaction(async (tx) => {
      const f = await tx.factureFournisseur.findUnique({
        where: { id: factureId },
        select: { id: true, numero: true, fournisseur: true, statut: true, total: true, montantPaye: true },
      });
      if (!f) throw err('Facture fournisseur introuvable', 404);
      if (f.statut === 'ANNULEE') throw err('Facture annulée', 422);
      if (f.statut === 'LITIGE')  throw err('Résolvez le litige (rapprochement) avant de payer', 422);

      const m = new Decimal(montant);
      const dejaPaye = new Decimal(f.montantPaye);
      if (dejaPaye.add(m).gt(new Decimal(f.total).mul(1.001))) {
        throw err(`Paiement de ${montant} dépasse le restant dû (${new Decimal(f.total).sub(dejaPaye).toFixed(2)})`, 422);
      }

      const paiement = await tx.paiementFournisseur.create({
        data: { factureId, montant: m, mode, date: date ? new Date(date) : new Date(), reference, notes },
      });

      const newPaye = dejaPaye.add(m);
      const statut  = statutDepuisPaye(newPaye, f.total, false);
      const updated = await tx.factureFournisseur.update({
        where: { id: factureId }, data: { montantPaye: newPaye, statut },
      });

      await comptabiliserPaiementFournisseur(tx, { paiement, facture: f });
      return { facture: updated, paiement };
    });
  },

  async deletePaiement(paiementId) {
    return prisma.$transaction(async (tx) => {
      const p = await tx.paiementFournisseur.findUnique({ where: { id: paiementId } });
      if (!p) throw err('Paiement introuvable', 404);

      await extourneSource(tx, 'PAIEMENT_FRN', paiementId, { libelle: 'Annulation règlement fournisseur' });
      await tx.paiementFournisseur.delete({ where: { id: paiementId } });

      const agg = await tx.paiementFournisseur.aggregate({ where: { factureId: p.factureId }, _sum: { montant: true } });
      const newPaye = new Decimal(agg._sum.montant ?? 0);
      const f = await tx.factureFournisseur.findUnique({ where: { id: p.factureId }, select: { total: true } });
      await tx.factureFournisseur.update({
        where: { id: p.factureId },
        data:  { montantPaye: newPaye, statut: statutDepuisPaye(newPaye, f.total, false) },
      });
    });
  },

  async remove(id) {
    const f = await prisma.factureFournisseur.findUnique({
      where: { id }, select: { id: true, numero: true, statut: true, paiements: { select: { id: true } } },
    });
    if (!f) throw err('Facture fournisseur introuvable', 404);
    if (f.paiements.length) throw err('Impossible de supprimer : des règlements existent', 409);

    await prisma.$transaction(async (tx) => {
      await extourneSource(tx, 'FACTURE_FRN', id, { libelle: `Suppression facture fournisseur ${f.numero}` });
      await tx.factureFournisseur.delete({ where: { id } });
    });
  },
};
