import { prisma } from '../db.js';
import { Decimal } from '@prisma/client/runtime/library';
import { createNotif, getAdminUserIds } from '../utils/notif.js';

async function nextNumeroTx(tx) {
  const last = await tx.facture.findFirst({ orderBy: { createdAt: 'desc' }, select: { numero: true } });
  if (!last) return 'FAC-0001';
  const m = last.numero.match(/(\d+)$/);
  const n = m ? parseInt(m[1]) + 1 : 1;
  return `FAC-${String(n).padStart(4, '0')}`;
}

export const facturesService = {

  async findAll({ statut, clientId, page = 1, limit = 20 }) {
    const skip  = (page - 1) * limit;
    const where = {
      ...(statut   && { statut }),
      ...(clientId && { clientId }),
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
    const result = await prisma.$transaction(async (tx) => {

      // ── Validation produits (vendable + stock) ───────────────────────────────
      const isConfirmed = data.statut && data.statut !== 'BROUILLON';
      for (const l of lignes) {
        if (!l.produitId) continue;
        const prod = await tx.produit.findUnique({
          where:  { id: l.produitId },
          select: { nom: true, type: true, vendable: true },
        });
        if (!prod) continue;

        // 1. Produit non vendable → interdit
        if (prod.vendable === false) {
          throw Object.assign(
            new Error(`Le produit "${prod.nom}" ne peut pas être vendu (politique commerciale désactivée).`),
            { status: 422 }
          );
        }

        // 2. Stock insuffisant → interdit pour les produits stockables (hors BROUILLON)
        if (isConfirmed && (prod.type === 'PRODUIT' || prod.type === 'COMPOSE')) {
          const stocks = await tx.stock.findMany({
            where:  { produitId: l.produitId },
            select: { quantite: true },
          });
          const stockTotal = stocks.reduce((s, st) => s + Number(st.quantite), 0);
          const qteRequise = Number(l.quantite);

          if (stockTotal < qteRequise) {
            throw Object.assign(
              new Error(
                `Stock insuffisant pour "${prod.nom}" : ` +
                `disponible ${stockTotal}, demandé ${qteRequise}. ` +
                `Réapprovisionnez le stock ou créez un brouillon.`
              ),
              { status: 422 }
            );
          }
        }
      }

      // ── Calcul TVA multi-taux ────────────────────────────────────────────────
      let sousTotal = new Decimal(0);
      const lignesCalc = lignes.map((l, i) => {
        const base  = new Decimal(l.prixUnitaire).mul(l.quantite);
        const apres = base.mul(1 - (l.remise || 0) / 100);
        sousTotal   = sousTotal.add(apres);
        return { ...l, ordre: i, total: apres };
      });
      const montantTva = lignes.reduce((acc, l) => {
        const ht = new Decimal(l.prixUnitaire).mul(l.quantite).mul(1 - (l.remise || 0) / 100);
        return acc.add(ht.mul((l.tva ?? 20) / 100));
      }, new Decimal(0));
      const total = sousTotal.add(montantTva);

      const numero = data.numero || await nextNumeroTx(tx);

      const parseDate = (d) => d ? new Date(d.length === 10 ? `${d}T00:00:00.000Z` : d) : undefined;
      const dateVal     = parseDate(data.date);
      const echeanceVal = parseDate(data.echeance);

      const facture = await tx.facture.create({
        data: {
          ...data,
          numero,
          date:     dateVal,
          echeance: echeanceVal,
          sousTotal,
          montantTva,
          total,
          lignes: { create: lignesCalc },
        },
        include: { lignes: true, client: { select: { id: true, nom: true } } },
      });

      // ── Déduction stock pour les factures confirmées ─────────────────────────
      if (isConfirmed) {
        for (const l of lignes) {
          if (!l.produitId) continue;
          const prod = await tx.produit.findUnique({
            where:  { id: l.produitId },
            select: { type: true, nom: true },
          });
          if (!prod || (prod.type !== 'PRODUIT' && prod.type !== 'COMPOSE')) continue;

          let stock = await tx.stock.findFirst({
            where: { produitId: l.produitId, emplacement: 'Principal' },
          });
          if (!stock) {
            stock = await tx.stock.create({
              data: { produitId: l.produitId, quantite: 0, emplacement: 'Principal' },
            });
          }
          await tx.stock.update({
            where: { id: stock.id },
            data:  { quantite: { decrement: Number(l.quantite) } },
          });
          await tx.mouvementStock.create({
            data: {
              stockId:   stock.id,
              type:      'SORTIE',
              quantite:  Number(l.quantite),
              motif:     `Vente — ${facture.numero}`,
              reference: facture.numero,
            },
          });
        }
      }

      return facture;
    });

    return result;
  },

  async update(id, data) {
    // NB : `select` seul (Prisma interdit `select` + `include` simultanés).
    const existing = await prisma.facture.findUnique({
      where:  { id },
      select: { id: true, statut: true, numero: true, montantPaye: true, total: true, client: { select: { nom: true } } },
    });
    if (!existing) throw Object.assign(new Error('Facture introuvable'), { status: 404 });

    // LOG-6 (défense) — PARTIELLEMENT_PAYEE / PAYEE sont dérivés du règlement.
    if (data.statut === 'PAYEE' || data.statut === 'PARTIELLEMENT_PAYEE') {
      throw Object.assign(
        new Error('Le statut de règlement est dérivé des paiements — non modifiable directement.'),
        { status: 422 },
      );
    }

    const updated = await prisma.facture.update({ where: { id }, data });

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
      select: { paiements: { select: { id: true } } },
    });
    if (!f) throw Object.assign(new Error('Facture introuvable'), { status: 404 });
    if (f.paiements?.length > 0) {
      throw Object.assign(
        new Error('Impossible de supprimer une facture avec des paiements enregistrés'),
        { status: 409 }
      );
    }
    await prisma.facture.delete({ where: { id } });
  },

  /**
   * Enregistre un paiement et met à jour le statut de la facture dans une transaction.
   * Validations :
   *  - facture non annulée
   *  - montant > 0
   *  - pas de surpaiement
   */
  async addPaiement(factureId, { montant, mode, date, reference, notes }) {
    if (!montant || Number(montant) <= 0) {
      throw Object.assign(new Error('Le montant doit être supérieur à 0'), { status: 422 });
    }

    return prisma.$transaction(async (tx) => {
      const f = await tx.facture.findUnique({ where: { id: factureId } });
      if (!f) throw Object.assign(new Error('Facture introuvable'), { status: 404 });

      if (f.statut === 'ANNULEE') {
        throw Object.assign(new Error('Impossible d\'encaisser un paiement sur une facture annulée'), { status: 422 });
      }

      const montantDecimal = new Decimal(montant);
      const dejaPayé      = new Decimal(f.montantPaye);
      const totalFacture  = new Decimal(f.total);

      // Vérifier surpaiement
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

      return { facture: updated, paiement };
    });
  },

  async deletePaiement(paiementId) {
    return prisma.$transaction(async (tx) => {
      const p = await tx.paiement.findUnique({ where: { id: paiementId } });
      if (!p) throw Object.assign(new Error('Paiement introuvable'), { status: 404 });

      await tx.paiement.delete({ where: { id: paiementId } });

      // Recalculer montantPaye de la facture
      const agg = await tx.paiement.aggregate({
        where: { factureId: p.factureId },
        _sum:  { montant: true },
      });
      const newPaye = new Decimal(agg._sum.montant ?? 0);
      const f       = await tx.facture.findUnique({ where: { id: p.factureId } });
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
