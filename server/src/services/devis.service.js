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
  // TVA multi-taux : chaque ligne a son propre taux
  const montantTva = lignes.reduce((acc, l) => {
    const ht = new Decimal(l.prixUnitaire).mul(l.quantite).mul(1 - (l.remise || 0) / 100);
    return acc.add(ht.mul((l.tva ?? 20) / 100));
  }, new Decimal(0));
  const total = sousTotal.add(montantTva);
  return { lignesCalc, sousTotal, montantTva, total };
}

/** Génère le prochain numéro DEV-XXXX à l'intérieur d'une transaction */
async function nextNumeroTx(tx) {
  const last = await tx.devis.findFirst({ orderBy: { createdAt: 'desc' }, select: { numero: true } });
  if (!last) return 'DEV-0001';
  const m = last.numero.match(/(\d+)$/);
  const n = m ? parseInt(m[1]) + 1 : 1;
  return `DEV-${String(n).padStart(4, '0')}`;
}

async function nextNumeroCommandeTx(tx) {
  const last = await tx.commande.findFirst({ orderBy: { createdAt: 'desc' }, select: { numero: true } });
  if (!last) return 'CMD-0001';
  const m = last.numero.match(/(\d+)$/);
  const n = m ? parseInt(m[1]) + 1 : 1;
  return `CMD-${String(n).padStart(4, '0')}`;
}

// ─── Service ──────────────────────────────────────────────────────────────────

export const devisService = {

  async findAll({ statut, clientId, page = 1, limit = 20 }) {
    const skip  = (page - 1) * limit;
    const where = {
      ...(statut   && { statut }),
      ...(clientId && { clientId }),
    };
    const [data, total] = await Promise.all([
      prisma.devis.findMany({
        where, skip, take: limit,
        orderBy: { date: 'desc' },
        include: { client: { select: { id: true, nom: true } } },
      }),
      prisma.devis.count({ where }),
    ]);
    return { data, total, page, pages: Math.ceil(total / limit) };
  },

  async findOne(id) {
    const d = await prisma.devis.findUnique({
      where: { id },
      include: {
        client: true,
        lignes: { orderBy: { ordre: 'asc' } },
        commandes: { select: { id: true, numero: true, statut: true } },
      },
    });
    if (!d) throw Object.assign(new Error('Devis introuvable'), { status: 404 });
    return d;
  },

  async create({ lignes = [], ...data }) {
    return prisma.$transaction(async (tx) => {
      const { lignesCalc, sousTotal, montantTva, total } = calcTotaux(lignes);
      const parseDate   = (d) => d ? new Date(d.length === 10 ? `${d}T00:00:00.000Z` : d) : undefined;
      const numero      = data.numero   || await nextNumeroTx(tx);
      const dateVal     = parseDate(data.date);
      const validiteVal = parseDate(data.validite);
      return tx.devis.create({
        data: {
          ...data,
          numero,
          date:     dateVal,
          validite: validiteVal,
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
    // Vérifier que le devis existe
    const existing = await prisma.devis.findUnique({ where: { id }, select: { id: true } });
    if (!existing) throw Object.assign(new Error('Devis introuvable'), { status: 404 });

    // Convertir dates string → Date (UTC minuit)
    const parseDate = (d) => d ? new Date(d.length === 10 ? `${d}T00:00:00.000Z` : d) : undefined;
    if (data.date)     data.date     = parseDate(data.date);
    if (data.validite) data.validite = parseDate(data.validite);

    if (lignes) {
      return prisma.$transaction(async (tx) => {
        await tx.ligneDevis.deleteMany({ where: { devisId: id } });
        const { lignesCalc, sousTotal, montantTva, total } = calcTotaux(lignes);
        return tx.devis.update({
          where: { id },
          data: { ...data, sousTotal, montantTva, total, lignes: { create: lignesCalc } },
          include: { lignes: true, client: { select: { id: true, nom: true } } },
        });
      });
    }
    return prisma.devis.update({ where: { id }, data });
  },

  async remove(id) {
    const d = await prisma.devis.findUnique({
      where: { id },
      select: { statut: true, commandes: { select: { id: true } } },
    });
    if (!d) throw Object.assign(new Error('Devis introuvable'), { status: 404 });
    if (d.commandes?.length > 0) {
      throw Object.assign(new Error('Impossible de supprimer un devis lié à une commande'), { status: 409 });
    }
    await prisma.devis.delete({ where: { id } });
  },

  /**
   * Convertit un devis en commande dans une transaction atomique.
   * Validations :
   *  - devis doit être au statut ACCEPTE
   *  - aucune commande déjà liée à ce devis
   */
  async convertToCommande(id) {
    return prisma.$transaction(async (tx) => {
      // 1. Récupérer le devis avec ses lignes
      const d = await tx.devis.findUnique({
        where: { id },
        include: { lignes: { orderBy: { ordre: 'asc' } } },
      });
      if (!d) throw Object.assign(new Error('Devis introuvable'), { status: 404 });

      // 2. Validation statut : seul un devis ACCEPTE peut être converti
      if (d.statut !== 'ACCEPTE') {
        const msgs = {
          BROUILLON: 'Le devis doit être accepté avant d\'être converti en commande',
          ENVOYE:    'Le devis doit être accepté avant d\'être converti en commande',
          REFUSE:    'Un devis refusé ne peut pas être converti en commande',
          EXPIRE:    'Un devis expiré ne peut pas être converti en commande',
        };
        throw Object.assign(
          new Error(msgs[d.statut] ?? 'Seul un devis accepté peut être converti en commande'),
          { status: 422 }
        );
      }

      // 3. Vérifier que le devis a au moins une ligne
      if (!d.lignes || d.lignes.length === 0) {
        throw Object.assign(new Error('Impossible de convertir un devis sans lignes'), { status: 422 });
      }

      // 4. Vérifier double conversion (devisId est @unique dans Commande)
      const doublon = await tx.commande.findFirst({ where: { devisId: id }, select: { numero: true } });
      if (doublon) {
        throw Object.assign(
          new Error(`Ce devis a déjà été converti en commande (${doublon.numero})`),
          { status: 409 }
        );
      }

      // 5. Créer la commande
      const numero = await nextNumeroCommandeTx(tx);
      const commande = await tx.commande.create({
        data: {
          numero,
          clientId:   d.clientId,
          devisId:    d.id,
          objet:      d.objet,
          sousTotal:  d.sousTotal,
          montantTva: d.montantTva,
          total:      d.total,
          lignes: {
            create: d.lignes.map((l, i) => ({
              ordre:        i,
              designation:  l.designation,
              description:  l.description,
              quantite:     l.quantite,
              unite:        l.unite,
              prixUnitaire: l.prixUnitaire,
              remise:       l.remise,
              tva:          l.tva,
              total:        l.total,
              produitId:    l.produitId ?? null,
            })),
          },
        },
        include: { lignes: true, client: { select: { id: true, nom: true } } },
      });

      // 6. Marquer le devis ACCEPTE
      await tx.devis.update({ where: { id }, data: { statut: 'ACCEPTE' } });

      return commande;
    });
  },
};
