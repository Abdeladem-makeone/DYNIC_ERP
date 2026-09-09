import { Decimal } from '@prisma/client/runtime/library';
import { nextNumero } from '../utils/reference.js';

// ═════════════════════════════════════════════════════════════════════════════
// Comptabilité — écritures partie double générées depuis les opérations (M1)
// ═════════════════════════════════════════════════════════════════════════════
// Toutes les fonctions s'appellent DANS la transaction du service métier, avec
// le client `tx`. Idempotence garantie par (sourceType, sourceId) : rappeler
// une génération déjà faite ne crée rien.

/** Plan comptable CGNC (Maroc) — comptes par défaut. */
export const COMPTES = {
  CLIENTS:        '3421', // Clients et comptes rattachés
  VENTES:         '7111', // Ventes de marchandises
  RRR_ACCORDES:   '7119', // RRR accordés par l'entreprise
  TVA_COLLECTEE:  '4455', // État — TVA facturée
  TVA_DEDUCTIBLE: '4456', // État — TVA récupérable
  BANQUE:         '5141', // Banques
  CAISSE:         '5161', // Caisse
  FOURNISSEURS:   '4411', // Fournisseurs et comptes rattachés
  CHARGE_DEFAUT:  '6181', // Autres charges externes
};

/** Charge par catégorie de dépense. */
const CHARGE_PAR_CATEGORIE = {
  SALAIRE:       '6171', // Rémunérations du personnel
  LOYER:         '6131', // Locations et charges locatives
  MATERIEL:      '6122', // Achats de matières et fournitures consommables
  TRANSPORT:     '6142', // Transports
  REPAS:         '6143', // Déplacements, missions et réceptions
  HOTEL:         '6143',
  MARKETING:     '6144', // Publicité, publications et relations publiques
  SOUS_TRAITANCE:'6124', // Achats non stockés — sous-traitance
  IMPOTS:        '6167', // Impôts et taxes directs
  AUTRE:         '6181',
};

const d2 = (v) => new Decimal(v ?? 0);
const somme = (arr, k) => arr.reduce((s, x) => s.add(d2(x[k])), new Decimal(0));

/**
 * Enregistre une pièce comptable équilibrée (Σ débit = Σ crédit).
 * @param {import('@prisma/client').Prisma.TransactionClient} tx
 * @param {{ journal:string, date?:Date|string, sourceType:string, sourceId:string,
 *           libelle:string, lignes:{compte:string, debit?, credit?, libelle?, lettrage?}[] }} p
 */
export async function enregistrerPiece(tx, { journal, date, sourceType, sourceId, libelle, lignes }) {
  const exist = await tx.ecritureComptable.findFirst({
    where: { sourceType, sourceId }, select: { id: true },
  });
  if (exist) return { cree: false, raison: 'déjà comptabilisé' };

  const debit  = somme(lignes, 'debit');
  const credit = somme(lignes, 'credit');
  if (!debit.equals(credit)) {
    throw Object.assign(
      new Error(`Pièce comptable déséquilibrée (${sourceType} ${sourceId}) : débit ${debit} ≠ crédit ${credit}`),
      { status: 500 },
    );
  }

  const piece = await nextNumero(tx, `ECRITURE:${journal}`, journal);
  const dt = date ? new Date(date) : new Date();

  await tx.ecritureComptable.createMany({
    data: lignes.map((l, i) => ({
      date:       dt,
      journal,
      ref:        `${piece}/${i + 1}`,
      pieceRef:   piece,
      libelle:    l.libelle ?? libelle,
      compte:     l.compte,
      debit:      l.debit  ? d2(l.debit)  : null,
      credit:     l.credit ? d2(l.credit) : null,
      lettrage:   l.lettrage ?? null,
      sourceType,
      sourceId,
    })),
  });
  return { cree: true, piece };
}

/**
 * Contre-passe (extourne) la pièce d'une source annulée : mêmes comptes,
 * débit ↔ crédit inversés. Idempotent via `EXTOURNE:<type>`.
 */
export async function extourneSource(tx, sourceType, sourceId, { libelle } = {}) {
  const lignes = await tx.ecritureComptable.findMany({
    where: { sourceType, sourceId },
    orderBy: { ref: 'asc' },
  });
  if (!lignes.length) return { cree: false };

  const dejaFait = await tx.ecritureComptable.findFirst({
    where: { sourceType: `EXTOURNE:${sourceType}`, sourceId }, select: { id: true },
  });
  if (dejaFait) return { cree: false };

  const journal = lignes[0].journal;
  const piece   = await nextNumero(tx, `ECRITURE:${journal}`, journal);

  await tx.ecritureComptable.createMany({
    data: lignes.map((l, i) => ({
      date:       new Date(),
      journal,
      ref:        `${piece}/${i + 1}`,
      pieceRef:   piece,
      libelle:    libelle ?? `Extourne — ${l.libelle}`,
      compte:     l.compte,
      debit:      l.credit,
      credit:     l.debit,
      lettrage:   l.lettrage,
      sourceType: `EXTOURNE:${sourceType}`,
      sourceId,
    })),
  });
  return { cree: true, piece };
}

// ── Générateurs par opération ───────────────────────────────────────────────

/** Facture confirmée : 3421 (D) / 7111 (C) + 4455 (C). Journal VT. */
export async function comptabiliserFacture(tx, facture) {
  const total      = d2(facture.total);
  const sousTotal  = d2(facture.sousTotal);
  const montantTva = d2(facture.montantTva);
  if (total.lte(0)) return { cree: false };

  return enregistrerPiece(tx, {
    journal: 'VT',
    date: facture.date,
    sourceType: 'FACTURE',
    sourceId: facture.id,
    libelle: `Facture ${facture.numero}`,
    lignes: [
      { compte: COMPTES.CLIENTS, debit: total, lettrage: facture.numero },
      { compte: COMPTES.VENTES,  credit: sousTotal },
      ...(montantTva.gt(0) ? [{ compte: COMPTES.TVA_COLLECTEE, credit: montantTva }] : []),
    ],
  });
}

/** Règlement : 51xx (D) / 3421 (C) lettré sur la facture. Journal BQ ou CS. */
export async function comptabiliserPaiement(tx, { paiement, facture }) {
  const montant = d2(paiement.montant);
  if (montant.lte(0)) return { cree: false };

  const enCaisse = paiement.mode === 'CASH';
  return enregistrerPiece(tx, {
    journal: enCaisse ? 'CS' : 'BQ',
    date: paiement.date,
    sourceType: 'PAIEMENT',
    sourceId: paiement.id,
    libelle: `Règlement ${facture.numero}${paiement.reference ? ` — ${paiement.reference}` : ''}`,
    lignes: [
      { compte: enCaisse ? COMPTES.CAISSE : COMPTES.BANQUE, debit: montant },
      { compte: COMPTES.CLIENTS, credit: montant, lettrage: facture.numero },
    ],
  });
}

/** Avoir émis : 7119 (D) + 4455 (D) / 3421 (C). Journal VT. */
export async function comptabiliserAvoir(tx, avoir) {
  const total      = d2(avoir.total);
  const sousTotal  = d2(avoir.sousTotal);
  const montantTva = d2(avoir.montantTva);
  if (total.lte(0)) return { cree: false };

  return enregistrerPiece(tx, {
    journal: 'VT',
    date: avoir.date,
    sourceType: 'AVOIR',
    sourceId: avoir.id,
    libelle: `Avoir ${avoir.numero}`,
    lignes: [
      { compte: COMPTES.RRR_ACCORDES, debit: sousTotal },
      ...(montantTva.gt(0) ? [{ compte: COMPTES.TVA_COLLECTEE, debit: montantTva }] : []),
      { compte: COMPTES.CLIENTS, credit: total, lettrage: avoir.numero },
    ],
  });
}

/** Dépense approuvée : 6xxx (D) / 4411 (C). Journal AC. */
export async function comptabiliserDepense(tx, depense) {
  const montant = d2(depense.montant);
  if (montant.lte(0)) return { cree: false };

  const compteCharge = CHARGE_PAR_CATEGORIE[depense.categorie] ?? COMPTES.CHARGE_DEFAUT;
  return enregistrerPiece(tx, {
    journal: 'AC',
    date: depense.date,
    sourceType: 'DEPENSE',
    sourceId: depense.id,
    libelle: `Dépense ${depense.categorie}${depense.fournisseur ? ` — ${depense.fournisseur}` : ''}`,
    lignes: [
      { compte: compteCharge,         debit: montant },
      { compte: COMPTES.FOURNISSEURS, credit: montant },
    ],
  });
}

/** Facture fournisseur enregistrée : 6111 (D) + 4456 TVA récup. (D) / 4411 (C). Journal AC. */
export async function comptabiliserFactureFournisseur(tx, ff) {
  const total      = d2(ff.total);
  const sousTotal  = d2(ff.sousTotal);
  const montantTva = d2(ff.montantTva);
  if (total.lte(0)) return { cree: false };

  return enregistrerPiece(tx, {
    journal: 'AC',
    date: ff.date,
    sourceType: 'FACTURE_FRN',
    sourceId: ff.id,
    libelle: `Facture fournisseur ${ff.numero}${ff.refFournisseur ? ` (${ff.refFournisseur})` : ''} — ${ff.fournisseur}`,
    lignes: [
      { compte: '6111', debit: sousTotal, libelle: 'Achats de marchandises' },
      ...(montantTva.gt(0) ? [{ compte: COMPTES.TVA_DEDUCTIBLE, debit: montantTva }] : []),
      { compte: COMPTES.FOURNISSEURS, credit: total, lettrage: ff.numero },
    ],
  });
}

/** Règlement fournisseur : 4411 (D) / 51xx (C). Journal BQ ou CS. */
export async function comptabiliserPaiementFournisseur(tx, { paiement, facture }) {
  const montant = d2(paiement.montant);
  if (montant.lte(0)) return { cree: false };

  const enCaisse = paiement.mode === 'CASH';
  return enregistrerPiece(tx, {
    journal: enCaisse ? 'CS' : 'BQ',
    date: paiement.date,
    sourceType: 'PAIEMENT_FRN',
    sourceId: paiement.id,
    libelle: `Règlement fournisseur ${facture.numero}${paiement.reference ? ` — ${paiement.reference}` : ''}`,
    lignes: [
      { compte: COMPTES.FOURNISSEURS, debit: montant, lettrage: facture.numero },
      { compte: enCaisse ? COMPTES.CAISSE : COMPTES.BANQUE, credit: montant },
    ],
  });
}
