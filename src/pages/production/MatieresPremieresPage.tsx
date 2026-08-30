import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Plus, Pencil, Trash2, Search, X, Layers, Package2,
  AlertTriangle, ChevronDown, ExternalLink,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel,
  AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { PageLoader } from "@/components/PageLoader";
import { ErrorState } from "@/components/ErrorState";
import { EmptyState, EmptyRow } from "@/components/EmptyState";
import { toast } from "@/components/ui/sonner";
import { apiGet, apiPost, apiPut, apiDelete } from "@/lib/api";

// ─── Types ────────────────────────────────────────────────────────────────────

interface MatierePremiere {
  id: string;
  reference: string;
  designation: string;
  matiere: string;
  unite: string;
  dimensions: string | null;
  couleur: string | null;
  finition: string | null;
  marque: string | null;
  conditionnement: string | null;
  prixAchat: number;
  prixVente: number | null;
  tva: number;
  imageUrl: string | null;
  notes: string | null;
  stockTotal: number;
}

interface MatiereVariante {
  id: string;
  marque: string | null;
  prixAchat: number;
  reference: string | null;
  stockTotal: number;
  fournisseur: { id: string; nom: string } | null;
}

interface StockConfigItem {
  id: string;
  code: string;
  valeur: string;
}

interface Fournisseur {
  id: string;
  nom: string;
}

// ─── Default form state ───────────────────────────────────────────────────────

const defaultForm = () => ({
  matiere: "",
  unite: "",
  dimensions: "",
  couleur: "",
  finition: "",
  marque: "",
  conditionnement: "",
  prixAchat: 0,
  prixVente: "",
  tva: 20,
  imageUrl: "",
  notes: "",
  reference: "",
  designation: "",
});

// ─── Helpers ──────────────────────────────────────────────────────────────────

function stockBadge(qty: number) {
  return qty > 0
    ? <span className="badge-success">{qty}</span>
    : <span className="badge-destructive">0</span>;
}

// ─── Main page ────────────────────────────────────────────────────────────────

export default function MatieresPremieresPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [search, setSearch]           = useState("");
  const [filterMatiere, setFilterMatiere] = useState("tous");
  const [dialogOpen, setDialogOpen]   = useState(false);
  const [editItem, setEditItem]       = useState<MatierePremiere | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MatierePremiere | null>(null);
  const [activeTab, setActiveTab]     = useState("infos");
  const [submitting, setSubmitting]   = useState(false);
  const [genLoading, setGenLoading]   = useState(false);

  const [form, setForm] = useState(defaultForm());

  // ── Config queries ────────────────────────────────────────────────────────

  const { data: matiereOptions = [] } = useQuery<StockConfigItem[]>({
    queryKey: ["stock-config", "matiere"],
    queryFn:  () => apiGet<StockConfigItem[]>("/api/stock-config?type=matiere"),
  });

  const { data: uniteOptions = [] } = useQuery<StockConfigItem[]>({
    queryKey: ["stock-config", "unite"],
    queryFn:  () => apiGet<StockConfigItem[]>("/api/stock-config?type=unite"),
  });

  const { data: couleurOptions = [] } = useQuery<StockConfigItem[]>({
    queryKey: ["stock-config", "couleur"],
    queryFn:  () => apiGet<StockConfigItem[]>("/api/stock-config?type=couleur"),
  });

  const { data: finitionOptions = [] } = useQuery<StockConfigItem[]>({
    queryKey: ["stock-config", "finition"],
    queryFn:  () => apiGet<StockConfigItem[]>("/api/stock-config?type=finition"),
  });

  const { data: fournisseurs = [] } = useQuery<Fournisseur[]>({
    queryKey: ["fournisseurs-list"],
    queryFn:  () => apiGet<{ items: Fournisseur[] }>("/api/fournisseurs?limit=200").then(r => r.items ?? []),
  });

  // ── Main list ──────────────────────────────────────────────────────────────

  const {
    data: items = [],
    isLoading,
    error,
    refetch,
  } = useQuery<MatierePremiere[]>({
    queryKey: ["matieres"],
    queryFn:  () => apiGet<{ items: MatierePremiere[] }>("/api/matieres?limit=200").then(r => r.items ?? []),
  });

  // ── Filtered list ─────────────────────────────────────────────────────────

  const filtered = items.filter((m) => {
    const q = search.toLowerCase();
    const matchSearch =
      !q ||
      m.reference.toLowerCase().includes(q) ||
      m.designation.toLowerCase().includes(q) ||
      m.matiere.toLowerCase().includes(q);
    const matchMatiere = filterMatiere === "tous" || m.matiere === filterMatiere;
    return matchSearch && matchMatiere;
  });

  // ── Auto-generate ref / designation ───────────────────────────────────────

  const generateRef = useCallback(async (f: typeof form) => {
    if (!f.matiere && !f.unite) return;
    setGenLoading(true);
    try {
      const result = await apiPost<{ reference: string; designation: string }>(
        "/api/matieres/generate-ref",
        {
          matiere:    f.matiere || undefined,
          unite:      f.unite || undefined,
          dimensions: f.dimensions || undefined,
          couleur:    f.couleur || undefined,
          finition:   f.finition || undefined,
          marque:     f.marque || undefined,
        },
      );
      setForm((prev) => ({
        ...prev,
        reference:   prev.reference   || result.reference,
        designation: prev.designation || result.designation,
      }));
    } catch {
      // silently ignore — user can type manually
    } finally {
      setGenLoading(false);
    }
  }, []);

  // Debounced auto-generate when key fields change
  useEffect(() => {
    if (!dialogOpen) return;
    const t = setTimeout(() => generateRef(form), 600);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.matiere, form.unite, form.dimensions, form.couleur, form.finition, form.marque, dialogOpen]);

  // ── Dialog open helpers ───────────────────────────────────────────────────

  function openCreate() {
    setEditItem(null);
    setForm(defaultForm());
    setActiveTab("infos");
    setDialogOpen(true);
  }

  function openEdit(m: MatierePremiere) {
    setEditItem(m);
    setForm({
      matiere:        m.matiere,
      unite:          m.unite,
      dimensions:     m.dimensions ?? "",
      couleur:        m.couleur ?? "",
      finition:       m.finition ?? "",
      marque:         m.marque ?? "",
      conditionnement:m.conditionnement ?? "",
      prixAchat:      m.prixAchat,
      prixVente:      m.prixVente !== null && m.prixVente !== undefined ? String(m.prixVente) : "",
      tva:            m.tva,
      imageUrl:       m.imageUrl ?? "",
      notes:          m.notes ?? "",
      reference:      m.reference,
      designation:    m.designation,
    });
    setActiveTab("infos");
    setDialogOpen(true);
  }

  // ── Submit ────────────────────────────────────────────────────────────────

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.prixAchat || Number(form.prixAchat) <= 0) {
      toast("Erreur", { description: "Le prix d'achat est requis.", className: "destructive" });
      return;
    }
    setSubmitting(true);
    const payload = {
      matiere:         form.matiere || undefined,
      unite:           form.unite || undefined,
      dimensions:      form.dimensions || undefined,
      couleur:         form.couleur || undefined,
      finition:        form.finition || undefined,
      marque:          form.marque || undefined,
      conditionnement: form.conditionnement || undefined,
      prixAchat:       Number(form.prixAchat),
      prixVente:       form.prixVente !== "" ? Number(form.prixVente) : undefined,
      tva:             Number(form.tva),
      imageUrl:        form.imageUrl || undefined,
      notes:           form.notes || undefined,
      reference:       form.reference || undefined,
      designation:     form.designation || undefined,
    };
    try {
      if (editItem) {
        await apiPut(`/api/matieres/${editItem.id}`, payload);
        toast("Matière mise à jour", { description: form.designation || form.reference });
      } else {
        await apiPost("/api/matieres", payload);
        toast("Matière créée", { description: form.designation || form.reference });
      }
      queryClient.invalidateQueries({ queryKey: ["matieres"] });
      setDialogOpen(false);
    } catch (err: any) {
      toast("Erreur", { description: err.message, className: "destructive" });
    } finally {
      setSubmitting(false);
    }
  }

  // ── Delete ────────────────────────────────────────────────────────────────

  async function handleDelete() {
    if (!deleteTarget) return;
    try {
      await apiDelete(`/api/matieres/${deleteTarget.id}`);
      toast("Matière supprimée");
      queryClient.invalidateQueries({ queryKey: ["matieres"] });
    } catch (err: any) {
      toast("Erreur", { description: err.message, className: "destructive" });
    } finally {
      setDeleteTarget(null);
    }
  }

  // ── Field change helper ───────────────────────────────────────────────────

  function setField(key: keyof typeof form, val: any) {
    setForm((prev) => ({ ...prev, [key]: val }));
  }

  // ─────────────────────────────────────────────────────────────────────────

  if (isLoading) return <PageLoader rows={5} columns={8} />;
  if (error)     return <ErrorState message={(error as Error).message} onRetry={refetch} />;

  const matiereValues = Array.from(new Set(items.map((m) => m.matiere).filter(Boolean)));

  return (
    <div className="p-6 space-y-6">
      {/* ── Header ─────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
            <Layers size={20} />
          </div>
          <div>
            <h1 className="text-xl font-bold text-foreground">Matières premières</h1>
            <p className="text-xs text-muted-foreground">{items.length} matière{items.length !== 1 ? "s" : ""} enregistrée{items.length !== 1 ? "s" : ""}</p>
          </div>
        </div>
        <Button onClick={openCreate} className="gap-1.5">
          <Plus size={16} /> Nouvelle matière
        </Button>
      </div>

      {/* ── Filters ────────────────────────────────────────────────── */}
      <div className="card flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Rechercher…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
          {search && (
            <button onClick={() => setSearch("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
              <X size={14} />
            </button>
          )}
        </div>
        <Select value={filterMatiere} onValueChange={setFilterMatiere}>
          <SelectTrigger className="w-44">
            <SelectValue placeholder="Toutes matières" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="tous">Toutes matières</SelectItem>
            {matiereValues.map((v) => (
              <SelectItem key={v} value={v}>{v}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* ── Table ──────────────────────────────────────────────────── */}
      <div className="card overflow-x-auto p-0">
        <table className="data-table">
          <thead>
            <tr>
              <th>Image</th>
              <th>Référence</th>
              <th>Désignation</th>
              <th>Matière</th>
              <th>Unité</th>
              <th>Dimensions</th>
              <th>Stock</th>
              <th>Prix achat</th>
              <th className="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <EmptyRow
                colSpan={9}
                message={search || filterMatiere !== "tous" ? "Aucun résultat" : "Aucune matière première enregistrée"}
              />
            ) : (
              filtered.map((m) => (
                <tr key={m.id}>
                  <td>
                    {m.imageUrl ? (
                      <img
                        src={m.imageUrl}
                        alt={m.designation}
                        className="w-10 h-10 rounded-lg object-cover border border-border"
                        onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-lg bg-muted flex items-center justify-center text-muted-foreground">
                        <Package2 size={16} />
                      </div>
                    )}
                  </td>
                  <td>
                    <span className="font-mono text-xs bg-muted px-1.5 py-0.5 rounded">{m.reference}</span>
                  </td>
                  <td className="font-medium">{m.designation}</td>
                  <td>
                    {m.matiere ? (
                      <span className="badge-info">{m.matiere}</span>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </td>
                  <td>{m.unite}</td>
                  <td className="text-muted-foreground text-xs">{m.dimensions ?? "—"}</td>
                  <td>{stockBadge(m.stockTotal)}</td>
                  <td className="font-medium">
                    {Number(m.prixAchat).toLocaleString("fr-MA", { style: "currency", currency: "MAD" })}
                  </td>
                  <td>
                    <div className="flex items-center justify-end gap-1">
                      <button
                        onClick={() => navigate(`/stock/matieres/${m.id}`)}
                        className="p-1.5 rounded-md hover:bg-primary/10 text-muted-foreground hover:text-primary transition-colors"
                        title="Voir la fiche"
                      >
                        <ExternalLink size={14} />
                      </button>
                      <button
                        onClick={() => openEdit(m)}
                        className="p-1.5 rounded-md hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                        title="Modifier"
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        onClick={() => setDeleteTarget(m)}
                        className="p-1.5 rounded-md hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
                        title="Supprimer"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* ── Create / Edit Dialog ────────────────────────────────────── */}
      <Dialog open={dialogOpen} onOpenChange={(o) => !submitting && setDialogOpen(o)}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Layers size={18} className="text-primary" />
              {editItem ? "Modifier la matière première" : "Nouvelle matière première"}
            </DialogTitle>
          </DialogHeader>

          <Tabs value={activeTab} onValueChange={setActiveTab} className="mt-2">
            <TabsList className="w-full">
              <TabsTrigger value="infos" className="flex-1">Informations</TabsTrigger>
              {editItem && (
                <TabsTrigger value="variantes" className="flex-1">Variantes</TabsTrigger>
              )}
            </TabsList>

            {/* ── Tab: Infos ─────────────────────────────────────────── */}
            <TabsContent value="infos" className="mt-4">
              <form onSubmit={handleSubmit} className="space-y-4">
                {/* Auto-generated preview */}
                <div className="grid grid-cols-2 gap-3 p-3 bg-muted/50 rounded-lg border border-dashed border-border">
                  <div>
                    <Label className="text-xs text-muted-foreground mb-1 block">
                      Référence {genLoading && <span className="text-primary animate-pulse">(génération…)</span>}
                    </Label>
                    <Input
                      value={form.reference}
                      onChange={(e) => setField("reference", e.target.value)}
                      placeholder="Auto-générée"
                      className="font-mono text-sm"
                    />
                  </div>
                  <div>
                    <Label className="text-xs text-muted-foreground mb-1 block">Désignation</Label>
                    <Input
                      value={form.designation}
                      onChange={(e) => setField("designation", e.target.value)}
                      placeholder="Auto-générée"
                    />
                  </div>
                </div>

                {/* Row 1: Matière + Unité */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label>Matière *</Label>
                    <div className="relative">
                      <Input
                        list="matiere-list"
                        value={form.matiere}
                        onChange={(e) => setField("matiere", e.target.value)}
                        placeholder="Ex: Acier, Aluminium…"
                        required
                      />
                      <datalist id="matiere-list">
                        {matiereOptions.map((o) => (
                          <option key={o.id} value={o.valeur} />
                        ))}
                      </datalist>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Unité *</Label>
                    <Select value={form.unite} onValueChange={(v) => setField("unite", v)}>
                      <SelectTrigger>
                        <SelectValue placeholder="Sélectionner…" />
                      </SelectTrigger>
                      <SelectContent>
                        {uniteOptions.map((o) => (
                          <SelectItem key={o.id} value={o.valeur}>{o.valeur} ({o.code})</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {/* Row 2: Dimensions + Marque */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label>Dimensions</Label>
                    <Input
                      value={form.dimensions}
                      onChange={(e) => setField("dimensions", e.target.value)}
                      placeholder="Ex: 2000x1000x3mm"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Marque</Label>
                    <Input
                      value={form.marque}
                      onChange={(e) => setField("marque", e.target.value)}
                      placeholder="Ex: ArcelorMittal"
                    />
                  </div>
                </div>

                {/* Row 3: Couleur + Finition */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label>Couleur</Label>
                    <Select value={form.couleur || "__none__"} onValueChange={(v) => setField("couleur", v === "__none__" ? "" : v)}>
                      <SelectTrigger>
                        <SelectValue placeholder="Aucune" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__none__">Aucune</SelectItem>
                        {couleurOptions.map((o) => (
                          <SelectItem key={o.id} value={o.valeur}>{o.valeur}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Finition</Label>
                    <Select value={form.finition || "__none__"} onValueChange={(v) => setField("finition", v === "__none__" ? "" : v)}>
                      <SelectTrigger>
                        <SelectValue placeholder="Aucune" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__none__">Aucune</SelectItem>
                        {finitionOptions.map((o) => (
                          <SelectItem key={o.id} value={o.valeur}>{o.valeur}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {/* Row 4: Conditionnement */}
                <div className="space-y-1.5">
                  <Label>Conditionnement</Label>
                  <Input
                    value={form.conditionnement}
                    onChange={(e) => setField("conditionnement", e.target.value)}
                    placeholder="Ex: Rouleau 25kg, Barre 6m…"
                  />
                </div>

                {/* Row 5: Prix achat + Prix vente + TVA */}
                <div className="grid grid-cols-3 gap-3">
                  <div className="space-y-1.5">
                    <Label>Prix achat HT (MAD) *</Label>
                    <Input
                      type="number"
                      min={0}
                      step={0.01}
                      value={form.prixAchat}
                      onChange={(e) => setField("prixAchat", e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Prix vente HT (MAD)</Label>
                    <Input
                      type="number"
                      min={0}
                      step={0.01}
                      value={form.prixVente}
                      onChange={(e) => setField("prixVente", e.target.value)}
                      placeholder="Optionnel"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>TVA (%)</Label>
                    <Input
                      type="number"
                      min={0}
                      max={100}
                      step={0.01}
                      value={form.tva}
                      onChange={(e) => setField("tva", Number(e.target.value))}
                    />
                  </div>
                </div>

                {/* Image URL */}
                <div className="space-y-1.5">
                  <Label>URL Image</Label>
                  <Input
                    value={form.imageUrl}
                    onChange={(e) => setField("imageUrl", e.target.value)}
                    placeholder="https://…"
                  />
                  {form.imageUrl && (
                    <div className="mt-1.5">
                      <img
                        src={form.imageUrl}
                        alt="preview"
                        className="w-16 h-16 rounded-lg object-cover border border-border"
                        onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
                      />
                    </div>
                  )}
                </div>

                {/* Notes */}
                <div className="space-y-1.5">
                  <Label>Notes</Label>
                  <Textarea
                    value={form.notes}
                    onChange={(e) => setField("notes", e.target.value)}
                    rows={3}
                    placeholder="Informations complémentaires…"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <Button type="button" variant="outline" onClick={() => setDialogOpen(false)} disabled={submitting}>
                    Annuler
                  </Button>
                  <Button type="submit" disabled={submitting}>
                    {submitting ? "Enregistrement…" : editItem ? "Mettre à jour" : "Créer la matière"}
                  </Button>
                </div>
              </form>
            </TabsContent>

            {/* ── Tab: Variantes ──────────────────────────────────────── */}
            {editItem && (
              <TabsContent value="variantes" className="mt-4">
                <VariantesTab
                  matiereId={editItem.id}
                  fournisseurs={fournisseurs}
                  onInvalidate={() => queryClient.invalidateQueries({ queryKey: ["matieres"] })}
                />
              </TabsContent>
            )}
          </Tabs>
        </DialogContent>
      </Dialog>

      {/* ── Delete Confirmation ─────────────────────────────────────── */}
      <AlertDialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle size={18} /> Supprimer la matière ?
            </AlertDialogTitle>
            <AlertDialogDescription>
              La matière <strong>{deleteTarget?.designation || deleteTarget?.reference}</strong> sera définitivement supprimée.
              Cette action est irréversible.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive hover:bg-destructive/90">
              Supprimer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

// ─── Variantes sub-component ──────────────────────────────────────────────────

interface VariantesTabProps {
  matiereId:    string;
  fournisseurs: Fournisseur[];
  onInvalidate: () => void;
}

function VariantesTab({ matiereId, fournisseurs, onInvalidate }: VariantesTabProps) {
  const queryClient = useQueryClient();

  const [showAddForm, setShowAddForm]     = useState(false);
  const [deleteVariant, setDeleteVariant] = useState<MatiereVariante | null>(null);
  const [varForm, setVarForm] = useState({ marque: "", fournisseurId: "", prixAchat: 0 });
  const [varSubmitting, setVarSubmitting] = useState(false);

  const {
    data: variantes = [],
    isLoading,
    error,
    refetch,
  } = useQuery<MatiereVariante[]>({
    queryKey: ["matieres-variantes", matiereId],
    queryFn:  () => apiGet<MatiereVariante[]>(`/api/matieres/${matiereId}/variantes`),
    enabled:  !!matiereId,
  });

  async function handleAddVariant(e: React.FormEvent) {
    e.preventDefault();
    if (!varForm.prixAchat || Number(varForm.prixAchat) <= 0) {
      toast("Erreur", { description: "Prix achat requis.", className: "destructive" });
      return;
    }
    setVarSubmitting(true);
    try {
      await apiPost(`/api/matieres/${matiereId}/variantes`, {
        marque:        varForm.marque || undefined,
        fournisseurId: varForm.fournisseurId || undefined,
        prixAchat:     Number(varForm.prixAchat),
      });
      toast("Variante ajoutée");
      queryClient.invalidateQueries({ queryKey: ["matieres-variantes", matiereId] });
      onInvalidate();
      setVarForm({ marque: "", fournisseurId: "", prixAchat: 0 });
      setShowAddForm(false);
    } catch (err: any) {
      toast("Erreur", { description: err.message, className: "destructive" });
    } finally {
      setVarSubmitting(false);
    }
  }

  async function handleDeleteVariant() {
    if (!deleteVariant) return;
    try {
      await apiDelete(`/api/matieres/variantes/${deleteVariant.id}`);
      toast("Variante supprimée");
      queryClient.invalidateQueries({ queryKey: ["matieres-variantes", matiereId] });
      onInvalidate();
    } catch (err: any) {
      toast("Erreur", { description: err.message, className: "destructive" });
    } finally {
      setDeleteVariant(null);
    }
  }

  if (isLoading) return <PageLoader />;
  if (error)     return <ErrorState message={(error as Error).message} onRetry={refetch} compact />;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">{variantes.length} variante{variantes.length !== 1 ? "s" : ""}</p>
        <Button size="sm" variant="outline" onClick={() => setShowAddForm(!showAddForm)} className="gap-1.5">
          <Plus size={14} /> Ajouter une variante
        </Button>
      </div>

      {showAddForm && (
        <form onSubmit={handleAddVariant} className="border border-border rounded-lg p-4 bg-muted/30 space-y-3">
          <p className="text-sm font-medium">Nouvelle variante</p>
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Marque</Label>
              <Input
                value={varForm.marque}
                onChange={(e) => setVarForm((p) => ({ ...p, marque: e.target.value }))}
                placeholder="Ex: ArcelorMittal"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Fournisseur</Label>
              <Select
                value={varForm.fournisseurId || "__none__"}
                onValueChange={(v) => setVarForm((p) => ({ ...p, fournisseurId: v === "__none__" ? "" : v }))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Sélectionner…" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">Aucun</SelectItem>
                  {fournisseurs.map((f) => (
                    <SelectItem key={f.id} value={f.id}>{f.nom}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Prix achat *</Label>
              <Input
                type="number"
                min={0}
                step={0.01}
                value={varForm.prixAchat}
                onChange={(e) => setVarForm((p) => ({ ...p, prixAchat: Number(e.target.value) }))}
                required
              />
            </div>
          </div>
          <div className="flex gap-2 justify-end">
            <Button type="button" variant="ghost" size="sm" onClick={() => setShowAddForm(false)}>
              Annuler
            </Button>
            <Button type="submit" size="sm" disabled={varSubmitting}>
              {varSubmitting ? "Ajout…" : "Ajouter"}
            </Button>
          </div>
        </form>
      )}

      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="data-table">
          <thead>
            <tr>
              <th>Marque</th>
              <th>Fournisseur</th>
              <th>Prix achat</th>
              <th>Référence</th>
              <th>Stock</th>
              <th className="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {variantes.length === 0 ? (
              <EmptyRow colSpan={6} message="Aucune variante" />
            ) : (
              variantes.map((v) => (
                <tr key={v.id}>
                  <td>{v.marque ?? "—"}</td>
                  <td>{v.fournisseur?.nom ?? <span className="text-muted-foreground">—</span>}</td>
                  <td className="font-medium">
                    {Number(v.prixAchat).toLocaleString("fr-MA", { style: "currency", currency: "MAD" })}
                  </td>
                  <td>
                    {v.reference
                      ? <span className="font-mono text-xs bg-muted px-1.5 py-0.5 rounded">{v.reference}</span>
                      : <span className="text-muted-foreground">—</span>
                    }
                  </td>
                  <td>{stockBadge(v.stockTotal)}</td>
                  <td>
                    <div className="flex items-center justify-end">
                      <button
                        onClick={() => setDeleteVariant(v)}
                        className="p-1.5 rounded-md hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
                        title="Supprimer"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <AlertDialog open={!!deleteVariant} onOpenChange={(o) => !o && setDeleteVariant(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle size={18} /> Supprimer la variante ?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Cette variante sera définitivement supprimée.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteVariant} className="bg-destructive hover:bg-destructive/90">
              Supprimer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
