import { prisma } from '../db.js';
import { Decimal } from '@prisma/client/runtime/library';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function calcTotaux(lignes) {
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
  return { lignesCalc, sousTotal, montantTva, total };
}

async function nextNumeroTx(tx) {
  const last = await tx.commande.findFirst({ orderBy: { createdAt: 'desc' }, select: { numero: true } });
  if (!last) return 'CMD-0001';
  const m = last.numero.match(/(\d+)$/);
  const n = m ? parseInt(m[1]) + 1 : 1;
  return `CMD-${String(n).padStart(4, '0')}`;
}

async function nextNumeroFactureTx(tx) {
  const last = await tx.facture.findFirst({ orderBy: { createdAt: 'desc' }, select: { numero: true } });
  if (!last) return 'FAC-0001';
  const m = last.numero.match(/(\d+)$/);
  const n = m ? parseInt(m[1]) + 1 : 1;
  return `FAC-${String(n).padStart(4, '0')}`;
}

// ─── Service ──────────────────────────────────────────────────────────────────

export const commandesService = {

  async findAll({ statut, clientId, page = 1, limit = 20 }) {
    const skip  = (page - 1) * limit;
    const where = {
      ...(statut   && { statut }),
      ...(clientId && { clientId }),
    };
    const [data, total] = await Promise.all([
      prisma.commande.findMany({
        where, skip, take: limit,
        orderBy: { date: 'desc' },
        include: { client: { select: { id: true, nom: true } } },
      }),
      prisma.commande.count({ where }),
    ]);
    return { data, total, page, pages: Math.ceil(total / limit) };
  },

  async findOne(id) {
    const c = await prisma.commande.findUnique({
      where: { id },
      include: {
        client:   true,
        lignes:   { orderBy: { ordre: 'asc' } },
        devis:    { select: { id: true, numero: true } },
        factures: { select: { id: true, numero: true, statut: true, total: true } },
      },
    });
    if (!c) throw Object.assign(new Error('Commande introuvable'), { status: 404 });
    return c;
  },

  async create({ lignes = [], ...data }) {
    if (data.clientId) {
      const c = await prisma.client.findUnique({ where: { id: data.clientId }, select: { id: true } });
      if (!c) throw Object.assign(new Error('Client introuvable. Sélectionnez un client valide.'), { status: 404 });
    }
    return prisma.$transaction(async (tx) => {
      const { lignesCalc, sousTotal, montantTva, total } = calcTotaux(lignes);
      const parseDate    = (d) => d ? new Date(d.length === 10 ? `${d}T00:00:00.000Z` : d) : undefined;
      const numero       = data.numero   || await nextNumeroTx(tx);
      const dateVal      = parseDate(data.date);
      const livraisonVal = parseDate(data.livraison);
      return tx.commande.create({
        data: {
          ...data,
          numero,
          date:      dateVal,
          livraison: livraisonVal,
          sousTotal,
          montantTva,
          total,
          lignes: { create: lignesCalc },
        },
        include: { lignes: true, client: { select: { id: true, nom: true } } },
      });
    });
  },

  async update(id, { lignes, ...data }) {
    const existing = await prisma.commande.findUnique({ where: { id }, select: { id: true } });
    if (!existing) throw Object.assign(new Error('Commande introuvable'), { status: 404 });

    // Convertir dates string → Date (UTC minuit)
    const parseDate = (d) => d ? new Date(d.length === 10 ? `${d}T00:00:00.000Z` : d) : undefined;
    if (data.date)      data.date      = parseDate(data.date);
    if (data.livraison) data.livraison = parseDate(data.livraison);

    if (lignes) {
      return prisma.$transaction(async (tx) => {
        await tx.ligneCommande.deleteMany({ where: { commandeId: id } });
        const { lignesCalc, sousTotal, montantTva, total } = calcTotaux(lignes);
        return tx.commande.update({
          where: { id },
          data: { ...data, sousTotal, montantTva, total, lignes: { create: lignesCalc } },
          include: { lignes: true, client: { select: { id: true, nom: true } } },
        });
      });
    }
    return prisma.commande.update({ where: { id }, data });
  },

  async remove(id) {
    const c = await prisma.commande.findUnique({
      where: { id },
      select: { factures: { select: { id: true } } },
    });
    if (!c) throw Object.assign(new Error('Commande introuvable'), { status: 404 });
    if (c.factures?.length > 0) {
      throw Object.assign(new Error('Impossible de supprimer une commande liée à une facture'), { status: 409 });
    }
    await prisma.commande.delete({ where: { id } });
  },

  /**
   * Convertit une commande en facture dans une transaction atomique.
   * Validations :
   *  - commande non annulée
   *  - pas de facture existante (anti double-facturation)
   */
  async convertToFacture(id) {
    return prisma.$transaction(async (tx) => {
      // 1. Récupérer commande avec client, lignes et factures existantes
      const c = await tx.commande.findUnique({
        where: { id },
        include: {
          client:   true,
          lignes:   { orderBy: { ordre: 'asc' } },
          factures: { select: { id: true, numero: true } },
        },
      });
      if (!c) throw Object.assign(new Error('Commande introuvable'), { status: 404 });

      // 2. Validation statut
      if (c.statut === 'ANNULEE') {
        throw Object.assign(new Error('Impossible de facturer une commande annulée'), { status: 422 });
      }

      // 3. Interdire la facturation d'une commande sans lignes
      if (!c.lignes || c.lignes.length === 0) {
        throw Object.assign(new Error('Impossible de facturer une commande sans lignes'), { status: 422 });
      }

      // 4. Anti double-facturation
      if (c.factures && c.factures.length > 0) {
        throw Object.assign(
          new Error(`Cette commande est déjà facturée (${c.factures.map(f => f.numero).join(', ')})`),
          { status: 409 }
        );
      }

      // 5. Créer la facture en copiant toutes les lignes (produitId inclus)
      const numero = await nextNumeroFactureTx(tx);
      const facture = await tx.facture.create({
        data: {
          numero,
          clientId:   c.clientId,
          commandeId: c.id,
          objet:      c.objet,
          sousTotal:  c.sousTotal,
          montantTva: c.montantTva,
          total:      c.total,
          lignes: {
            create: c.lignes.map((l, i) => ({
              ordre:        i,
              produitId:    l.produitId ?? undefined,
              designation:  l.designation,
              description:  l.description,
              quantite:     l.quantite,
              unite:        l.unite,
              prixUnitaire: l.prixUnitaire,
              remise:       l.remise,
              tva:          l.tva,
              total:        l.total,
            })),
          },
        },
        include: {
          client: { select: { id: true, nom: true, email: true, telephone: true } },
          lignes: { orderBy: { ordre: 'asc' } },
        },
      });

      // 6. Passer la commande EN_COURS
      await tx.commande.update({ where: { id }, data: { statut: 'EN_COURS' } });

      return facture;
    });
  },
};
