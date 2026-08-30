import { prisma } from '../db.js';

// ─── Include standard ──────────────────────────────────────────────────────────

const INCLUDE_FULL = {
  stocks: {
    include: {
      mouvements: { orderBy: { date: 'desc' }, take: 10 },
    },
  },
  compositions: {
    include: {
      matiere:  { select: { id: true, reference: true, designation: true, unite: true, prixAchat: true } },
      variante: { select: { id: true, reference: true, marque: true, prixAchat: true } },
    },
    orderBy: { ordre: 'asc' },
  },
  gamme: {
    orderBy: { ordre: 'asc' },
  },
  fournisseurPrincipal: {
    select: { id: true, nom: true, code: true },
  },
  fournisseursAlternatifs: {
    include: {
      fournisseur: { select: { id: true, nom: true, code: true } },
    },
  },
};

// ─── Taux de frais généraux par défaut ────────────────────────────────────────
const TAUX_FG_DEFAULT = 0.15;

// ─── Calcul coût de revient BOM + gamme ───────────────────────────────────────
function calcCoutRevient(compositions = [], gamme = [], soustraitance = 0, tauxFG = TAUX_FG_DEFAULT) {
  const coutMatieres = compositions.reduce((acc, c) => {
    const prix = Number(c.variante?.prixAchat ?? c.matiere?.prixAchat ?? 0);
    return acc + prix * Number(c.quantite);
  }, 0);

  const coutMO = gamme.reduce((acc, e) => {
    return acc + (Number(e.tempsMn) / 60) * Number(e.tauxHoraire);
  }, 0);

  const fg = (coutMatieres + coutMO + Number(soustraitance)) * tauxFG;
  const total = coutMatieres + coutMO + Number(soustraitance) + fg;

  return { coutMatieres, coutMO, fg, total };
}

export const produitsService = {
  async findAll({ page = 1, limit = 50, type, categorie, actif, search } = {}) {
    const skip  = (page - 1) * limit;
    const where = {
      ...(type      ? { type }      : {}),
      ...(categorie ? { categorie } : {}),
      ...(actif !== undefined ? { actif } : {}),
      ...(search ? {
        OR: [
          { nom:       { contains: search, mode: 'insensitive' } },
          { reference: { contains: search, mode: 'insensitive' } },
          { categorie: { contains: search, mode: 'insensitive' } },
        ],
      } : {}),
    };

    const [items, total] = await Promise.all([
      prisma.produit.findMany({
        where, skip, take: limit,
        orderBy: { nom: 'asc' },
        include: { stocks: { select: { quantite: true, emplacement: true } } },
      }),
      prisma.produit.count({ where }),
    ]);

    const enriched = items.map(p => {
      const stockTotal = p.stocks.reduce((s, st) => s + Number(st.quantite), 0);
      return { ...p, stockTotal, enAlerte: Number(p.stockMin) > 0 && stockTotal < Number(p.stockMin) };
    });

    return { items: enriched, total, page, limit, pages: Math.ceil(total / limit) };
  },

  async findOne(id) {
    const p = await prisma.produit.findUniqueOrThrow({
      where: { id },
      include: INCLUDE_FULL,
    });
    const stockTotal = p.stocks.reduce((s, st) => s + Number(st.quantite), 0);
    const enAlerte = Number(p.stockMin) > 0 && stockTotal < Number(p.stockMin);
    return { ...p, stockTotal, enAlerte };
  },

  async create(data) {
    const { compositions, gamme, fournisseursAlternatifs, stockInitial, ...rest } = data;

    // Calculer le coût de revient pour les produits COMPOSE
    if (rest.type === 'COMPOSE' && compositions?.length > 0) {
      const { total } = calcCoutRevient(compositions, gamme ?? []);
      rest.cout = +total.toFixed(2);
    }

    return prisma.$transaction(async (tx) => {
      const produit = await tx.produit.create({ data: rest });

      // BOM (compositions MatierePremiere)
      if (compositions?.length > 0) {
        await tx.produitComposition.createMany({
          data: compositions.map((c, i) => ({
            produitId:  produit.id,
            matiereId:  c.matiereId  ?? null,
            varianteId: c.varianteId ?? null,
            quantite:   Number(c.quantite),
            unite:      c.unite ?? 'pcs',
            notes:      c.notes ?? null,
            ordre:      c.ordre ?? i,
          })),
        });
      }

      // Gamme opératoire
      if (gamme?.length > 0) {
        await tx.gammeEtape.createMany({
          data: gamme.map((e, i) => ({
            produitId:   produit.id,
            ordre:       e.ordre ?? i,
            operation:   e.operation,
            poste:       e.poste,
            tempsMn:     Number(e.tempsMn),
            tauxHoraire: Number(e.tauxHoraire),
          })),
        });
      }

      // Fournisseurs alternatifs
      if (fournisseursAlternatifs?.length > 0) {
        await tx.fournisseurProduit.createMany({
          data: fournisseursAlternatifs.map(f => ({
            produitId:       produit.id,
            fournisseurId:   f.fournisseurId,
            refFournisseur:  f.refFournisseur ?? null,
            prixAchatHT:     f.prixAchatHT != null ? Number(f.prixAchatHT) : null,
            delaiLivraison:  f.delaiLivraison ?? null,
            qteMinCommande:  f.qteMinCommande != null ? Number(f.qteMinCommande) : null,
          })),
        });
      }

      // Stock initial → MouvementStock ENTREE_INITIALE
      if (stockInitial && Number(stockInitial) > 0) {
        // Créer ou trouver le stock principal
        const stock = await tx.stock.upsert({
          where: { produitId_emplacement: { produitId: produit.id, emplacement: 'Principal' } },
          create: { produitId: produit.id, quantite: Number(stockInitial), emplacement: 'Principal' },
          update: { quantite: { increment: Number(stockInitial) } },
        });

        await tx.mouvementStock.create({
          data: {
            stockId:  stock.id,
            type:     'ENTREE',
            quantite: Number(stockInitial),
            motif:    'Stock initial à la création',
            reference: produit.reference,
          },
        });
      }

      return produit;
    });
  },

  async update(id, data) {
    const { compositions, gamme, fournisseursAlternatifs, stockInitial, ...rest } = data;

    // Recalculer le coût si COMPOSE et BOM fourni
    if (rest.type === 'COMPOSE' && compositions !== undefined) {
      const comps = compositions.map(c => ({
        matiere:  { prixAchat: c.coutUnitaire ?? 0 },
        variante: null,
        quantite: c.quantite,
      }));
      const { total } = calcCoutRevient(comps, gamme ?? []);
      rest.cout = +total.toFixed(2);
    }

    return prisma.$transaction(async (tx) => {
      const produit = await tx.produit.update({ where: { id }, data: rest });

      // Remplacer les compositions si fournies
      if (compositions !== undefined) {
        await tx.produitComposition.deleteMany({ where: { produitId: id } });
        if (compositions.length > 0) {
          await tx.produitComposition.createMany({
            data: compositions.map((c, i) => ({
              produitId:  id,
              matiereId:  c.matiereId  ?? null,
              varianteId: c.varianteId ?? null,
              quantite:   Number(c.quantite),
              unite:      c.unite ?? 'pcs',
              notes:      c.notes ?? null,
              ordre:      c.ordre ?? i,
            })),
          });
        }
      }

      // Remplacer la gamme si fournie
      if (gamme !== undefined) {
        await tx.gammeEtape.deleteMany({ where: { produitId: id } });
        if (gamme.length > 0) {
          await tx.gammeEtape.createMany({
            data: gamme.map((e, i) => ({
              produitId:   id,
              ordre:       e.ordre ?? i,
              operation:   e.operation,
              poste:       e.poste,
              tempsMn:     Number(e.tempsMn),
              tauxHoraire: Number(e.tauxHoraire),
            })),
          });
        }
      }

      // Remplacer les fournisseurs alternatifs si fournis
      if (fournisseursAlternatifs !== undefined) {
        await tx.fournisseurProduit.deleteMany({ where: { produitId: id } });
        if (fournisseursAlternatifs.length > 0) {
          await tx.fournisseurProduit.createMany({
            data: fournisseursAlternatifs.map(f => ({
              produitId:       id,
              fournisseurId:   f.fournisseurId,
              refFournisseur:  f.refFournisseur ?? null,
              prixAchatHT:     f.prixAchatHT != null ? Number(f.prixAchatHT) : null,
              delaiLivraison:  f.delaiLivraison ?? null,
              qteMinCommande:  f.qteMinCommande != null ? Number(f.qteMinCommande) : null,
            })),
          });
        }
      }

      return produit;
    });
  },

  async remove(id) {
    return prisma.produit.delete({ where: { id } });
  },

  /**
   * Prix calculé pour un produit COMPOSE (BOM + gamme)
   */
  async prixCalcule(id) {
    const produit = await prisma.produit.findUniqueOrThrow({
      where: { id },
      include: {
        compositions: {
          include: {
            matiere:  { select: { prixAchat: true } },
            variante: { select: { prixAchat: true } },
          },
        },
        gamme: true,
      },
    });

    const { coutMatieres, coutMO, fg, total } = calcCoutRevient(
      produit.compositions,
      produit.gamme
    );

    const prixVente = Number(produit.prix);
    const marge = prixVente > 0
      ? Math.round(((prixVente - total) / prixVente) * 100 * 10) / 10
      : 0;

    return {
      id: produit.id,
      type: produit.type,
      nom: produit.nom,
      coutMatieres: +coutMatieres.toFixed(2),
      coutMO: +coutMO.toFixed(2),
      fg: +fg.toFixed(2),
      coutRevient: +total.toFixed(2),
      prixVente,
      marge,
      nbComposants: produit.compositions.length,
      nbEtapes: produit.gamme.length,
    };
  },

  // Catalogue léger (pour sélecteurs ligne devis/facture)
  async catalogue() {
    const items = await prisma.produit.findMany({
      where:   { actif: true },
      orderBy: { nom: 'asc' },
      select: {
        id: true, reference: true, nom: true, type: true,
        categorie: true, unite: true, prix: true, cout: true, tva: true,
        imageUrl: true, achatable: true, vendable: true,
        stocks: { select: { quantite: true } },
      },
    });
    return items.map(p => ({
      ...p,
      stockTotal: p.stocks.reduce((s, st) => s + Number(st.quantite), 0),
    }));
  },
};
