import { prisma } from '../db.js';
import { Decimal } from '@prisma/client/runtime/library';
import { createNotif, getAdminUserIds } from '../utils/notif.js';
import { nextNumero } from '../utils/reference.js';
import { engagerVenteFacture, annulerVenteFacture } from './stockMvt.service.js';
import { comptabiliserFacture, comptabiliserPaiement, extourneSource } from './compta.service.js';

// Une facture « confirmée » (≠ brouillon, ≠ annulée) engage le stock.
const estConfirmee = (s) => s !== 'BROUILLON' && s !== 'ANNULEE';

export const facturesService = {

  async findAll({ statut, clientId, search, page = 1, limit = 20 }) {
    const skip  = (page - 1) * limit;
    const where = {
      ...(statut   && { statut }),
      ...(clientId && { clientId }),
      ...(search && {
        OR: [
          { numero: { contains: search, mode: 'insensitive' } },
          { objet:  { contains: search, mode: 'insensitive' } },
          { client: { nom: { contains: search, mode: 'insensitive' } } },
        ],
      }),
    };

    const [data, total] = await Promise.all([
      prisma.facture.findMany({
        where, skip, take: limit,
        orderBy: { date: 'desc' },
        include: {
          client: { select: { id: true, nom: true } },
          lignes: { orderBy: { ordre: 'asc' } },
        },
      }),
      prisma.facture.count({ where }),
    ]);

    return { data, total, page, pages: Math.ceil(total / limit) };
  },

  /** Agrégats pour les cartes KPI (indépendants de la pagination). */
  async stats() {
    const [agg, retard, enAttente] = await Promise.all([
      prisma.facture.aggregate({ _sum: { total: true, montantPaye: true } }),
      prisma.facture.count({ where: { statut: 'EN_RETARD' } }),
      prisma.facture.aggregate({
        where: { statut: { notIn: ['PAYEE', 'ANNULEE'] } },
        _sum:  { total: true, montantPaye: true },
      }),
    ]);
    return {
      totalFacture:   Number(agg._sum.total ?? 0),
      totalRegle:     Number(agg._sum.montantPaye ?? 0),
      totalEnAttente: Number(enAttente._sum.total ?? 0) - Number(enAttente._sum.montantPaye ?? 0),
      countRetard:    retard,
    };
  },

  async findOne(id) {
    const f = await prisma.facture.findUnique({
      where: { id },
      include: {
        client:    true,
        lignes:    { orderBy: { ordre: 'asc' } },
        paiements: { orderBy: { date: 'desc' } },
        commande:  { select: { id: true, numero: true } },
      },
    });
    if (!f) throw Object.assign(new Error('Facture introuvable'), { status: 404 });
    return f;
  },

  async create({ lignes = [], ...data }) {
    return prisma.$transaction(async (tx) => {
      const isConfirmed = data.statut ? estConfirmee(data.statut) : false;

      // ── M5 — devise : les prix saisis sont dans `devise`, on stocke en base.
      const taux = new Decimal(data.tauxChange || 1);
      data.devise     = (data.devise || 'MAD').toUpperCase();
      data.tauxChange = taux;
      const lignesConv = taux.equals(1)
        ? lignes
        : lignes.map((l) => ({ ...l, prixUnitaire: new Decimal(l.prixUnitaire).mul(taux) }));

      // ── Calcul TVA multi-taux (en devise de base) ─────────────────────────
      let sousTotal = new Decimal(0);
      const lignesCalc = lignesConv.map((l, i) => {
        const base  = new Decimal(l.prixUnitaire).mul(l.quantite);
        const apres = base.mul(1 - (l.remise || 0) / 100);
        sousTotal   = sousTotal.add(apres);
        return { ...l, ordre: i, total: apres };
      });
      const montantTva = lignesConv.reduce((acc, l) => {
        const ht = new Decimal(l.prixUnitaire).mul(l.quantite).mul(1 - (l.remise || 0) / 100);
        return acc.add(ht.mul((l.tva ?? 20) / 100));
      }, new Decimal(0));
      const total = sousTotal.add(montantTva);

      const numero = data.numero || await nextNumero(tx, 'FACTURE');
      const parseDate = (d) => d ? new Date(d.length === 10 ? `${d}T00:00:00.000Z` : d) : undefined;

      const facture = await tx.facture.create({
        data: {
          ...data,
          numero,
          date:     parseDate(data.date),
          echeance: parseDate(data.echeance),
          sousTotal,
          montantTva,
          total,
          lignes: { create: lignesCalc },
        },
        include: { lignes: true, client: { select: { id: true, nom: true } } },
      });

      // ── Engagement du stock + comptabilisation si la facture naît confirmée ─
      if (isConfirmed) {
        await engagerVenteFacture(tx, { ...facture, stockEngage: false });
        await comptabiliserFacture(tx, facture);
      }

      return facture;
    });
  },

  async update(id, data) {
    const existing = await prisma.facture.findUnique({
      where:  { id },
      select: {
        id: true, statut: true, numero: true, montantPaye: true,
        total: true, sousTotal: true, montantTva: true, date: true, stockEngage: true,
        client: { select: { nom: true } },
        lignes: { select: { produitId: true, quantite: true } },
      },
    });
    if (!existing) throw Object.assign(new Error('Facture introuvable'), { status: 404 });

    // LOG-6 — PARTIELLEMENT_PAYEE / PAYEE sont dérivés du règlement.
    if (data.statut === 'PAYEE' || data.statut === 'PARTIELLEMENT_PAYEE') {
      throw Object.assign(
        new Error('Le statut de règlement est dérivé des paiements — non modifiable directement.'),
        { status: 422 },
      );
    }

    const nouveauStatut = data.statut ?? existing.statut;
    // Transitions réelles uniquement (pas ENVOYEE→EN_RETARD, deux statuts confirmés).
    const entreEnConfirme = !estConfirmee(existing.statut) && estConfirmee(nouveauStatut);
    const passeEnAnnule   = existing.statut !== 'ANNULEE' && nouveauStatut === 'ANNULEE';

    const updated = await prisma.$transaction(async (tx) => {
      const u = await tx.facture.update({ where: { id }, data });

      // LOG-3 — brouillon → confirmé : stock engagé + pièce comptable (VT).
      if (entreEnConfirme && !existing.stockEngage) {
        await engagerVenteFacture(tx, { ...existing, stockEngage: false });
      }
      if (entreEnConfirme) {
        await comptabiliserFacture(tx, existing);
      }
      // LOG-4 — → ANNULEE : restitution du stock + extourne comptable.
      if (passeEnAnnule && existing.stockEngage) {
        await annulerVenteFacture(tx, { ...existing, stockEngage: true });
      }
      if (passeEnAnnule) {
        await extourneSource(tx, 'FACTURE', id, { libelle: `Annulation facture ${existing.numero}` });
      }
      return u;
    });

    // Notification si passage EN_RETARD
    if (data.statut === 'EN_RETARD' && existing.statut !== 'EN_RETARD') {
      const adminIds = await getAdminUserIds();
      await createNotif(adminIds, {
        type:    'error',
        titre:   'Facture en retard',
        message: `${existing.numero} — ${existing.client?.nom ?? ''}  n'a pas été réglée à temps.`,
        lien:    '/finance/facturation',
      });
    }
    return updated;
  },

  async remove(id) {
    const f = await prisma.facture.findUnique({
      where:  { id },
      select: {
        id: true, numero: true, stockEngage: true,
        paiements: { select: { id: true } },
        lignes:    { select: { produitId: true, quantite: true } },
      },
    });
    if (!f) throw Object.assign(new Error('Facture introuvable'), { status: 404 });
    if (f.paiements?.length > 0) {
      throw Object.assign(
        new Error('Impossible de supprimer une facture avec des paiements enregistrés'),
        { status: 409 }
      );
    }

    await prisma.$transaction(async (tx) => {
      if (f.stockEngage) {
        await annulerVenteFacture(tx, { ...f, stockEngage: true });
      }
      await extourneSource(tx, 'FACTURE', id, { libelle: `Suppression facture ${f.numero}` });
      await tx.facture.delete({ where: { id } });
    });
  },

  /**
   * Enregistre un paiement et met à jour le statut de la facture dans une transaction.
   * Validations : facture non annulée, montant > 0, pas de surpaiement.
   */
  async addPaiement(factureId, { montant, mode, date, reference, notes }) {
    if (!montant || Number(montant) <= 0) {
      throw Object.assign(new Error('Le montant doit être supérieur à 0'), { status: 422 });
    }

    return prisma.$transaction(async (tx) => {
      const f = await tx.facture.findUnique({
        where:  { id: factureId },
        select: {
          id: true, statut: true, numero: true, date: true,
          total: true, sousTotal: true, montantTva: true, montantPaye: true, stockEngage: true,
          lignes: { select: { produitId: true, quantite: true } },
        },
      });
      if (!f) throw Object.assign(new Error('Facture introuvable'), { status: 404 });

      if (f.statut === 'ANNULEE') {
        throw Object.assign(new Error('Impossible d\'encaisser un paiement sur une facture annulée'), { status: 422 });
      }

      const montantDecimal = new Decimal(montant);
      const dejaPayé      = new Decimal(f.montantPaye);
      const totalFacture  = new Decimal(f.total);

      if (dejaPayé.add(montantDecimal).gt(totalFacture.mul(1.001))) {
        throw Object.assign(
          new Error(`Paiement de ${montant} MAD dépasse le restant dû (${totalFacture.sub(dejaPayé).toFixed(2)} MAD)`),
          { status: 422 }
        );
      }

      const paiement = await tx.paiement.create({
        data: { factureId, montant: montantDecimal, mode, date: date ? new Date(date) : new Date(), reference, notes },
        include: { facture: { select: { numero: true, client: { select: { nom: true } } } } },
      });

      const newPaye = dejaPayé.add(montantDecimal);
      const statut  = newPaye.gte(totalFacture.mul(0.999)) ? 'PAYEE'
                    : newPaye.gt(0)                         ? 'PARTIELLEMENT_PAYEE'
                    : f.statut;

      const updated = await tx.facture.update({
        where: { id: factureId },
        data:  { montantPaye: newPaye, statut },
      });

      // Un premier règlement sort la facture du brouillon → engage le stock.
      if (estConfirmee(statut) && !f.stockEngage) {
        await engagerVenteFacture(tx, { ...f, stockEngage: false });
      }
      // Comptabilisation : la facture (idempotent) puis l'encaissement.
      if (estConfirmee(statut)) {
        await comptabiliserFacture(tx, f);
      }
      await comptabiliserPaiement(tx, { paiement, facture: f });

      return { facture: updated, paiement };
    });
  },

  async deletePaiement(paiementId) {
    return prisma.$transaction(async (tx) => {
      const p = await tx.paiement.findUnique({ where: { id: paiementId } });
      if (!p) throw Object.assign(new Error('Paiement introuvable'), { status: 404 });

      await extourneSource(tx, 'PAIEMENT', paiementId, { libelle: 'Annulation règlement' });
      await tx.paiement.delete({ where: { id: paiementId } });

      const agg = await tx.paiement.aggregate({
        where: { factureId: p.factureId },
        _sum:  { montant: true },
      });
      const newPaye = new Decimal(agg._sum.montant ?? 0);
      const f       = await tx.facture.findUnique({ where: { id: p.factureId } });
      // Le stock reste engagé : EN_ATTENTE est un statut confirmé.
      const statut  = newPaye.gte(new Decimal(f.total).mul(0.999)) ? 'PAYEE'
                    : newPaye.gt(0)                                  ? 'PARTIELLEMENT_PAYEE'
                    : 'EN_ATTENTE';

      await tx.facture.update({
        where: { id: p.factureId },
        data:  { montantPaye: newPaye, statut },
      });
    });
  },
};
