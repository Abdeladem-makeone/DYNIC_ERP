import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  CheckSquare, Plus, Pencil, X, LayoutList, Columns, Search,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { apiGet, apiPost, apiPut } from "@/lib/api";

// ─── Types ────────────────────────────────────────────────────────────────────

type Tache = {
  id: string;
  projetId: string;
  employeId?: string | null;
  nom: string;
  description?: string | null;
  statut: string;
  priorite: string;
  deadline?: string | null;
  estimee?: number | null;
  projet: { id: string; nom: string; numero: string };
  employe?: { id: string; nom: string; prenom: string } | null;
};

type Projet  = { id: string; nom: string; numero: string };
type Employe = { id: string; nom: string; prenom: string };

type TacheForm = {
  id?: string;
  projetId: string;
  employeId: string;
  nom: string;
  description: string;
  statut: string;
  priorite: string;
  deadline: string;
  estimee: string;
};

// ─── Constants ────────────────────────────────────────────────────────────────

const STATUT_LABELS: Record<string, string> = {
  A_FAIRE: "À faire", EN_COURS: "En cours", EN_REVUE: "En revue", TERMINEE: "Terminée", ANNULEE: "Annulée",
};
const STATUT_COLORS: Record<string, string> = {
  A_FAIRE:  "bg-slate-100 text-slate-600",
  EN_COURS: "bg-amber-100 text-amber-700",
  EN_REVUE: "bg-purple-100 text-purple-700",
  TERMINEE: "bg-green-100 text-green-700",
  ANNULEE:  "bg-gray-100 text-gray-400",
};
const PRIORITE_COLORS: Record<string, string> = {
  FAIBLE:   "bg-slate-100 text-slate-500",
  NORMALE:  "bg-slate-100 text-slate-600",
  HAUTE:    "bg-orange-100 text-orange-700",
  URGENTE:  "bg-red-100 text-red-700",
};

const PRIORITE_LABELS: Record<string, string> = {
  FAIBLE:  "Faible",
  NORMALE: "Normale",
  HAUTE:   "Haute",
  URGENTE: "Urgente",
};

const KANBAN_COLS = [
  { statut: "A_FAIRE",  label: "À faire",   bg: "bg-slate-50",  border: "border-t-slate-400" },
  { statut: "EN_COURS", label: "En cours",  bg: "bg-amber-50/30", border: "border-t-amber-400" },
  { statut: "EN_REVUE", label: "En revue",  bg: "bg-purple-50/30", border: "border-t-purple-400" },
  { statut: "TERMINEE", label: "Terminée",  bg: "bg-green-50/30", border: "border-t-green-400" },
];

const EMPTY_FORM: TacheForm = {
  projetId: "", employeId: "", nom: "", description: "",
  statut: "A_FAIRE", priorite: "NORMALE", deadline: "", estimee: "",
};

// ─── Main Component ───────────────────────────────────────────────────────────

export default function TachesPage() {
  const queryClient = useQueryClient();
  const [viewMode, setViewMode] = useState<"kanban" | "list">("kanban");
  const [showForm, setShowForm] = useState(false);
  const [form, setForm]         = useState<TacheForm>(EMPTY_FORM);
  const [search, setSearch]     = useState("");
  const [filterStatut, setFilterStatut]   = useState("");
  const [filterProjetId, setFilterProjetId] = useState("");

  // ── Data ──────────────────────────────────────────────────────────────────
  const { data: tachesData, isLoading } = useQuery<{ items: Tache[] }>({
    queryKey: ["taches"],
    queryFn: () => apiGet("/api/taches?limit=200"),
  });
  const { data: projetsData } = useQuery<{ items: Projet[] }>({
    queryKey: ["projets-list"],
    queryFn: () => apiGet("/api/projets?limit=100"),
  });
  const { data: employesData } = useQuery<{ items: Employe[] }>({
    queryKey: ["employes-list"],
    queryFn: () => apiGet("/api/employes?limit=200"),
  });

  const taches  = tachesData?.items ?? [];
  const projets = projetsData?.items ?? [];
  const employes = employesData?.items ?? [];

  // ── Mutations ─────────────────────────────────────────────────────────────
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["taches"] });

  const createMut = useMutation({
    mutationFn: (data: Omit<TacheForm, "id">) => {
      const body: Record<string, unknown> = {
        projetId: data.projetId,
        nom: data.nom,
        statut: data.statut,
        priorite: data.priorite,
      };
      if (data.employeId) body.employeId = data.employeId;
      if (data.description) body.description = data.description;
      if (data.deadline) body.deadline = data.deadline;
      if (data.estimee) body.estimee = parseFloat(data.estimee);
      return apiPost("/api/taches", body);
    },
    onSuccess: () => { toast.success("Tâche créée"); invalidate(); setShowForm(false); },
    onError: (e: Error) => toast.error(e.message),
  });

  const updateMut = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<TacheForm> }) => {
      const body: Record<string, unknown> = {};
      if (data.nom)       body.nom        = data.nom;
      if (data.statut)    body.statut     = data.statut;
      if (data.priorite)  body.priorite   = data.priorite;
      if (data.projetId)  body.projetId   = data.projetId;
      if (data.employeId !== undefined) body.employeId = data.employeId || null;
      if (data.description !== undefined) body.description = data.description;
      if (data.deadline !== undefined) body.deadline = data.deadline || null;
      if (data.estimee !== undefined) body.estimee = data.estimee ? parseFloat(data.estimee) : null;
      return apiPut(`/api/taches/${id}`, body);
    },
    onSuccess: () => { toast.success("Tâche mise à jour"); invalidate(); setShowForm(false); },
    onError: (e: Error) => toast.error(e.message),
  });

  const quickStatus = (id: string, statut: string) => {
    updateMut.mutate({ id, data: { statut } });
  };

  // ── Helpers ───────────────────────────────────────────────────────────────
  const set = <K extends keyof TacheForm>(k: K, v: TacheForm[K]) =>
    setForm(f => ({ ...f, [k]: v }));

  const openForm = (t?: Tache) => {
    if (t) {
      setForm({
        id: t.id, projetId: t.projetId, employeId: t.employeId ?? "",
        nom: t.nom, description: t.description ?? "",
        statut: t.statut, priorite: t.priorite,
        deadline: t.deadline ? new Date(t.deadline).toISOString().slice(0, 10) : "",
        estimee: t.estimee != null ? String(t.estimee) : "",
      });
    } else {
      setForm({ ...EMPTY_FORM, projetId: projets[0]?.id ?? "" });
    }
    setShowForm(true);
  };

  const handleSave = () => {
    if (!form.nom.trim())  { toast.error("Nom de tâche requis"); return; }
    if (!form.projetId)    { toast.error("Projet requis"); return; }
    if (form.id) {
      updateMut.mutate({ id: form.id, data: form });
    } else {
      createMut.mutate(form);
    }
  };

  // ── Filtered list ─────────────────────────────────────────────────────────
  const filtered = taches.filter(t => {
    if (filterStatut   && t.statut    !== filterStatut)   return false;
    if (filterProjetId && t.projetId  !== filterProjetId) return false;
    if (search) {
      const q = search.toLowerCase();
      if (!t.nom.toLowerCase().includes(q) && !t.projet.nom.toLowerCase().includes(q)) return false;
    }
    return true;
  });

  // ─── Formulaire inline ────────────────────────────────────────────────────
  const FormInline = () => (
    <div className="bg-card border rounded-xl p-5 space-y-4 shadow-sm">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold text-sm">{form.id ? "Modifier la tâche" : "Nouvelle tâche"}</h2>
        <button onClick={() => setShowForm(false)} className="text-muted-foreground hover:text-foreground">
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="sm:col-span-2">
          <Label className="text-xs">Nom *</Label>
          <Input className="mt-1" value={form.nom} onChange={e => set("nom", e.target.value)} autoFocus />
        </div>
        <div>
          <Label className="text-xs">Projet *</Label>
          <select className="mt-1 w-full border border-border rounded-md px-3 py-2 text-sm bg-background"
            value={form.projetId} onChange={e => set("projetId", e.target.value)}>
            <option value="">Sélectionner…</option>
            {projets.map(p => <option key={p.id} value={p.id}>{p.nom}</option>)}
          </select>
        </div>
        <div>
          <Label className="text-xs">Assigné à</Label>
          <select className="mt-1 w-full border border-border rounded-md px-3 py-2 text-sm bg-background"
            value={form.employeId} onChange={e => set("employeId", e.target.value)}>
            <option value="">Non assigné</option>
            {employes.map(e => <option key={e.id} value={e.id}>{e.prenom} {e.nom}</option>)}
          </select>
        </div>
        <div>
          <Label className="text-xs">Statut</Label>
          <select className="mt-1 w-full border border-border rounded-md px-3 py-2 text-sm bg-background"
            value={form.statut} onChange={e => set("statut", e.target.value)}>
            {Object.entries(STATUT_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        <div>
          <Label className="text-xs">Priorité</Label>
          <select className="mt-1 w-full border border-border rounded-md px-3 py-2 text-sm bg-background"
            value={form.priorite} onChange={e => set("priorite", e.target.value)}>
            {Object.entries(PRIORITE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        <div>
          <Label className="text-xs">Deadline</Label>
          <Input className="mt-1" type="date" value={form.deadline}
            onChange={e => set("deadline", e.target.value)} />
        </div>
        <div>
          <Label className="text-xs">Estimée (h)</Label>
          <Input className="mt-1" type="number" min={0} step={0.5} value={form.estimee}
            onChange={e => set("estimee", e.target.value)} />
        </div>
        <div className="sm:col-span-2">
          <Label className="text-xs">Description</Label>
          <Textarea className="mt-1" rows={2} value={form.description}
            onChange={e => set("description", e.target.value)} />
        </div>
      </div>
      <div className="flex justify-end gap-2 pt-1">
        <Button variant="outline" size="sm" onClick={() => setShowForm(false)}>Annuler</Button>
        <Button size="sm" onClick={handleSave} disabled={createMut.isPending || updateMut.isPending}>
          {createMut.isPending || updateMut.isPending ? "Enregistrement…" : (form.id ? "Enregistrer" : "Créer")}
        </Button>
      </div>
    </div>
  );

  // ─── Kanban view ──────────────────────────────────────────────────────────
  const KanbanView = () => (
    <div className="grid grid-cols-4 gap-4">
      {KANBAN_COLS.map(col => {
        const colTaches = filtered.filter(t => t.statut === col.statut);
        return (
          <div key={col.statut} className={`rounded-lg border-t-4 ${col.border} ${col.bg} border border-border overflow-hidden`}>
            <div className="px-3 py-2.5 font-semibold text-sm flex items-center justify-between">
              <span>{col.label}</span>
              <span className="text-xs font-normal text-muted-foreground bg-white rounded-full px-2 py-0.5 border">
                {colTaches.length}
              </span>
            </div>
            <div className="p-2 space-y-2 min-h-20">
              {colTaches.map(t => (
                <div key={t.id} className="bg-white rounded-lg border border-border p-3 space-y-2 shadow-sm">
                  <p className="text-sm font-medium leading-tight">{t.nom}</p>
                  <p className="text-xs text-muted-foreground">{t.projet.nom}</p>
                  <div className="flex items-center justify-between gap-2">
                    <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${PRIORITE_COLORS[t.priorite]}`}>
                      {PRIORITE_LABELS[t.priorite] ?? t.priorite}
                    </span>
                    {t.employe && (
                      <span className="text-[10px] text-muted-foreground truncate">
                        {t.employe.prenom} {t.employe.nom[0]}.
                      </span>
                    )}
                  </div>
                  {t.deadline && (
                    <p className="text-[10px] text-muted-foreground">
                      📅 {new Date(t.deadline).toLocaleDateString("fr-MA")}
                    </p>
                  )}
                  <div className="flex items-center gap-1.5 pt-1 border-t border-border/50">
                    <select
                      className="flex-1 text-[11px] border border-border rounded px-1.5 py-1 bg-white"
                      value={t.statut}
                      onChange={e => quickStatus(t.id, e.target.value)}
                      disabled={updateMut.isPending}>
                      {Object.entries(STATUT_LABELS).map(([k, v]) => (
                        <option key={k} value={k}>{v}</option>
                      ))}
                    </select>
                    <button className="p-1 rounded hover:bg-muted" onClick={() => openForm(t)}>
                      <Pencil className="h-3 w-3 text-muted-foreground" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );

  // ─── List view ────────────────────────────────────────────────────────────
  const ListView = () => (
    <div className="bg-white rounded-lg border border-border overflow-hidden">
      <table className="w-full text-sm">
        <thead className="bg-muted/40 border-b">
          <tr>
            <th className="text-left p-3 text-xs font-medium text-muted-foreground">Tâche</th>
            <th className="text-left p-3 text-xs font-medium text-muted-foreground">Projet</th>
            <th className="text-left p-3 text-xs font-medium text-muted-foreground">Assigné</th>
            <th className="text-left p-3 text-xs font-medium text-muted-foreground">Priorité</th>
            <th className="text-left p-3 text-xs font-medium text-muted-foreground">Statut</th>
            <th className="text-left p-3 text-xs font-medium text-muted-foreground">Deadline</th>
            <th className="text-right p-3 text-xs font-medium text-muted-foreground">Est.</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {isLoading ? (
            <tr><td colSpan={8} className="p-8 text-center text-muted-foreground">Chargement…</td></tr>
          ) : filtered.length === 0 ? (
            <tr><td colSpan={8} className="p-8 text-center text-muted-foreground">Aucune tâche trouvée</td></tr>
          ) : filtered.map(t => (
            <tr key={t.id} className="border-b last:border-0 hover:bg-muted/20">
              <td className="p-3 font-medium">{t.nom}</td>
              <td className="p-3 text-muted-foreground text-xs">{t.projet.nom}</td>
              <td className="p-3 text-xs">{t.employe ? `${t.employe.prenom} ${t.employe.nom}` : "—"}</td>
              <td className="p-3">
                <span className={`px-2 py-0.5 rounded-full text-xs ${PRIORITE_COLORS[t.priorite]}`}>
                  {PRIORITE_LABELS[t.priorite] ?? t.priorite}
                </span>
              </td>
              <td className="p-3">
                <span className={`px-2 py-0.5 rounded-full text-xs ${STATUT_COLORS[t.statut]}`}>
                  {STATUT_LABELS[t.statut]}
                </span>
              </td>
              <td className="p-3 text-xs text-muted-foreground">
                {t.deadline ? new Date(t.deadline).toLocaleDateString("fr-MA") : "—"}
              </td>
              <td className="p-3 text-right text-xs">{t.estimee != null ? `${t.estimee}h` : "—"}</td>
              <td className="p-3">
                <button className="p-1.5 rounded hover:bg-muted" onClick={() => openForm(t)}>
                  <Pencil className="h-3.5 w-3.5 text-muted-foreground" />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  // ─── Page ─────────────────────────────────────────────────────────────────
  return (
    <div className="p-6 space-y-5">
      {showForm && <FormInline />}

      {/* Header */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2">
            <CheckSquare className="h-5 w-5 text-primary" /> Tâches
          </h1>
          <p className="text-sm text-muted-foreground">
            {isLoading ? "Chargement…" : `${taches.length} tâche${taches.length !== 1 ? "s" : ""}`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center border rounded-lg overflow-hidden h-8">
            <button onClick={() => setViewMode("kanban")}
              className={`px-3 h-full text-xs font-medium transition-colors ${viewMode === "kanban" ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}>
              <Columns className="h-3.5 w-3.5" />
            </button>
            <button onClick={() => setViewMode("list")}
              className={`px-3 h-full text-xs font-medium transition-colors ${viewMode === "list" ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}>
              <LayoutList className="h-3.5 w-3.5" />
            </button>
          </div>
          <Button size="sm" onClick={() => openForm()}>
            <Plus className="h-4 w-4 mr-1" /> Nouvelle tâche
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex gap-2 flex-wrap">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <Input className="pl-8 h-8 text-sm" placeholder="Rechercher…"
            value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <select className="h-8 border border-border rounded-md px-3 text-sm bg-white"
          value={filterStatut} onChange={e => setFilterStatut(e.target.value)}>
          <option value="">Tous les statuts</option>
          {Object.entries(STATUT_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <select className="h-8 border border-border rounded-md px-3 text-sm bg-white"
          value={filterProjetId} onChange={e => setFilterProjetId(e.target.value)}>
          <option value="">Tous les projets</option>
          {projets.map(p => <option key={p.id} value={p.id}>{p.nom}</option>)}
        </select>
      </div>

      {viewMode === "kanban" ? <KanbanView /> : <ListView />}
    </div>
  );
}
