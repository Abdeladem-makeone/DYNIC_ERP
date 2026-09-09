import { Decimal } from '@prisma/client/runtime/library';

/**
 * Calcul des totaux d'un document commercial (devis / commande / facture).
 *
 * - `remise` par ligne : pourcentage sur le PU.
 * - `remiseGlobalPct` : pourcentage appliqué au sous-total HT, réparti au
 *   prorata sur chaque ligne avant calcul de la TVA (multi-taux correct).
 *
 * Miroir serveur de `calcDoc` (src/data/catalogue.ts) — même règle d'arrondi
 * (au centime, par valeur intermédiaire) pour éviter toute dérive front/back.
 *
 * @returns {{ lignesCalc, sousTotal, remiseGlobal, montantTva, total }}
 *          Décimaux Prisma prêts à être persistés.
 */
export function calcTotauxDoc(lignes = [], { remiseGlobalPct = 0 } = {}) {
  const pct = Math.min(100, Math.max(0, Number(remiseGlobalPct) || 0));

  // 1. Sous-total HT (après remises de ligne, avant remise globale)
  let sousTotal = new Decimal(0);
  const base = lignes.map((l, i) => {
    const ht = new Decimal(l.prixUnitaire).mul(l.quantite).mul(1 - (l.remise || 0) / 100);
    sousTotal = sousTotal.add(ht);
    return { ...l, ordre: i, _ht: ht };
  });

  // 2. Remise globale
  const remiseGlobal = sousTotal.mul(pct).div(100);
  const totalHT      = Decimal.max(0, sousTotal.sub(remiseGlobal));
  const factor       = sousTotal.gt(0) ? totalHT.div(sousTotal) : new Decimal(1);

  // 3. Lignes ajustées + TVA au prorata
  let montantTva = new Decimal(0);
  const lignesCalc = base.map((l) => {
    const htAjuste = l._ht.mul(factor);
    montantTva = montantTva.add(htAjuste.mul((l.tva ?? 20) / 100));
    const { _ht, ...rest } = l;
    return { ...rest, total: l._ht };   // `LigneX.total` = HT ligne avant remise globale
  });

  return {
    lignesCalc,
    sousTotal,
    remiseGlobal,
    montantTva,
    total: totalHT.add(montantTva),
  };
}
