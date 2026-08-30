interface StockPreviewProps {
  stockAvant: number;
  quantite: number;
  sens: "ENTREE" | "SORTIE" | "NEUTRE";
  unite: string;
  stockMin?: number;
}

function fmtQ(n: number, unite: string) {
  return `${n.toLocaleString("fr-MA", { minimumFractionDigits: 0, maximumFractionDigits: 2 })} ${unite}`;
}

export function StockPreview({ stockAvant, quantite, sens, unite, stockMin }: StockPreviewProps) {
  const delta = sens === "ENTREE" ? quantite : sens === "SORTIE" ? -quantite : 0;
  const stockApres = stockAvant + delta;
  const isInsuffisant = sens === "SORTIE" && stockApres < 0;
  const isBas = stockMin !== undefined && stockMin > 0 && stockApres < stockMin && stockApres >= 0;

  const couleurFleche = isInsuffisant
    ? "#E24B4A"
    : sens === "ENTREE"
    ? "#16a34a"
    : sens === "SORTIE"
    ? "#dc2626"
    : "#6b7280";

  const couleurApres = isInsuffisant
    ? "#991b1b"
    : isBas
    ? "#92400e"
    : undefined;

  return (
    <div className="rounded-lg bg-muted/40 border px-4 py-3 mt-2 space-y-2">
      <div className="grid grid-cols-3 items-center gap-2 text-center">
        <div>
          <p className="text-[11px] text-muted-foreground mb-1">Stock actuel</p>
          <p className="text-base font-semibold">{fmtQ(stockAvant, unite)}</p>
        </div>
        <div className="text-2xl font-bold" style={{ color: couleurFleche }}>
          {sens === "ENTREE"
            ? `+${fmtQ(quantite, "")}`
            : sens === "SORTIE"
            ? `−${fmtQ(quantite, "")}`
            : "→"}
        </div>
        <div>
          <p className="text-[11px] text-muted-foreground mb-1">Stock après</p>
          <p className="text-base font-semibold" style={{ color: couleurApres }}>
            {fmtQ(stockApres, unite)}
          </p>
        </div>
      </div>
      {isInsuffisant && (
        <div className="rounded bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
          Stock insuffisant — impossible de valider cette sortie
        </div>
      )}
      {isBas && !isInsuffisant && (
        <div className="rounded bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-800">
          Attention : le stock passera sous le seuil minimum ({fmtQ(stockMin!, unite)})
        </div>
      )}
    </div>
  );
}
