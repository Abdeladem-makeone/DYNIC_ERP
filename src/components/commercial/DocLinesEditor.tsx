import { useRef } from "react";
import { Plus, Trash2 } from "lucide-react";
import {
  Ligne, newLigne, ligneHT, fmt, UNITES, TAUX_TVA,
} from "@/data/catalogue";
import { useCatalogue } from "@/components/forms/LignesEditor";
import { MachineDevisCalc } from "@/components/commercial/MachineDevisCalc";

/**
 * Éditeur de lignes compact repris du prototype « DYNIC — Gestion commerciale »
 * (bloc « Lignes » de file5). Drop-in : mêmes props que LignesEditor.
 * Réutilise useCatalogue() pour le sélecteur « Article du catalogue ».
 */
export function DocLinesEditor({
  lignes,
  onChange,
}: {
  lignes: Ligne[];
  onChange: (lignes: Ligne[]) => void;
}) {
  const { produits, services } = useCatalogue();
  const catalogue = [
    ...services.filter((s) => s.ref !== "NOUVEAU").map((s) => ({ ...s, _kind: "Service" as const })),
    ...produits.filter((p) => p.ref !== "NOUVEAU").map((p) => ({ ...p, _kind: "Produit" as const })),
  ];

  const update = (id: number, patch: Partial<Ligne>) =>
    onChange(lignes.map((l) => (l.id === id ? { ...l, ...patch } : l)));
  const remove = (id: number) => onChange(lignes.filter((l) => l.id !== id));
  const addFree = () => onChange([...lignes, newLigne("Service")]);

  const addFromCatalogue = (ref: string) => {
    const item = catalogue.find((c) => c.ref === ref);
    if (!item) return;
    onChange([
      ...lignes,
      {
        ...newLigne(item._kind),
        produitId: item.dbId ?? null,
        ref: item.ref,
        designation: item.designation,
        description: item.description ?? "",
        unite: item.unite,
        prixUnitaire: item.prixUnitaire,
        tva: item.tva ?? 20,
      },
    ]);
  };

  return (
    <div className="rounded-lg border bg-card p-4 shadow-card">
      <h3 className="text-sm font-semibold text-foreground mb-3">Lignes</h3>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr className="text-[11px] uppercase text-muted-foreground tracking-[0.06em]">
              <th className="text-left font-medium py-1.5 pr-2" style={{ width: "38%" }}>Désignation</th>
              <th className="text-left font-medium py-1.5 px-1" style={{ width: 84 }}>UM</th>
              <th className="text-right font-medium py-1.5 px-1" style={{ width: 76 }}>Qté</th>
              <th className="text-right font-medium py-1.5 px-1" style={{ width: 96 }}>PU HT</th>
              <th className="text-right font-medium py-1.5 px-1" style={{ width: 64 }}>Rem %</th>
              <th className="text-left font-medium py-1.5 px-1" style={{ width: 78 }}>TVA</th>
              <th className="text-right font-medium py-1.5 px-1" style={{ width: 104 }}>Total HT</th>
              <th style={{ width: 32 }} />
            </tr>
          </thead>
          <tbody>
            {lignes.map((l) => (
              <LineRow
                key={l.id}
                ligne={l}
                onChange={(patch) => update(l.id, patch)}
                onDelete={() => remove(l.id)}
              />
            ))}
            {lignes.length === 0 && (
              <tr>
                <td colSpan={8} className="py-6 text-center text-sm text-muted-foreground">
                  Aucune ligne — ajoutez une ligne libre ou un article du catalogue.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="flex items-center gap-2 pt-3 flex-wrap">
        <button
          type="button"
          onClick={addFree}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border bg-card text-xs font-medium hover:bg-secondary transition-colors"
        >
          <Plus size={12} /> Ligne libre
        </button>
        <select
          value=""
          onChange={(e) => {
            if (e.target.value) {
              addFromCatalogue(e.target.value);
              e.target.value = "";
            }
          }}
          className="h-[30px] px-2 pr-6 rounded-md border bg-card text-xs font-medium text-foreground outline-none focus:border-primary max-w-[280px]"
        >
          <option value="">+ Article du catalogue…</option>
          {catalogue.map((c) => (
            <option key={c.ref} value={c.ref}>
              {c.ref} — {c.designation.slice(0, 60)}
            </option>
          ))}
        </select>
        <MachineDevisCalc onInsert={(ligne) => onChange([...lignes, ligne])} />
      </div>
    </div>
  );
}

function LineRow({
  ligne,
  onChange,
  onDelete,
}: {
  ligne: Ligne;
  onChange: (patch: Partial<Ligne>) => void;
  onDelete: () => void;
}) {
  const taRef = useRef<HTMLTextAreaElement | null>(null);
  const autoGrow = (el: HTMLTextAreaElement | null) => {
    if (!el) return;
    el.style.height = "auto";
    el.style.height = el.scrollHeight + "px";
  };
  const ht = ligneHT(ligne);
  const inputCls =
    "w-full h-8 px-2 rounded-md border bg-background text-sm outline-none focus:border-primary";
  const numCls = inputCls + " text-right tabular-nums";

  return (
    <tr className="align-top border-b last:border-b-0">
      <td className="py-1.5 pr-2">
        <textarea
          ref={(el) => { taRef.current = el; autoGrow(el); }}
          rows={1}
          value={ligne.designation}
          placeholder="Désignation…"
          onChange={(e) => onChange({ designation: e.target.value })}
          onInput={(e) => autoGrow(e.currentTarget)}
          className="w-full px-2 py-1.5 rounded-md border bg-background text-sm outline-none focus:border-primary resize-none leading-snug"
        />
        <input
          value={ligne.description ?? ""}
          placeholder="Description (optionnel)"
          onChange={(e) => onChange({ description: e.target.value })}
          className="mt-1 w-full h-7 px-2 rounded-md border bg-background text-xs text-muted-foreground outline-none focus:border-primary"
        />
      </td>
      <td className="py-1.5 px-1">
        <select
          value={ligne.unite}
          onChange={(e) => onChange({ unite: e.target.value })}
          className="w-full h-8 px-1 rounded-md border bg-background text-xs outline-none focus:border-primary"
        >
          {(UNITES.includes(ligne.unite) ? UNITES : [ligne.unite, ...UNITES]).map((u) => (
            <option key={u} value={u}>{u}</option>
          ))}
        </select>
      </td>
      <td className="py-1.5 px-1">
        <input
          type="number" step="0.01" min="0"
          value={ligne.quantite}
          onChange={(e) => onChange({ quantite: parseFloat(e.target.value) || 0 })}
          className={numCls}
        />
      </td>
      <td className="py-1.5 px-1">
        <input
          type="number" step="0.01" min="0"
          value={ligne.prixUnitaire}
          onChange={(e) => onChange({ prixUnitaire: parseFloat(e.target.value) || 0 })}
          className={numCls}
        />
      </td>
      <td className="py-1.5 px-1">
        <input
          type="number" step="1" min="0" max="100"
          value={ligne.remise}
          onChange={(e) => onChange({ remise: parseFloat(e.target.value) || 0 })}
          className={numCls}
        />
      </td>
      <td className="py-1.5 px-1">
        <select
          value={String(ligne.tva)}
          onChange={(e) => onChange({ tva: parseFloat(e.target.value) || 0 })}
          className="w-full h-8 px-1 rounded-md border bg-background text-xs outline-none focus:border-primary"
        >
          {(TAUX_TVA.includes(ligne.tva) ? TAUX_TVA : [ligne.tva, ...TAUX_TVA]).map((t) => (
            <option key={t} value={t}>{t}%</option>
          ))}
        </select>
      </td>
      <td className="py-1.5 px-1 text-right tabular-nums font-medium text-sm pt-3">
        {fmt(ht)}
      </td>
      <td className="py-1.5 pl-1">
        <button
          type="button"
          onClick={onDelete}
          className="p-1.5 rounded-md text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors mt-1"
          title="Supprimer la ligne"
        >
          <Trash2 size={14} />
        </button>
      </td>
    </tr>
  );
}
