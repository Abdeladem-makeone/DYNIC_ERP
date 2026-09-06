import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Cpu, X } from "lucide-react";
import { apiGet } from "@/lib/api";
import { Ligne, newLigne } from "@/data/catalogue";

/**
 * Calculette « machine » pour l'éditeur de lignes de devis.
 * Deux modes :
 *  - Temps machine : heures × taux horaire de la machine
 *  - Découpe       : surface (m²) × coût m² d'une recette de découpe
 * Insère une ligne de devis normale — aucun couplage backend.
 */

interface MachineLite {
  id: string;
  nom: string;
  type: string;
  tauxHoraire: number | string;
}
interface RecetteLite {
  id: string;
  epaisseurMm: number;
  matiereLibre: string | null;
  coutM2: number | string | null;
  coutMinute: number | string | null;
  machine: { id: string; nom: string };
  matierePremiere: { designation: string } | null;
}

export function MachineDevisCalc({ onInsert }: { onInsert: (ligne: Ligne) => void }) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"temps" | "decoupe">("temps");
  const [machineId, setMachineId] = useState("");
  const [recetteId, setRecetteId] = useState("");
  const [valeur, setValeur] = useState("");

  const { data: machinesRes } = useQuery({
    queryKey: ["machines", "calc"],
    queryFn: () => apiGet<{ items: MachineLite[] }>("/api/machines?limit=200&actif=true"),
    enabled: open,
  });
  const { data: recettes } = useQuery({
    queryKey: ["decoupe", "calc"],
    queryFn: () => apiGet<RecetteLite[]>("/api/decoupe"),
    enabled: open && mode === "decoupe",
  });

  const machines = machinesRes?.items ?? [];
  const machine = machines.find((m) => m.id === machineId);
  const recette = (recettes ?? []).find((r) => r.id === recetteId);

  const preview = useMemo(() => {
    const q = parseFloat(valeur) || 0;
    if (mode === "temps") {
      const pu = Number(machine?.tauxHoraire) || 0;
      return { ok: !!machine && q > 0 && pu > 0, total: +(q * pu).toFixed(2), pu };
    }
    const pu = Number(recette?.coutM2) || 0;
    return { ok: !!recette && q > 0 && pu > 0, total: +(q * pu).toFixed(2), pu };
  }, [mode, valeur, machine, recette]);

  const reset = () => { setMachineId(""); setRecetteId(""); setValeur(""); };

  const insert = () => {
    const q = parseFloat(valeur) || 0;
    if (mode === "temps" && machine) {
      onInsert({
        ...newLigne("Service"),
        designation: `Temps machine — ${machine.nom}`,
        description: `${q} h × ${preview.pu} DH/h`,
        quantite: q,
        unite: "heure",
        prixUnitaire: preview.pu,
        tva: 20,
      });
    } else if (mode === "decoupe" && recette) {
      const mat = recette.matierePremiere?.designation || recette.matiereLibre || "matière";
      onInsert({
        ...newLigne("Service"),
        designation: `Découpe ${mat} ${recette.epaisseurMm} mm — ${recette.machine.nom}`,
        description: `${q} m² × ${preview.pu} DH/m²`,
        quantite: q,
        unite: "m²",
        prixUnitaire: preview.pu,
        tva: 20,
      });
    }
    reset();
    setOpen(false);
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border bg-card text-xs font-medium hover:bg-secondary transition-colors"
      >
        <Cpu size={12} /> Calculette machine
      </button>
    );
  }

  return (
    <div className="w-full rounded-lg border bg-muted/30 p-3 mt-1">
      <div className="flex items-center justify-between mb-2">
        <div className="inline-flex rounded-md border bg-card p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setMode("temps")}
            className={`px-2 py-1 rounded ${mode === "temps" ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
          >
            Temps machine
          </button>
          <button
            type="button"
            onClick={() => setMode("decoupe")}
            className={`px-2 py-1 rounded ${mode === "decoupe" ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
          >
            Découpe (m²)
          </button>
        </div>
        <button type="button" onClick={() => { setOpen(false); reset(); }} className="p-1 text-muted-foreground hover:text-foreground">
          <X size={14} />
        </button>
      </div>

      <div className="flex flex-wrap items-end gap-2">
        {mode === "temps" ? (
          <label className="text-xs">
            <span className="block text-muted-foreground mb-0.5">Machine</span>
            <select
              value={machineId}
              onChange={(e) => setMachineId(e.target.value)}
              className="h-8 px-2 rounded-md border bg-background text-xs outline-none focus:border-primary min-w-[180px]"
            >
              <option value="">Choisir…</option>
              {machines.map((m) => (
                <option key={m.id} value={m.id}>{m.nom} — {Number(m.tauxHoraire) || 0} DH/h</option>
              ))}
            </select>
          </label>
        ) : (
          <label className="text-xs">
            <span className="block text-muted-foreground mb-0.5">Recette de découpe</span>
            <select
              value={recetteId}
              onChange={(e) => setRecetteId(e.target.value)}
              className="h-8 px-2 rounded-md border bg-background text-xs outline-none focus:border-primary min-w-[240px]"
            >
              <option value="">Choisir…</option>
              {(recettes ?? []).filter((r) => Number(r.coutM2) > 0).map((r) => (
                <option key={r.id} value={r.id}>
                  {(r.matierePremiere?.designation || r.matiereLibre || "?")} {r.epaisseurMm}mm — {r.machine.nom} ({Number(r.coutM2)} DH/m²)
                </option>
              ))}
            </select>
          </label>
        )}

        <label className="text-xs">
          <span className="block text-muted-foreground mb-0.5">{mode === "temps" ? "Heures" : "Surface (m²)"}</span>
          <input
            type="number" step="0.01" min="0"
            value={valeur}
            onChange={(e) => setValeur(e.target.value)}
            className="h-8 w-24 px-2 rounded-md border bg-background text-xs text-right tabular-nums outline-none focus:border-primary"
          />
        </label>

        <div className="text-xs text-muted-foreground pb-1.5">
          = <span className="font-semibold text-foreground tabular-nums">{preview.total.toLocaleString("fr-MA", { minimumFractionDigits: 2 })}</span> DH HT
        </div>

        <button
          type="button"
          onClick={insert}
          disabled={!preview.ok}
          className="h-8 px-3 rounded-md bg-primary text-primary-foreground text-xs font-medium disabled:opacity-40 hover:bg-primary/90 transition-colors"
        >
          Ajouter la ligne
        </button>
      </div>
    </div>
  );
}
