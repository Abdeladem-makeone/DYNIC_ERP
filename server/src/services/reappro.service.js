/**
 * Service réapprovisionnement automatique
 * Règle absolue : aucune commande n'est envoyée sans validation humaine.
 * Le moteur génère des BROUILLONS — l'utilisateur valide.
 */
import { prisma } from '../db.js';

// ─── Helpers date ──────────────────────────────────────────────────────────────

function subDays(date, days) {
  const d = new Date(date);
  d.setDate(d.getDate() - days);
  return d;
}

function addDays(date, days) {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

// ─── Numérotation commandes reappro ───────────────────────────────────────────

async function genererNumeroCommande() {
  const annee = new Date().getFullYear();
  const count = await prisma.commandeReappro.count({
    where: { createdAt: { gte: new Date(`${annee}-01-01`) } },
  });
  return `CF-${annee}-${String(count + 1).padStart(4, '0')}`;
}

// ═════════════════════════════════════════════════════════════════════════════
// SECTION 4 : DÉTECTION
// ═════════════════════════════════════════════════════════════════════════════

/**
 * Retourne les matières premières dont le stock total est ≤ seuil minimum
 * ET qui n'ont pas de commande reappro en cours (BROUILLON/CONFIRMEE/PARTIELLEMENT_RECUE).
 */
export async function getMatieresSousSeuilOuRupture() {
  // Récupérer toutes les matières actives avec seuil configuré
  const matieres = await prisma.matierePremiere.findMany({
    where: {
      actif: true,
      stockMinAlerte: { not: null },
      fournisseurPrincipalId: { not: null }, // ignorer si pas de fournisseur configuré
    },
    include: {
      fournisseurPrincipal: { select: { id: true, nom: true, code: true, email: true, delaiLivraison: true } },
      stockMatiere: true,
      stocksEnAttente: {
        where: {
          commande: {
            statut: { in: ['BROUILLON', 'CONFIRMEE', 'PARTIELLEMENT_RECUE'] },
          },
        },
      },
    },
  });

  // Filtrer : stock total ≤ seuil ET pas de commande en cours
  return matieres.filter((m) => {
    const stockTotal = m.stockMatiere.reduce((s, st) => s + Number(st.quantite), 0);
    const aCommandeEnCours = m.stocksEnAttente.length > 0;
    const seuilMin = Number(m.stockMinAlerte ?? 0);

    // Enrichir l'objet avec le stock calculé
    m._stockTotal = stockTotal;

    return stockTotal <= seuilMin && !aCommandeEnCours;
  });
}

// ═════════════════════════════════════════════════════════════════════════════
// SECTION 5 : CALCUL
// ═════════════════════════════════════════════════════════════════════════════

/**
 * Consommation mensuelle moyenne sur les 90 derniers jours
 * Basée sur les mouvements SORTIE des stocks matière
 */
async function getConsoMensuelle(matiereId) {
  // Trouver les stockMatiere associés à cette matière
  const stocks = await prisma.stockMatiere.findMany({
    where: { matiereId },
    select: { id: true },
  });
  const stockIds = stocks.map((s) => s.id);

  if (stockIds.length === 0) return 0;

  const sorties = await prisma.mouvementMatiere.aggregate({
    where: {
      stockId: { in: stockIds },
      type: 'SORTIE',
      date: { gte: subDays(new Date(), 90) },
    },
    _sum: { quantite: true },
  });

  const totalSorties = Number(sorties._sum.quantite ?? 0);
  return totalSorties / 3; // Moyenne sur 3 mois
}

/**
 * Nombre de jours de stock restants
 */
export function calcJoursRestants(stockActuel, consoMensuelle) {
  if (consoMensuelle <= 0) return 999;
  const consoJournaliere = consoMensuelle / 30;
  return Math.floor(stockActuel / consoJournaliere);
}

/**
 * Niveau d'urgence
 */
export function getUrgence(stockActuel, stockMin, joursRestants, delaiLivraison) {
  if (stockActuel <= 0) return 'RUPTURE';
  if (joursRestants <= (delaiLivraison ?? 7) + 2) return 'CRITIQUE'; // 2j de marge
  return 'BAS';
}

/**
 * Quantité suggérée : couvrir 2 mois de conso, arrondie au multiple de QMC
 */
export async function calcQteSuggeree(matiere) {
  const stockActuel = matiere._stockTotal ?? 0;
  const consoMensuelle = await getConsoMensuelle(matiere.id);

  // Objectif : couvrir 2 mois de conso, déduire le stock actuel
  const qteBrute = Math.max(0, (consoMensuelle * 2) - stockActuel);

  // Respecter la quantité minimum de commande (QMC)
  const qmc = Number(matiere.qteMinCommande ?? 1);
  const qteMin = Math.max(qteBrute, qmc);

  // Arrondir au multiple supérieur de la QMC
  return Math.ceil(qteMin / qmc) * qmc;
}

// ═════════════════════════════════════════════════════════════════════════════
// GÉNÉRATION DES BROUILLONS
// ═════════════════════════════════════════════════════════════════════════════

export async function genererBrouillonsCommandes(matieres) {
  // Grouper par fournisseur principal (1 commande par fournisseur)
  const parFournisseur = new Map();

  for (const matiere of matieres) {
    const fournId = matiere.fournisseurPrincipalId;
    if (!fournId) continue; // ignoré si pas de fournisseur

    if (!parFournisseur.has(fournId)) {
      parFournisseur.set(fournId, []);
    }
    parFournisseur.get(fournId).push(matiere);
  }

  const brouillons = [];

  for (const [fournId, lignesMatieres] of parFournisseur.entries()) {
    // Calculer les quantités pour chaque matière
    const lignes = await Promise.all(
      lignesMatieres.map(async (m) => {
        const qteSuggere = await calcQteSuggeree(m);
        const prixU = Number(m.prixAchat ?? 0);
        return {
          matiereId: m.id,
          quantiteSuggere: qteSuggere,
          quantite: qteSuggere,
          unite: m.unite,
          prixUnitaire: prixU,
          total: qteSuggere * prixU,
          exclue: false,
        };
      })
    );

    const numero = await genererNumeroCommande();

    const commande = await prisma.commandeReappro.create({
      data: {
        numero,
        fournisseurId: fournId,
        statut: 'BROUILLON',
        source: 'AUTO',
        lignes: { create: lignes },
      },
      include: {
        lignes: { include: { matiere: { select: { id: true, reference: true, designation: true, unite: true, stockMinAlerte: true, stockMatiere: true } } } },
        fournisseur: { select: { id: true, nom: true, code: true, email: true, delaiLivraison: true } },
      },
    });

    brouillons.push(commande);
  }

  return brouillons;
}

// ─── Création alertes ─────────────────────────────────────────────────────────

async function creerAlertes(matieres) {
  for (const m of matieres) {
    const stockActuel = m._stockTotal ?? 0;
    const type = stockActuel <= 0 ? 'RUPTURE' : 'STOCK_BAS';

    const consoMensuelle = await getConsoMensuelle(m.id);
    const joursRestants = calcJoursRestants(stockActuel, consoMensuelle);

    // Éviter les doublons : ne pas créer si une alerte non traitée existe déjà
    const existante = await prisma.alerteReappro.findFirst({
      where: { matiereId: m.id, traitee: false },
    });

    if (!existante) {
      await prisma.alerteReappro.create({
        data: {
          matiereId: m.id,
          type,
          joursRestants: joursRestants < 999 ? joursRestants : null,
        },
      });
    }
  }
}

// ═════════════════════════════════════════════════════════════════════════════
// POINT D'ENTRÉE CRON / MANUEL
// ═════════════════════════════════════════════════════════════════════════════

export async function lancerScanReappro() {
  const matieres = await getMatieresSousSeuilOuRupture();
  if (matieres.length === 0) return { matieresTrouvees: 0, brouillonsCreees: 0 };

  const [brouillons] = await Promise.all([
    genererBrouillonsCommandes(matieres),
    creerAlertes(matieres),
  ]);

  return {
    matieresTrouvees: matieres.length,
    brouillonsCreees: brouillons.length,
  };
}

// ═════════════════════════════════════════════════════════════════════════════
// VALIDATION COMMANDE (action humaine obligatoire)
// ═════════════════════════════════════════════════════════════════════════════

export async function validerCommande(commandeId) {
  const commande = await prisma.commandeReappro.findUnique({
    where: { id: commandeId },
    include: {
      lignes: { where: { exclue: false } },
      fournisseur: { select: { id: true, delaiLivraison: true } },
    },
  });

  if (!commande || commande.statut !== 'BROUILLON') {
    throw new Error('Commande introuvable ou déjà traitée');
  }

  const now = new Date();
  const delai = commande.fournisseur.delaiLivraison ?? 7;

  await prisma.$transaction(async (tx) => {
    // 1. Confirmer la commande
    await tx.commandeReappro.update({
      where: { id: commandeId },
      data: {
        statut: 'CONFIRMEE',
        dateConfirmation: now,
        dateReceptionPrev: addDays(now, delai),
      },
    });

    // 2. Créer le stock en attente pour chaque ligne active
    for (const ligne of commande.lignes) {
      await tx.stockEnAttente.create({
        data: {
          matiereId: ligne.matiereId,
          quantite: ligne.quantite,
          commandeId,
        },
      });
    }

    // 3. Marquer les alertes associées comme traitées
    await tx.alerteReappro.updateMany({
      where: {
        matiereId: { in: commande.lignes.map((l) => l.matiereId) },
        traitee: false,
      },
      data: { traitee: true, commandeId },
    });
  });

  return { success: true, commandeId };
}
