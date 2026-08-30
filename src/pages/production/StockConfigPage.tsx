import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Settings2, Plus, Pencil, Trash2, Check, X,
  AlertTriangle, RefreshCw, Loader2,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel,
  AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { PageLoader } from "@/components/PageLoader";
import { ErrorState } from "@/components/ErrorState";
import { EmptyRow } from "@/components/EmptyState";
import { toast } from "@/components/ui/sonner";
import { apiGet, apiPost, apiPut, apiDelete } from "@/lib/api";

// ─── Types ────────────────────────────────────────────────────────────────────

interface ConfigItem {
  id: string;
  type: string;
  code: string;
  valeur: string;
  ordre: number;
  _count?: number; // usage count if returned by API
}

interface ConfigGroup {
  unite:    ConfigItem[];
  couleur:  ConfigItem[];
  finition: ConfigItem[];
  marque:   ConfigItem[];
  matiere:  ConfigItem[];
  categorie: ConfigItem[];
  [key: string]: ConfigItem[];
}

// ─── Tab config ───────────────────────────────────────────────────────────────

const TAB_DEFS: { key: string; label: string }[] = [
  { key: "unite",    label: "Unités"     },
  { key: "couleur",  label: "Couleurs"   },
  { key: "finition", label: "Finitions"  },
  { key: "marque",   label: "Marques"    },
  { key: "matiere",  label: "Matières"   },
  { key: "categorie",label: "Catégories" },
];

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function StockConfigPage() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState("unite");
  const [seeding, setSeeding]     = useState(false);

  const {
    data,
    isLoading,
    error,
    refetch,
  } = useQuery<ConfigGroup>({
    queryKey: ["stock-config-all"],
    queryFn:  () => apiGet<ConfigGroup>("/api/stock-config"),
  });

  async function handleSeed() {
    setSeeding(true);
    try {
      await apiPost("/api/stock-config/seed", {});
      toast("Valeurs par défaut initialisées");
      queryClient.invalidateQueries({ queryKey: ["stock-config-all"] });
      // Also invalidate individual type queries used by other pages
      queryClient.invalidateQueries({ queryKey: ["stock-config"] });
    } catch (err: any) {
      toast("Erreur", { description: err.message, className: "destructive" });
    } finally {
      setSeeding(false);
    }
  }

  if (isLoading) return <PageLoader rows={4} columns={4} />;
  if (error)     return <ErrorState message={(error as Error).message} onRetry={refetch} />;

  const groups: ConfigGroup = data ?? {
    unite: [], couleur: [], finition: [], marque: [], matiere: [], categorie: [],
  };

  const totalItems = Object.values(groups).reduce((sum, arr) => sum + arr.length, 0);

  return (
    <div className="p-6 space-y-6">
      {/* ── Header ─────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
            <Settings2 size={20} />
          </div>
          <div>
            <h1 className="text-xl font-bold text-foreground">Configuration stock</h1>
            <p className="text-xs text-muted-foreground">{totalItems} valeur{totalItems !== 1 ? "s" : ""} configurée{totalItems !== 1 ? "s" : ""}</p>
          </div>
        </div>
        <Button
          variant="outline"
          onClick={handleSeed}
          disabled={seeding}
          className="gap-1.5"
        >
          {seeding ? <Loader2 size={15} className="animate-spin" /> : <RefreshCw size={15} />}
          Initialiser valeurs par défaut
        </Button>
      </div>

      {/* ── Tabs ───────────────────────────────────────────────────── */}
      <div className="card p-0 overflow-hidden">
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <div className="border-b border-border px-4 pt-2">
            <TabsList className="bg-transparent h-auto gap-0 p-0">
              {TAB_DEFS.map((t) => {
                const count = groups[t.key]?.length ?? 0;
                return (
                  <TabsTrigger
                    key={t.key}
                    value={t.key}
                    className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:shadow-none pb-2 px-4 text-sm"
                  >
                    {t.label}
                    <span className="ml-1.5 px-1.5 py-0.5 text-xs rounded-full bg-muted text-muted-foreground">
                      {count}
                    </span>
                  </TabsTrigger>
                );
              })}
            </TabsList>
          </div>

          {TAB_DEFS.map((t) => (
            <TabsContent key={t.key} value={t.key} className="m-0 p-0 focus-visible:ring-0">
              <ConfigTabContent
                type={t.key}
                label={t.label}
                items={groups[t.key] ?? []}
                onMutated={() => {
                  queryClient.invalidateQueries({ queryKey: ["stock-config-all"] });
                  queryClient.invalidateQueries({ queryKey: ["stock-config", t.key] });
                  queryClient.invalidateQueries({ queryKey: ["stock-config"] });
                }}
              />
            </TabsContent>
          ))}
        </Tabs>
      </div>
    </div>
  );
}

// ─── ConfigTabContent ─────────────────────────────────────────────────────────

interface ConfigTabContentProps {
  type:      string;
  label:     string;
  items:     ConfigItem[];
  onMutated: () => void;
}

function ConfigTabContent({ type, label, items, onMutated }: ConfigTabContentProps) {
  const [editId, setEditId]           = useState<string | null>(null);
  const [editValues, setEditValues]   = useState<{ code: string; valeur: string; ordre: string }>({ code: "", valeur: "", ordre: "" });
  const [deleteTarget, setDeleteTarget] = useState<ConfigItem | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [addForm, setAddForm]         = useState({ code: "", valeur: "", ordre: "" });
  const [saving, setSaving]           = useState(false);
  const [adding, setAdding]           = useState(false);
  const [deleting, setDeleting]       = useState(false);

  // ── Sort by ordre then valeur ─────────────────────────────────────────────

  const sorted = [...items].sort((a, b) => {
    if (a.ordre !== b.ordre) return a.ordre - b.ordre;
    return a.valeur.localeCompare(b.valeur);
  });

  // ── Edit ──────────────────────────────────────────────────────────────────

  function startEdit(item: ConfigItem) {
    setEditId(item.id);
    setEditValues({ code: item.code, valeur: item.valeur, ordre: String(item.ordre) });
  }

  function cancelEdit() {
    setEditId(null);
  }

  async function saveEdit(id: string) {
    if (!editValues.valeur.trim()) {
      toast("Erreur", { description: "La valeur est requise.", className: "destructive" });
      return;
    }
    setSaving(true);
    try {
      await apiPut(`/api/stock-config/${id}`, {
        code:  editValues.code.trim() || undefined,
        valeur: editValues.valeur.trim(),
        ordre: editValues.ordre !== "" ? Number(editValues.ordre) : undefined,
      });
      toast("Modifié");
      onMutated();
      setEditId(null);
    } catch (err: any) {
      toast("Erreur", { description: err.message, className: "destructive" });
    } finally {
      setSaving(false);
    }
  }

  // ── Add ───────────────────────────────────────────────────────────────────

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!addForm.valeur.trim()) {
      toast("Erreur", { description: "La valeur est requise.", className: "destructive" });
      return;
    }
    setAdding(true);
    try {
      await apiPost("/api/stock-config", {
        type,
        code:  addForm.code.trim() || undefined,
        valeur: addForm.valeur.trim(),
        ordre: addForm.ordre !== "" ? Number(addForm.ordre) : undefined,
      });
      toast(`${label.replace(/s$/, "")} ajouté${label.endsWith("s") ? "" : "e"}`);
      onMutated();
      setAddForm({ code: "", valeur: "", ordre: "" });
      setShowAddForm(false);
    } catch (err: any) {
      toast("Erreur", { description: err.message, className: "destructive" });
    } finally {
      setAdding(false);
    }
  }

  // ── Delete ────────────────────────────────────────────────────────────────

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiDelete(`/api/stock-config/${deleteTarget.id}`);
      toast("Valeur supprimée");
      onMutated();
    } catch (err: any) {
      toast("Erreur", { description: err.message, className: "destructive" });
    } finally {
      setDeleting(false);
      setDeleteTarget(null);
    }
  }

  return (
    <div>
      {/* Table */}
      <table className="data-table">
        <thead>
          <tr>
            <th className="w-28">Code</th>
            <th>Valeur</th>
            <th className="w-20">Ordre</th>
            <th className="text-right w-28">Actions</th>
          </tr>
        </thead>
        <tbody>
          {sorted.length === 0 ? (
            <EmptyRow colSpan={4} message={`Aucune valeur pour « ${label} »`} />
          ) : (
            sorted.map((item) =>
              editId === item.id ? (
                // ── Edit row ──────────────────────────────────────────────
                <tr key={item.id} className="bg-primary/5">
                  <td>
                    <Input
                      value={editValues.code}
                      onChange={(e) => setEditValues((p) => ({ ...p, code: e.target.value }))}
                      placeholder="ABR"
                      className="h-8 text-xs font-mono"
                    />
                  </td>
                  <td>
                    <Input
                      value={editValues.valeur}
                      onChange={(e) => setEditValues((p) => ({ ...p, valeur: e.target.value }))}
                      placeholder="Valeur"
                      className="h-8 text-sm"
                      autoFocus
                    />
                  </td>
                  <td>
                    <Input
                      type="number"
                      value={editValues.ordre}
                      onChange={(e) => setEditValues((p) => ({ ...p, ordre: e.target.value }))}
                      placeholder="0"
                      className="h-8 text-xs w-16"
                    />
                  </td>
                  <td>
                    <div className="flex items-center justify-end gap-1">
                      <button
                        onClick={() => saveEdit(item.id)}
                        disabled={saving}
                        className="p-1.5 rounded-md bg-primary/10 text-primary hover:bg-primary/20 transition-colors"
                        title="Enregistrer"
                      >
                        {saving ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
                      </button>
                      <button
                        onClick={cancelEdit}
                        className="p-1.5 rounded-md hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                        title="Annuler"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ) : (
                // ── Normal row ────────────────────────────────────────────
                <tr key={item.id}>
                  <td>
                    <span className="font-mono text-xs bg-muted px-1.5 py-0.5 rounded text-muted-foreground">
                      {item.code || "—"}
                    </span>
                  </td>
                  <td className="font-medium">{item.valeur}</td>
                  <td className="text-muted-foreground text-xs">{item.ordre}</td>
                  <td>
                    <div className="flex items-center justify-end gap-1">
                      <button
                        onClick={() => startEdit(item)}
                        className="p-1.5 rounded-md hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                        title="Modifier"
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        onClick={() => setDeleteTarget(item)}
                        className="p-1.5 rounded-md hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
                        title="Supprimer"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              )
            )
          )}
        </tbody>
      </table>

      {/* ── Add form ──────────────────────────────────────────────── */}
      <div className="border-t border-border">
        {showAddForm ? (
          <form onSubmit={handleAdd} className="p-4 bg-muted/30">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3">
              Ajouter une valeur
            </p>
            <div className="flex gap-3 items-end flex-wrap">
              <div className="space-y-1.5 w-28">
                <Label className="text-xs">Code (abrév.)</Label>
                <Input
                  value={addForm.code}
                  onChange={(e) => setAddForm((p) => ({ ...p, code: e.target.value }))}
                  placeholder="Ex: KG"
                  className="font-mono text-sm h-9"
                />
              </div>
              <div className="space-y-1.5 flex-1 min-w-[160px]">
                <Label className="text-xs">Valeur *</Label>
                <Input
                  value={addForm.valeur}
                  onChange={(e) => setAddForm((p) => ({ ...p, valeur: e.target.value }))}
                  placeholder={`Nom de la ${label.replace(/s$/, "").toLowerCase()}`}
                  className="h-9"
                  autoFocus
                  required
                />
              </div>
              <div className="space-y-1.5 w-20">
                <Label className="text-xs">Ordre</Label>
                <Input
                  type="number"
                  value={addForm.ordre}
                  onChange={(e) => setAddForm((p) => ({ ...p, ordre: e.target.value }))}
                  placeholder="0"
                  className="h-9"
                />
              </div>
              <div className="flex gap-2 pb-0.5">
                <Button type="submit" size="sm" disabled={adding} className="h-9">
                  {adding ? <Loader2 size={14} className="animate-spin mr-1" /> : null}
                  Ajouter
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-9"
                  onClick={() => { setShowAddForm(false); setAddForm({ code: "", valeur: "", ordre: "" }); }}
                >
                  Annuler
                </Button>
              </div>
            </div>
          </form>
        ) : (
          <div className="p-3">
            <button
              onClick={() => setShowAddForm(true)}
              className="flex items-center gap-2 text-sm text-muted-foreground hover:text-primary transition-colors px-2 py-1.5 rounded-md hover:bg-primary/5 w-full"
            >
              <Plus size={15} />
              Ajouter une valeur à « {label} »
            </button>
          </div>
        )}
      </div>

      {/* ── Delete confirmation ────────────────────────────────────── */}
      <AlertDialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle size={18} /> Supprimer cette valeur ?
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2">
                <p>
                  La valeur <strong>{deleteTarget?.valeur}</strong> sera supprimée de la liste{" "}
                  <em>{label}</em>.
                </p>
                {deleteTarget?._count !== undefined && deleteTarget._count > 0 && (
                  <div className="flex items-start gap-2 bg-warning/10 border border-warning/30 text-warning rounded-md px-3 py-2 text-sm">
                    <AlertTriangle size={15} className="mt-0.5 shrink-0" />
                    <span>
                      Attention : cette valeur est utilisée par{" "}
                      <strong>{deleteTarget._count} élément{deleteTarget._count > 1 ? "s" : ""}</strong>.
                      La suppression est autorisée mais peut créer des incohérences.
                    </span>
                  </div>
                )}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              disabled={deleting}
              className="bg-destructive hover:bg-destructive/90"
            >
              {deleting ? "Suppression…" : "Supprimer"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
