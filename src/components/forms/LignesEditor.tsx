import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiFetch, apiGet } from "@/lib/api";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Plus, Trash2, Package, Wrench, Box, Layers } from "lucide-react";
import {
  CatalogueItem, Ligne, CATALOGUE_PRODUITS, CATALOGUE_SERVICES, UNITES, TAUX_TVA,
  newLigne, ligneHT, fmt, nextLigneId,
} from "@/data/catalogue";

export type { Ligne };

// ─── Hook catalogue dynamique ─────────────────────────────────────────────────

export function useCatalogue() {
  const { data: raw = [] } = useQuery<any[]>({
    queryKey: ["catalogue"],
    queryFn: async () => {
      const res = await apiFetch("/api/produits/catalogue");
      if (!res.ok) return [];
      const json = await res.json();
      return Array.isArray(json) ? json : (json.items ?? json.data ?? []);
    },
    staleTime: 30_000,
  });

  // Map DB fields → CatalogueItem shape — conserve dbId + type pour COMPOSE
  const data: CatalogueItem[] = raw.map(p => ({
    dbId:         p.id,
    ref:          p.reference ?? p.ref ?? "",
    designation:  p.nom ?? p.designation ?? "",
    description:  p.description,
    unite:        p.unite ?? "pcs",
    prixUnitaire: Number(p.prix ?? p.prixUnitaire ?? 0),
    tva:          Number(p.tva ?? 20),
    categorie:    p.categorie,
    type:         p.type,           // PRODUIT | SERVICE | COMPOSE
    cout:         Number(p.cout ?? 0),
    imageUrl:     p.imageUrl ?? null,
    actif:        p.actif ?? true,
  }));

  // Seuls les articles actifs et vendables apparaissent dans les sélecteurs de vente
  const actifs = data.filter(a => a.actif !== false && (a as any).vendable !== false);

  const produits: CatalogueItem[] = actifs.filter(a => a.type === "PRODUIT" || a.type === "COMPOSE").length > 0
    ? [
        ...actifs.filter(a => a.type === "PRODUIT" || a.type === "COMPOSE"),
        { ref: "NOUVEAU", designation: "— Nouveau produit —", unite: "pcs", prixUnitaire: 0 },
      ]
    : CATALOGUE_PRODUITS;

  const services: CatalogueItem[] = actifs.filter(a => a.type === "SERVICE").length > 0
    ? [
        ...actifs.filter(a => a.type === "SERVICE"),
        { ref: "NOUVEAU", designation: "— Nouveau service —", unite: "forfait", prixUnitaire: 0 },
      ]
    : CATALOGUE_SERVICES;

  return { produits, services };
}

// ─── Badge conditionnement ────────────────────────────��───────────────────────

function CondBadge({ item }: { item: CatalogueItem }) {
  if (!item.condActive || !item.condType) return null;
  return (
    <span className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200">
      <Box size={9} /> 1 {item.condType} = {item.condQte} {item.unite}
      {item.condUnite ? ` (${item.condUnite})` : ""}
    </span>
  );
}

// ─── Ligne individuelle ──────────────────────────────���─────────────────────────

function LigneRow({ ligne, onChange, onDelete, catalogue }: {
  ligne: Ligne;
  onChange: (l: Ligne) => void;
  onDelete: () => void;
  catalogue: { produits: CatalogueItem[]; services: CatalogueItem[] };
}) {
  const [condMode, setCondMode] = useState(false);
  const [loadingPrice, setLoadingPrice] = useState(false);
  const items = ligne.typeItem === "Produit" ? catalogue.produits : catalogue.services;
  const ht = ligneHT(ligne);

  const selectedItem = items.find(c => c.ref === ligne.ref);
  const hasCond = selectedItem?.condActive && selectedItem?.condQte && selectedItem.condQte > 1;
  const isCompose = selectedItem?.type === "COMPOSE";

  const handleRef = async (ref: string) => {
    setCondMode(false);
    if (ref === "NOUVEAU" || ref === "") {
      onChange({ ...ligne, ref: "NOUVEAU", produitId: null, designation: "", prixUnitaire: 0, unite: ligne.typeItem === "Service" ? "forfait" : "pcs" });
      return;
    }
    const item = items.find(c => c.ref === ref);
    if (!item) return;

    // Base update
    const updated: Ligne = {
      ...ligne,
      ref,
      produitId:    item.dbId ?? null,
      designation:  item.designation,
      prixUnitaire: item.prixUnitaire,
      unite:        item.unite,
      tva:          item.tva ?? ligne.tva,
    };
    onChange(updated);

    // Pour les produits COMPOSÉ → récupérer le prix calculé (BOM)
    if (item.type === "COMPOSE" && item.dbId) {
      setLoadingPrice(true);
      try {
        const res = await apiGet<{ prixCalcule: number; coutBOM: number }>(`/api/produits/${item.dbId}/prix-calcule`);
        // Si le prix de vente du produit est défini on l'utilise, sinon le coût BOM
        onChange({
          ...updated,
          prixUnitaire: item.prixUnitaire > 0 ? item.prixUnitaire : res.coutBOM,
        });
      } catch {
        // keep catalogue price
      } finally {
        setLoadingPrice(false);
      }
    }
  };

  const handleCondQteChange = (val: number) => {
    const condQte = selectedItem?.condQte ?? 1;
    onChange({ ...ligne, quantite: +(val * condQte).toFixed(4) });
  };

  const condQteAffichee = hasCond && selectedItem?.condQte
    ? +(ligne.quantite / selectedItem.condQte).toFixed(4)
    : ligne.quantite;

  return (
    <div className="rounded-lg border bg-muted/30 p-3 space-y-2">
      {/* Type + catalogue */}
      <div className="flex items-center gap-2">
        <div className="flex rounded-md border overflow-hidden shrink-0">
          {(["Produit", "Service"] as const).map(t => (
            <button key={t} type="button"
              onClick={() => { setCondMode(false); onChange({ ...newLigne(t), id: ligne.id }); }}
              className={`px-3 py-1 text-xs font-medium flex items-center gap-1 transition-colors ${
                ligne.typeItem === t ? "bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:bg-muted"
              }`}
            >
              {t === "Produit" ? <Package size={11} /> : <Wrench size={11} />} {t}
            </button>
          ))}
        </div>
        <Select value={ligne.ref || ""} onValueChange={handleRef}>
          <SelectTrigger className="flex-1 h-8 text-sm">
            <SelectValue placeholder={`Sélectionner un ${ligne.typeItem.toLowerCase()}…`} />
          </SelectTrigger>
          <SelectContent>
            {items.map(c => (
              <SelectItem key={c.ref} value={c.ref}>
                <span className="flex items-center gap-1.5">
                  {c.type === "COMPOSE" && <Layers size={10} className="text-amber-600 shrink-0" />}
                  {c.imageUrl && (
                    <img src={c.imageUrl} alt="" className="w-4 h-4 rounded object-cover shrink-0" />
                  )}
                  {c.ref !== "NOUVEAU" && <span className="text-muted-foreground text-xs">{c.ref}</span>}
                  <span>{c.designation}</span>
                  {c.type === "COMPOSE" && (
                    <span className="text-[9px] px-1 rounded bg-amber-100 text-amber-700">COMPOSÉ</span>
                  )}
                  {c.condActive && c.condType && (
                    <span className="text-[10px] text-amber-600">📦 {c.condType}</span>
                  )}
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <button type="button" onClick={onDelete}
          className="shrink-0 p-1.5 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors">
          <Trash2 size={14} />
        </button>
      </div>

      {/* COMPOSÉ info */}
      {isCompose && (
        <div className="flex items-center gap-2 rounded-md bg-amber-50 border border-amber-200 px-3 py-1.5 text-xs text-amber-700">
          <Layers size={12} />
          <span className="font-medium">Produit composé</span>
          <span className="text-amber-600/70">— prix calculé depuis la nomenclature BOM</span>
        </div>
      )}

      {/* Conditionnement info + toggle */}
      {hasCond && selectedItem && !isCompose && (
        <div className="flex items-center gap-2">
          <CondBadge item={selectedItem} />
          <button
            type="button"
            onClick={() => setCondMode(v => !v)}
            className={`text-[10px] px-2 py-0.5 rounded border transition-colors ${
              condMode ? "bg-amber-100 text-amber-700 border-amber-300" : "bg-muted text-muted-foreground border-border hover:border-amber-300"
            }`}
          >
            {condMode ? `▶ Saisie en ${selectedItem.condType}` : `▶ Saisir en ${selectedItem.condType}`}
          </button>
          {condMode && (
            <span className="text-[10px] text-muted-foreground">
              = {fmt(ligne.quantite)} {ligne.unite} au total
            </span>
          )}
        </div>
      )}

      {/* Désignation + description */}
      <div className="grid grid-cols-2 gap-2">
        <Input placeholder="Désignation *" value={ligne.designation}
          onChange={e => onChange({ ...ligne, designation: e.target.value })}
          className="h-8 text-sm" required />
        <Input placeholder="Description (optionnel)" value={ligne.description}
          onChange={e => onChange({ ...ligne, description: e.target.value })}
          className="h-8 text-sm" />
      </div>

      {/* Qté / Unité / PU / Remise / TVA / Total */}
      <div className="grid grid-cols-6 gap-2 items-center">
        {[
          { label: condMode && hasCond ? `Qté (${selectedItem?.condType})` : "Qté *", content: (
            <Input type="number" min="0.01" step="0.01"
              value={condMode && hasCond ? condQteAffichee : ligne.quantite}
              onChange={e => condMode && hasCond ? handleCondQteChange(+e.target.value) : onChange({ ...ligne, quantite: +e.target.value })}
              className={`h-8 text-sm text-center px-1 ${condMode ? "border-amber-300 focus:ring-amber-300" : ""}`} />
          )},
          { label: "Unité", content: (
            <Select value={ligne.unite} onValueChange={v => onChange({ ...ligne, unite: v })}>
              <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>{UNITES.map(u => <SelectItem key={u} value={u}>{u}</SelectItem>)}</SelectContent>
            </Select>
          )},
          { label: loadingPrice ? "PU (calcul…)" : "PU HT (MAD)", content: (
            <Input type="number" min="0" step="0.01" value={ligne.prixUnitaire}
              onChange={e => onChange({ ...ligne, prixUnitaire: +e.target.value })}
              className={`h-8 text-sm text-right px-1 ${loadingPrice ? "opacity-50" : ""}`}
              disabled={loadingPrice} />
          )},
          { label: "Remise %", content: (
            <Input type="number" min="0" max="100" step="0.5" value={ligne.remise}
              onChange={e => onChange({ ...ligne, remise: +e.target.value })}
              className="h-8 text-sm text-center px-1" />
          )},
          { label: "TVA %", content: (
            <Select value={String(ligne.tva)} onValueChange={v => onChange({ ...ligne, tva: +v })}>
              <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>{TAUX_TVA.map(t => <SelectItem key={t} value={String(t)}>{t}%</SelectItem>)}</SelectContent>
            </Select>
          )},
          { label: "Total HT", content: (
            <div className="h-8 flex items-center justify-end px-2 rounded-md bg-muted text-sm font-semibold">
              {fmt(ht)}
            </div>
          )},
        ].map(({ label, content }) => (
          <div key={label} className="space-y-0.5">
            <p className="text-xs text-muted-foreground truncate" title={label}>{label}</p>
            {content}
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Éditeur de lignes complet ───────────────────��────────────────────────────

export function LignesEditor({ lignes, onChange }: {
  lignes: Ligne[];
  onChange: (lignes: Ligne[]) => void;
}) {
  const catalogue = useCatalogue();
  const add = (type: "Produit" | "Service") => onChange([...lignes, newLigne(type)]);
  const update = (id: number, l: Ligne) => onChange(lignes.map(x => x.id === id ? l : x));
  const remove = (id: number) => onChange(lignes.filter(x => x.id !== id));

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold uppercase text-muted-foreground tracking-wider">Lignes</p>
        <div className="flex gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => add("Produit")} className="gap-1 h-7 text-xs">
            <Plus size={12} /><Package size={12} /> Produit
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => add("Service")} className="gap-1 h-7 text-xs">
            <Plus size={12} /><Wrench size={12} /> Service
          </Button>
        </div>
      </div>

      {lignes.length === 0 ? (
        <div className="rounded-lg border-2 border-dashed border-muted p-8 text-center text-muted-foreground">
          <p className="text-sm">Aucune ligne ajoutée</p>
          <p className="text-xs mt-1">Cliquez sur <strong>+ Produit</strong> ou <strong>+ Service</strong> pour commencer</p>
        </div>
      ) : (
        <div className="space-y-2">
          {lignes.map(l => (
            <LigneRow key={l.id} ligne={l}
              catalogue={catalogue}
              onChange={updated => update(l.id, updated)}
              onDelete={() => remove(l.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Bloc totaux ──────────────────────────────────────────────────��────────────

export function TotauxBloc({ lignes }: { lignes: Ligne[] }) {
  const ht = lignes.reduce((s, l) => s + ligneHT(l), 0);
  const details = TAUX_TVA.filter(t => t > 0).map(taux => {
    const base = lignes.filter(l => l.tva === taux).reduce((s, l) => s + ligneHT(l), 0);
    const montant = +(base * taux / 100).toFixed(2);
    return { taux, base, montant };
  }).filter(t => t.base > 0);
  const totalTVA = details.reduce((s, t) => s + t.montant, 0);
  const totalTTC = +(ht + totalTVA).toFixed(2);

  if (lignes.length === 0) return null;

  return (
    <div className="flex justify-end">
      <div className="w-80 space-y-1.5 text-sm">
        <div className="flex justify-between py-1.5 border-b">
          <span className="text-muted-foreground">Total HT</span>
          <span className="font-semibold">{fmt(ht)} MAD</span>
        </div>
        {details.map(t => (
          <div key={t.taux} className="flex justify-between py-1 text-xs text-muted-foreground">
            <span>TVA {t.taux}%</span>
            <span>{fmt(t.montant)} MAD</span>
          </div>
        ))}
        {details.length === 0 && (
          <div className="flex justify-between py-1 text-xs text-muted-foreground">
            <span>TVA</span><span>0,00 MAD</span>
          </div>
        )}
        <div className="flex justify-between py-2 bg-primary text-primary-foreground rounded-lg px-3 mt-1">
          <span className="font-bold">Total TTC</span>
          <span className="font-bold">{fmt(totalTTC)} MAD</span>
        </div>
      </div>
    </div>
  );
}
