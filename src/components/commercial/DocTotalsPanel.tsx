import { Ligne, calcDoc, fmt } from "@/data/catalogue";

/**
 * Panneau des totaux (colonne de droite de l'éditeur), repris du prototype
 * « DYNIC — Gestion commerciale » (.totals-summary). Affichage seul.
 */
export function DocTotalsPanel({
  lignes,
  remiseGlobalPct = 0,
  acompte = 0,
  montantPaye,
  acompteLabel = "Acompte",
}: {
  lignes: Ligne[];
  remiseGlobalPct?: number;
  /** avance / acompte saisi (devis, commande) */
  acompte?: number;
  /** montant déjà encaissé (facture) — lecture seule */
  montantPaye?: number;
  acompteLabel?: string;
}) {
  const t = calcDoc(lignes, { remiseGlobalPct, acompte });
  const deja = montantPaye ?? 0;
  const restant = +(t.totalTTC - t.acompte - deja).toFixed(2);

  return (
    <div className="rounded-lg border bg-card p-4 shadow-card">
      <h3 className="text-sm font-semibold text-foreground mb-3">Totaux</h3>

      <Row label="Sous-total HT" value={`${fmt(t.sousTotal)} MAD`} />
      {t.remise > 0 && <Row label={`Remise ${remiseGlobalPct}%`} value={`− ${fmt(t.remise)} MAD`} />}

      <div className="mt-1 pt-2 border-t">
        <Row label="Total HT" value={`${fmt(t.totalHT)} MAD`} strong />
      </div>

      {t.tvaGroups.length === 0 ? (
        <Row label="TVA" value="0,00 MAD" muted />
      ) : (
        t.tvaGroups.map((g) => (
          <Row key={g.taux} label={`TVA ${g.taux}%`} value={`${fmt(g.montant)} MAD`} muted />
        ))
      )}

      <div className="mt-1 pt-2 border-t">
        <Row label="Total TTC" value={`${fmt(t.totalTTC)} MAD`} grand />
      </div>

      {t.acompte > 0 && (
        <div className="text-warning">
          <Row label={`${acompteLabel} versé`} value={`− ${fmt(t.acompte)} MAD`} />
        </div>
      )}
      {deja > 0 && <Row label="Déjà encaissé" value={`− ${fmt(deja)} MAD`} muted />}

      {(t.acompte > 0 || deja > 0) && (
        <div className="mt-1 pt-2 border-t">
          <Row label="Net à payer" value={`${fmt(restant)} MAD`} strong />
        </div>
      )}
    </div>
  );
}

function Row({
  label,
  value,
  strong,
  grand,
  muted,
}: {
  label: string;
  value: string;
  strong?: boolean;
  grand?: boolean;
  muted?: boolean;
}) {
  return (
    <div
      className={`flex items-center justify-between py-1 ${
        grand ? "text-base font-bold text-foreground" : "text-[13px]"
      } ${muted ? "text-muted-foreground" : ""}`}
    >
      <span className={strong && !grand ? "font-medium" : ""}>{label}</span>
      <span
        className={`font-mono tabular-nums ${strong || grand ? "font-semibold" : ""}`}
      >
        {value}
      </span>
    </div>
  );
}
