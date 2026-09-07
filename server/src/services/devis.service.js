import { prisma } from '../db.js';
import { calcTotauxDoc } from '../utils/totaux.js';
import { nextNumero } from '../utils/reference.js';

// ─── Service ──────────────────────────────────────────────────────────────────

export const devisService = {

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
    // Valider le client hors transaction → 404 déterministe (pas de 500 sur FK
    // sous charge concurrente).
    if (data.clientId) {
      const c = await prisma.client.findUnique({ where: { id: data.clientId }, select: { id: true } });
      if (!c) throw Object.assign(new Error('Client introuvable. Sélectionnez un client valide.'), { status: 404 });
    }
    return prisma.$transaction(async (tx) => {
      const remiseGlobal = Number(data.remiseGlobal) || 0;

      // M5 — conversion des prix saisis vers la devise de base.
      const taux = Number(data.tauxChange) || 1;
      data.devise     = (data.devise || 'MAD').toUpperCase();
      data.tauxChange = taux;
      const lignesConv = taux === 1
        ? lignes
        : lignes.map((l) => ({ ...l, prixUnitaire: Number(l.prixUnitaire) * taux }));

      const { lignesCalc, sousTotal, montantTva, total } =
        calcTotauxDoc(lignesConv, { remiseGlobalPct: remiseGlobal });
      const parseDate   = (d) => d ? new Date(d.length === 10 ? `${d}T00:00:00.000Z` : d) : undefined;
      const numero      = data.numero   || await nextNumero(tx, 'DEVIS');
      const dateVal     = parseDate(data.date);
      const validiteVal = parseDate(data.validite);
      return tx.devis.create({
        data: {
          ...data,
          remiseGlobal,
          acompte:  data.acompte != null ? Number(data.acompte) * taux : undefined,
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
    const existing = await prisma.devis.findUnique({
      where:  { id },
      select: { id: true, remiseGlobal: true, commandes: { select: { id: true, numero: true } } },
    });
    if (!existing) throw Object.assign(new Error('Devis introuvable'), { status: 404 });

    // LOG-5 — un devis converti en commande n'est plus modifiable, sauf ses
    // notes et l'affichage des modalités de paiement (simple bascule visuelle).
    if (existing.commandes.length > 0) {
      const touche = ['lignes', 'clientId', 'objet', 'date', 'validite', 'remiseGlobal', 'acompte', 'conditions']
        .some((k) => (k === 'lignes' ? lignes !== undefined : data[k] !== undefined));
      if (touche) {
        throw Object.assign(
          new Error(`Ce devis a été converti en commande (${existing.commandes[0].numero}) — ` +
            `seules les notes restent modifiables. Modifiez la commande à la place.`),
          { status: 409 },
        );
      }
      return prisma.devis.update({
        where: { id },
        data: {
          ...(data.notes !== undefined ? { notes: data.notes } : {}),
          ...(data.conditionsVisibles !== undefined ? { conditionsVisibles: data.conditionsVisibles } : {}),
        },
        include: { lignes: true },
      });
    }

    const parseDate = (d) => d ? new Date(d.length === 10 ? `${d}T00:00:00.000Z` : d) : undefined;
    if (data.date)     data.date     = parseDate(data.date);
    if (data.validite) data.validite = parseDate(data.validite);

    if (lignes) {
      return prisma.$transaction(async (tx) => {
        await tx.ligneDevis.deleteMany({ where: { devisId: id } });
        const remiseGlobal = data.remiseGlobal !== undefined
          ? Number(data.remiseGlobal) || 0
          : Number(existing.remiseGlobal) || 0;
        const { lignesCalc, sousTotal, montantTva, total } =
          calcTotauxDoc(lignes, { remiseGlobalPct: remiseGlobal });
        return tx.devis.update({
          where: { id },
          data: { ...data, remiseGlobal, sousTotal, montantTva, total, lignes: { create: lignesCalc } },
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

      // 5. Créer la commande.
      // La commande n'a pas de champ `remiseGlobal` : on replie la remise
      // globale du devis dans la remise de chaque ligne (remises combinées),
      // puis on recalcule les totaux → commande auto-cohérente, total identique.
      const g = Number(d.remiseGlobal) || 0;
      const lignesRepli = d.lignes.map((l) => {
        const rLigne = Number(l.remise) || 0;
        const remiseCombinee = g > 0
          ? +(100 * (1 - (1 - rLigne / 100) * (1 - g / 100))).toFixed(2)
          : rLigne;
        return {
          designation:  l.designation,
          description:  l.description,
          quantite:     l.quantite,
          unite:        l.unite,
          prixUnitaire: l.prixUnitaire,
          remise:       remiseCombinee,
          tva:          l.tva,
          produitId:    l.produitId ?? null,
        };
      });
      const { lignesCalc, sousTotal, montantTva, total } = calcTotauxDoc(lignesRepli);

      const numero = await nextNumero(tx, 'COMMANDE');
      const commande = await tx.commande.create({
        data: {
          numero,
          clientId:   d.clientId,
          devisId:    d.id,
          objet:      d.objet,
          devise:     d.devise,       // M5 — lignes déjà en devise de base
          tauxChange: d.tauxChange,
          sousTotal,
          montantTva,
          total,
          lignes: { create: lignesCalc },
        },
        include: { lignes: true, client: { select: { id: true, nom: true } } },
      });

      // 6. Marquer le devis ACCEPTE
      await tx.devis.update({ where: { id }, data: { statut: 'ACCEPTE' } });

      return commande;
    });
  },
};
