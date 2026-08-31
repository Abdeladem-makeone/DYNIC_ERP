import { prisma } from '../db.js';

// ═════════════════════════════════════════════════════════════════════════════
// HELPERS INTERNES
// ═════════════════════════════════════════════════════════════════════════════

/**
 * Détermine le sens du mouvement depuis son type.
 * @param {string} type — TypeMouvement enum value
 * @returns {'ENTREE' | 'SORTIE' | 'NEUTRE'}
 */
export function getSens(type) {
  const entrees = ['ENTREE_RECEPTION', 'ENTREE_MANUELLE', 'ENTREE_INITIALE', 'RETOUR_CLIENT'];
  const sorties = ['SORTIE_OF', 'SORTIE_MANUELLE', 'RETOUR_FOURNISSEUR'];
  if (entrees.includes(type)) return 'ENTREE';
  if (sorties.includes(type)) return 'SORTIE';
  return 'NEUTRE'; // TRANSFERT, AJUSTEMENT, INVENTAIRE
}

/**
 * Génère le prochain numéro MVT-YYYY-NNNNN (séquentiel par année).
 * À appeler DANS une transaction pour éviter les doublons.
 * @param {import('@prisma/client').Prisma.TransactionClient} tx
 */
async function genererNumeroMouvement(tx) {
  const annee = new Date().getFullYear();
  const count = await tx.mouvementStock.count({
    where: {
      numero: { not: null },
      createdAt: { gte: new Date(`${annee}-01-01`) },
    },
  });
  return `MVT-${annee}-${String(count + 1).padStart(5, '0')}`;
}

/**
 * Génère le prochain numéro INV-YYYY-NNN.
 */
async function genererNumeroInventaire() {
  const annee = new Date().getFullYear();
  const count = await prisma.inventaire.count({
    where: { createdAt: { gte: new Date(`${annee}-01-01`) } },
  });
  return `INV-${annee}-${String(count + 1).padStart(3, '0')}`;
}

/**
 * Recalcule le Coût Moyen Unitaire Pondéré (CMUP) après une entrée.
 * @param {import('@prisma/client').Prisma.TransactionClient} tx
 */
async function recalcCMUP(tx, produitId, qteEntree, prixEntree, stockAvant) {
  const produit = await tx.produit.findUniqueOrThrow({ where: { id: produitId } });
  const ancienCout = Number(produit.cout);
  const nouveauCmup = stockAvant > 0
    ? ((stockAvant * ancienCout) + (qteEntree * prixEntree)) / (stockAvant + qteEntree)
    : prixEntree;
  await tx.produit.update({
    where: { id: produitId },
    data: { cout: +nouveauCmup.toFixed(4) },
  });
}

// ═════════════════════════════════════════════════════════════════════════════
// FONCTION CŒUR — SEULE AUTORISATION DE MODIFIER stockActuel
// ═════════════════════════════════════════════════════════════════════════════

/**
 * Crée un mouvement et met à jour stockActuel dans une transaction atomique.
 * C'est la SEULE fonction autorisée à modifier Produit.stockActuel.
 *
 * @param {import('@prisma/client').Prisma.TransactionClient} tx
 * @param {{
 *   type: string,
 *   produitId: string,
 *   quantite: number,
 *   prixUnitaire?: number,
 *   raison?: string,
 *   notes?: string,
 *   emplacementSource?: string,
 *   emplacementDest?: string,
 *   bonReceptionId?: string,
 *   ordreFabricationId?: string,
 *   inventaireId?: string,
 *   createdById?: string,
 * }} data
 */
export async function creerMouvement(tx, data) {
  const produit = await tx.produit.findUniqueOrThrow({
    where: { id: data.produitId },
    select: { stockActuel: true, unite: true, methodeValorisation: true, nom: true },
  });

  const stockAvant = Number(produit.stockActuel);
  const sens = getSens(data.type);
  const delta = sens === 'ENTREE' ? Number(data.quantite) : sens === 'SORTIE' ? -Number(data.quantite) : 0;
  const stockApres = stockAvant + delta;

  // Vérifier que le stock ne passe pas négatif pour les sorties
  if (sens === 'SORTIE' && stockApres < 0) {
    const err = new Error(
      `Stock insuffisant pour "${produit.nom}" : disponible ${stockAvant}, demandé ${data.quantite}`
    );
    err.status = 422;
    throw err;
  }

  const numero = await genererNumeroMouvement(tx);

  const mouvement = await tx.mouvementStock.create({
    data: {
      numero,
      typeMvt:           data.type,
      type:              'ENTREE',   // Champ legacy requis (non-nullable)
      produitId:         data.produitId,
      quantite:          data.quantite,
      sens,
      stockAvant,
      stockApres,
      prixUnitaire:      data.prixUnitaire ?? null,
      valeurTotal:       data.prixUnitaire ? data.quantite * data.prixUnitaire : null,
      emplacementSource: data.emplacementSource ?? null,
      emplacementDest:   data.emplacementDest ?? null,
      raison:            data.raison ?? null,
      notes:             data.notes ?? null,
      bonReceptionId:    data.bonReceptionId ?? null,
      ordreFabricationId: data.ordreFabricationId ?? null,
      inventaireId:      data.inventaireId ?? null,
      createdById:       data.createdById ?? null,
    },
  });

  // Mettre à jour stockActuel (seul endroit autorisé)
  if (delta !== 0) {
    await tx.produit.update({
      where: { id: data.produitId },
      data: { stockActuel: stockApres },
    });
  }

  // Recalcul CMUP si entrée valorisée
  if (sens === 'ENTREE' && data.prixUnitaire && produit.methodeValorisation === 'CMUP') {
    await recalcCMUP(tx, data.produitId, Number(data.quantite), Number(data.prixUnitaire), stockAvant);
  }

  return mouvement;
}

// ═════════════════════════════════════════════════════════════════════════════
// STOCK ⇄ FACTURATION (Phase 4 — LOG-2/3/4)
// ═════════════════════════════════════════════════════════════════════════════
// Décrément / restitution du stock (modèle `Stock` par emplacement, celui que
// lit la page Catalogue) lié au cycle de vie d'une facture. Idempotent via
// `Facture.stockEngage`. À appeler DANS la transaction du service factures.

/** Une ligne de facture concerne-t-elle un article suivi en stock ? */
async function ligneStockable(tx, produitId) {
  if (!produitId) return null;
  const prod = await tx.produit.findUnique({
    where:  { id: produitId },
    select: { nom: true, type: true, vendable: true, gererStock: true },
  });
  if (!prod) return null;
  const suivi = prod.gererStock !== false && prod.type !== 'SERVICE' && prod.type !== 'MATIERE_PREMIERE';
  return { ...prod, suivi };
}

async function stockPrincipal(tx, produitId) {
  let s = await tx.stock.findFirst({ where: { produitId, emplacement: 'Principal' } });
  if (!s) s = await tx.stock.create({ data: { produitId, quantite: 0, emplacement: 'Principal' } });
  return s;
}

/**
 * Décrémente le stock pour les lignes stockables d'une facture confirmée.
 * Lève 422 si un produit est non vendable ou si le stock est insuffisant.
 * @param {import('@prisma/client').Prisma.TransactionClient} tx
 * @param {{ id, numero, stockEngage, lignes: {produitId, quantite}[] }} facture
 */
export async function engagerVenteFacture(tx, facture) {
  if (facture.stockEngage) return { engage: false, raison: 'déjà engagé' };

  // 1. Validation préalable (tout ou rien).
  for (const l of facture.lignes) {
    const prod = await ligneStockable(tx, l.produitId);
    if (!prod) continue;
    if (prod.vendable === false) {
      throw Object.assign(new Error(`Le produit "${prod.nom}" ne peut pas être vendu.`), { status: 422 });
    }
    if (!prod.suivi) continue;
    const stocks = await tx.stock.findMany({ where: { produitId: l.produitId }, select: { quantite: true } });
    const dispo  = stocks.reduce((s, x) => s + Number(x.quantite), 0);
    if (dispo < Number(l.quantite)) {
      throw Object.assign(
        new Error(`Stock insuffisant pour "${prod.nom}" : disponible ${dispo}, demandé ${l.quantite}. ` +
          `Réapprovisionnez ou laissez la facture en brouillon.`),
        { status: 422 },
      );
    }
  }

  // 2. Décrément + mouvements.
  for (const l of facture.lignes) {
    const prod = await ligneStockable(tx, l.produitId);
    if (!prod?.suivi) continue;
    const stock = await stockPrincipal(tx, l.produitId);
    await tx.stock.update({ where: { id: stock.id }, data: { quantite: { decrement: Number(l.quantite) } } });
    await tx.mouvementStock.create({
      data: {
        stockId:   stock.id,
        produitId: l.produitId,
        type:      'SORTIE',
        quantite:  Number(l.quantite),
        motif:     `Vente — ${facture.numero}`,
        reference: facture.numero,
      },
    });
  }

  await tx.facture.update({ where: { id: facture.id }, data: { stockEngage: true } });
  return { engage: true };
}

/**
 * Restitue le stock d'une facture précédemment engagée (annulation / suppression).
 * @param {import('@prisma/client').Prisma.TransactionClient} tx
 * @param {{ id, numero, stockEngage, lignes: {produitId, quantite}[] }} facture
 */
export async function annulerVenteFacture(tx, facture) {
  if (!facture.stockEngage) return { restitue: false };

  for (const l of facture.lignes) {
    const prod = await ligneStockable(tx, l.produitId);
    if (!prod?.suivi) continue;
    const stock = await stockPrincipal(tx, l.produitId);
    await tx.stock.update({ where: { id: stock.id }, data: { quantite: { increment: Number(l.quantite) } } });
    await tx.mouvementStock.create({
      data: {
        stockId:   stock.id,
        produitId: l.produitId,
        type:      'ENTREE',
        quantite:  Number(l.quantite),
        motif:     `Annulation vente — ${facture.numero}`,
        reference: facture.numero,
      },
    });
  }

  await tx.facture.update({ where: { id: facture.id }, data: { stockEngage: false } });
  return { restitue: true };
}

// ═════════════════════════════════════════════════════════════════════════════
// STOCK ⇄ AVOIRS (Phase 5 — M2, LOG-4)
// ═════════════════════════════════════════════════════════════════════════════
// Un avoir émis remet en stock les quantités reprises au client (ENTREE de
// compensation). Idempotent via `Avoir.stockRestitue`.

/**
 * Réintègre en stock les lignes suivies d'un avoir (émission de l'avoir).
 * @param {import('@prisma/client').Prisma.TransactionClient} tx
 * @param {{ id, numero, stockRestitue, lignes: {produitId, quantite}[] }} avoir
 */
export async function restituerStockAvoir(tx, avoir) {
  if (avoir.stockRestitue) return { restitue: false, raison: 'déjà restitué' };

  for (const l of avoir.lignes) {
    const prod = await ligneStockable(tx, l.produitId);
    if (!prod?.suivi) continue;
    const stock = await stockPrincipal(tx, l.produitId);
    await tx.stock.update({ where: { id: stock.id }, data: { quantite: { increment: Number(l.quantite) } } });
    await tx.mouvementStock.create({
      data: {
        stockId:   stock.id,
        produitId: l.produitId,
        type:      'ENTREE',
        quantite:  Number(l.quantite),
        motif:     `Avoir — ${avoir.numero}`,
        reference: avoir.numero,
      },
    });
  }

  await tx.avoir.update({ where: { id: avoir.id }, data: { stockRestitue: true } });
  return { restitue: true };
}

/**
 * Reprend le stock réintégré par un avoir (annulation de l'avoir).
 * @param {import('@prisma/client').Prisma.TransactionClient} tx
 * @param {{ id, numero, stockRestitue, lignes: {produitId, quantite}[] }} avoir
 */
export async function reprendreStockAvoir(tx, avoir) {
  if (!avoir.stockRestitue) return { repris: false };

  for (const l of avoir.lignes) {
    const prod = await ligneStockable(tx, l.produitId);
    if (!prod?.suivi) continue;
    const stock = await stockPrincipal(tx, l.produitId);
    await tx.stock.update({ where: { id: stock.id }, data: { quantite: { decrement: Number(l.quantite) } } });
    await tx.mouvementStock.create({
      data: {
        stockId:   stock.id,
        produitId: l.produitId,
        type:      'SORTIE',
        quantite:  Number(l.quantite),
        motif:     `Annulation avoir — ${avoir.numero}`,
        reference: avoir.numero,
      },
    });
  }

  await tx.avoir.update({ where: { id: avoir.id }, data: { stockRestitue: false } });
  return { repris: true };
}

// ═════════════════════════════════════════════════════════════════════════════
// OPÉRATIONS PUBLIQUES
// ═════════════════════════════════════════════════════════════════════════════

export const stockMvtService = {
  // ── Journal ──────────────────────────────────────────────────────────────

  async getJournal({ page = 1, limit = 50, type, q, sens, produitId, dateDebut, dateFin } = {}) {
    const skip = (page - 1) * limit;

    const where = {
      numero: { not: null }, // Uniquement les mouvements enrichis
      ...(type      ? { typeMvt: type } : {}),
      ...(sens      ? { sens }           : {}),
      ...(produitId ? { produitId }      : {}),
      ...(dateDebut || dateFin ? {
        createdAt: {
          ...(dateDebut ? { gte: new Date(dateDebut) } : {}),
          ...(dateFin   ? { lte: new Date(dateFin) }   : {}),
        },
      } : {}),
      ...(q ? {
        OR: [
          { numero: { contains: q, mode: 'insensitive' } },
          { produit: { nom:       { contains: q, mode: 'insensitive' } } },
          { produit: { reference: { contains: q, mode: 'insensitive' } } },
          { raison:  { contains: q, mode: 'insensitive' } },
        ],
      } : {}),
    };

    const [total, items] = await Promise.all([
      prisma.mouvementStock.count({ where }),
      prisma.mouvementStock.findMany({
        where, skip, take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          produit:   { select: { id: true, nom: true, reference: true, categorie: true, unite: true } },
          createdBy: { select: { id: true, nom: true, prenom: true } },
          inventaire: { select: { id: true, numero: true } },
        },
      }),
    ]);

    return { items, total, page, limit, pages: Math.ceil(total / limit) };
  },

  // ── KPIs ─────────────────────────────────────────────────────────────────

  async getKpis(periodeJours = 30) {
    const depuis = new Date();
    depuis.setDate(depuis.getDate() - periodeJours);

    const [entrees, sorties, ajustements, inventaireEnCours, produitsEnAlerte] = await Promise.all([
      prisma.mouvementStock.aggregate({
        where: { sens: 'ENTREE', createdAt: { gte: depuis }, numero: { not: null } },
        _sum:  { quantite: true, valeurTotal: true },
        _count: true,
      }),
      prisma.mouvementStock.aggregate({
        where: { sens: 'SORTIE', createdAt: { gte: depuis }, numero: { not: null } },
        _sum:  { quantite: true },
        _count: true,
      }),
      prisma.mouvementStock.count({
        where: { typeMvt: { in: ['AJUSTEMENT', 'INVENTAIRE'] }, createdAt: { gte: depuis } },
      }),
      prisma.inventaire.findFirst({
        where:   { statut: 'EN_COURS' },
        orderBy: { createdAt: 'desc' },
        select:  { id: true, numero: true, dateDebut: true, _count: { select: { lignes: true } } },
      }),
      prisma.produit.count({
        where: {
          gererStock:  true,
          actif:       true,
          stockActuel: { lt: prisma.produit.fields.stockMin }, // Ne marche pas avec Prisma fields
        },
      }).catch(() => 0), // Fallback si la requête échoue
    ]);

    // Calcul produits en alerte via raw count
    const alertesRaw = await prisma.$queryRaw`
      SELECT COUNT(*)::int as count
      FROM produits
      WHERE actif = true
        AND "gererStock" = true
        AND "stockMin" > 0
        AND "stockActuel" < "stockMin"
    `;

    return {
      entrees: {
        count:   entrees._count,
        quantite: Number(entrees._sum.quantite ?? 0),
        valeur:   Number(entrees._sum.valeurTotal ?? 0),
      },
      sorties: {
        count:    sorties._count,
        quantite: Number(sorties._sum.quantite ?? 0),
      },
      ajustements,
      inventaireEnCours,
      produitsEnAlerte: Number(alertesRaw[0]?.count ?? 0),
    };
  },

  // ── Entrée manuelle ───────────────────────────────────────────────────────

  async creerEntree({ produitId, quantite, prixUnitaire, raison, notes, bonReceptionId, createdById }) {
    return prisma.$transaction(async tx =>
      creerMouvement(tx, {
        type: bonReceptionId ? 'ENTREE_RECEPTION' : 'ENTREE_MANUELLE',
        produitId,
        quantite: Number(quantite),
        prixUnitaire: prixUnitaire ? Number(prixUnitaire) : undefined,
        raison,
        notes,
        bonReceptionId,
        createdById,
      })
    );
  },

  // ── Sortie manuelle ───────────────────────────────────────────────────────

  async creerSortie({ produitId, quantite, raison, notes, ordreFabricationId, createdById }) {
    return prisma.$transaction(async tx =>
      creerMouvement(tx, {
        type: ordreFabricationId ? 'SORTIE_OF' : 'SORTIE_MANUELLE',
        produitId,
        quantite: Number(quantite),
        raison,
        notes,
        ordreFabricationId,
        createdById,
      })
    );
  },

  // ── Transfert entre emplacements ──────────────────────────────────────────

  async creerTransfert({ produitId, quantite, emplacementSource, emplacementDest, notes, createdById }) {
    return prisma.$transaction(async tx => {
      const produit = await tx.produit.findUniqueOrThrow({
        where:  { id: produitId },
        select: { stockActuel: true, unite: true, nom: true },
      });

      const stockActuel = Number(produit.stockActuel);
      const numero = await genererNumeroMouvement(tx);

      const mvt = await tx.mouvementStock.create({
        data: {
          numero,
          typeMvt:           'TRANSFERT',
          type:              'TRANSFERT',
          produitId,
          quantite:          Number(quantite),
          sens:              'NEUTRE',
          stockAvant:        stockActuel,
          stockApres:        stockActuel, // Stock global inchangé
          emplacementSource,
          emplacementDest,
          notes:             notes ?? null,
          createdById:       createdById ?? null,
        },
      });

      // Mettre à jour l'emplacement du produit (mono-entrepôt)
      await tx.produit.update({
        where: { id: produitId },
        data:  { emplacement: emplacementDest },
      });

      return mvt;
    });
  },

  // ── Ajustement de stock ───────────────────────────────────────────────────

  async creerAjustement({ produitId, stockReel, raison, notes, createdById }) {
    return prisma.$transaction(async tx => {
      const produit = await tx.produit.findUniqueOrThrow({
        where:  { id: produitId },
        select: { stockActuel: true, unite: true },
      });

      const stockAvant  = Number(produit.stockActuel);
      const stockApres  = Number(stockReel);
      const ecart       = stockApres - stockAvant;
      const quantiteAbs = Math.abs(ecart);
      const sens        = ecart >= 0 ? 'ENTREE' : 'SORTIE';

      const numero = await genererNumeroMouvement(tx);

      const mvt = await tx.mouvementStock.create({
        data: {
          numero,
          typeMvt:    'AJUSTEMENT',
          type:       'AJUSTEMENT',
          produitId,
          quantite:   quantiteAbs === 0 ? 0.001 : quantiteAbs, // Évite la contrainte Decimal 0
          sens,
          stockAvant,
          stockApres,
          raison:     raison ?? null,
          notes:      notes ?? null,
          createdById: createdById ?? null,
        },
      });

      if (ecart !== 0) {
        await tx.produit.update({
          where: { id: produitId },
          data:  { stockActuel: stockApres },
        });
      }

      return mvt;
    });
  },

  // ── Inventaire physique ───────────────────────────────────────────────────

  async creerInventaire({ perimetre = 'TOUT', categorieId, notes, createdById }) {
    // Récupérer les produits selon le périmètre
    const where = {
      actif:      true,
      gererStock: true,
      ...(perimetre === 'CATEGORIE' && categorieId
        ? { categorie: categorieId }
        : {}),
    };

    const produits = await prisma.produit.findMany({
      where,
      select: { id: true, stockActuel: true },
      orderBy: { nom: 'asc' },
    });

    const numero = await genererNumeroInventaire();

    return prisma.inventaire.create({
      data: {
        numero,
        statut:      'EN_COURS',
        perimetre,
        categorieId: categorieId ?? null,
        notes:       notes ?? null,
        createdById: createdById ?? null,
        lignes: {
          create: produits.map(p => ({
            produitId:      p.id,
            stockTheorique: Number(p.stockActuel),
          })),
        },
      },
      include: {
        lignes: {
          include: {
            produit: { select: { id: true, nom: true, reference: true, categorie: true, unite: true, stockMin: true } },
          },
          orderBy: { produit: { nom: 'asc' } },
        },
      },
    });
  },

  async getInventaires({ page = 1, limit = 20 } = {}) {
    const skip = (page - 1) * limit;
    const [total, items] = await Promise.all([
      prisma.inventaire.count(),
      prisma.inventaire.findMany({
        skip, take: limit,
        orderBy: { createdAt: 'desc' },
        include: { _count: { select: { lignes: true } } },
      }),
    ]);
    return { items, total, page, limit };
  },

  async getInventaire(id) {
    return prisma.inventaire.findUniqueOrThrow({
      where: { id },
      include: {
        lignes: {
          include: {
            produit: { select: { id: true, nom: true, reference: true, categorie: true, unite: true, stockMin: true } },
          },
          orderBy: { produit: { nom: 'asc' } },
        },
      },
    });
  },

  async saisirLigneInventaire(ligneId, stockReel) {
    const ligne = await prisma.ligneInventaire.findUniqueOrThrow({ where: { id: ligneId } });
    const ecart = Number(stockReel) - Number(ligne.stockTheorique);

    return prisma.ligneInventaire.update({
      where: { id: ligneId },
      data:  { stockReel: Number(stockReel), ecart },
    });
  },

  async validerLigneInventaire(ligneId, valide) {
    return prisma.ligneInventaire.update({
      where: { id: ligneId },
      data:  { valide },
    });
  },

  async validerInventaire(inventaireId, createdById) {
    const inventaire = await prisma.inventaire.findUniqueOrThrow({
      where: { id: inventaireId },
      include: {
        lignes: {
          include: { produit: { select: { unite: true, nom: true } } },
        },
      },
    });

    if (inventaire.statut !== 'EN_COURS') {
      const err = new Error(`Inventaire ${inventaire.numero} n'est pas en cours`);
      err.status = 422;
      throw err;
    }

    const lignesAvecEcart = inventaire.lignes.filter(
      l => l.stockReel !== null && l.ecart !== null && Number(l.ecart) !== 0
    );

    await prisma.$transaction(async tx => {
      for (const ligne of lignesAvecEcart) {
        const stockAvant = Number(ligne.stockTheorique);
        const stockApres = Number(ligne.stockReel);
        const ecart      = stockApres - stockAvant;
        const sens       = ecart >= 0 ? 'ENTREE' : 'SORTIE';
        const numero     = await genererNumeroMouvement(tx);

        await tx.mouvementStock.create({
          data: {
            numero,
            typeMvt:     'INVENTAIRE',
            type:        'AJUSTEMENT',
            produitId:   ligne.produitId,
            quantite:    Math.abs(ecart),
            sens,
            stockAvant,
            stockApres,
            raison:      `Inventaire physique ${inventaire.numero}`,
            inventaireId,
            createdById: createdById ?? null,
          },
        });

        await tx.produit.update({
          where: { id: ligne.produitId },
          data:  { stockActuel: stockApres },
        });
      }

      await tx.inventaire.update({
        where: { id: inventaireId },
        data:  { statut: 'VALIDE', dateFin: new Date() },
      });
    });

    return {
      success:             true,
      ajustementsCreees:   lignesAvecEcart.length,
      lignesNonRenseignees: inventaire.lignes.filter(l => l.stockReel === null).length,
    };
  },

  async annulerInventaire(inventaireId) {
    const inv = await prisma.inventaire.findUniqueOrThrow({ where: { id: inventaireId } });
    if (inv.statut !== 'EN_COURS') {
      const err = new Error('Seul un inventaire EN_COURS peut être annulé');
      err.status = 422;
      throw err;
    }
    return prisma.inventaire.update({
      where: { id: inventaireId },
      data:  { statut: 'ANNULE' },
    });
  },
};
