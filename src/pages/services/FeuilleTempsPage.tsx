import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Clock, Plus, Trash2, X, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { apiGet, apiPost, apiFetch } from "@/lib/api";

// ─── Types ────────────────────────────────────────────────────────────────────

type TempsEntry = {
  id: string;
  tacheId: string;
  employeId: string;
  heures: number;
  date: string;
  notes?: string | null;
  employe: { id: string; nom: string; prenom: string; salaireHoraire: number };
  tache: {
    id: string;
    nom: string;
    projet: { id: string; nom: string; numero: string };
  };
};

type Projet  = { id: string; nom: string; numero: string };
type Tache   = { id: string; nom: string; statut: string };
type Employe = { id: string; nom: string; prenom: string; salaireHoraire: number };

type TempsForm = {
  employeId: string;
  projetId: string;
  tacheId: string;
  heures: number;
  date: string;
  notes: string;
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

const fmt = (n: number) =>
  new Intl.NumberFormat("fr-MA", { maximumFractionDigits: 0 }).format(n) + " MAD";

const today = new Date().toISOString().slice(0, 10);

const EMPTY_FORM: TempsForm = {
  employeId: "", projetId: "", tacheId: "",
  heures: 1, date: today, notes: "",
};

// ─── Main Component ───────────────────────────────────────────────────────────

export default function FeuilleTempsPage() {
  const queryClient = useQueryClient();
  const [showForm, setShowForm]         = useState(false);
  const [form, setForm]                 = useState<TempsForm>(EMPTY_FORM);
  const [search, setSearch]             = useState("");
  const [filterEmployeId, setFilterEmployeId] = useState("");
  const [filterProjetId, setFilterProjetId]   = useState("");
  const [filterDate, setFilterDate]           = useState("");

  // ── Data ──────────────────────────────────────────────────────────────────
  const { data: tempsData, isLoading } = useQuery<{ items: TempsEntry[] }>({
    queryKey: ["temps", filterEmployeId, filterProjetId, filterDate],
    queryFn: () => {
      const params = new URLSearchParams({ limit: "200" });
      if (filterEmployeId) params.set("employeId", filterEmployeId);
      if (filterProjetId)  params.set("projetId",  filterProjetId);
      if (filterDate)      params.set("dateDebut", filterDate), params.set("dateFin", filterDate);
      return apiGet(`/api/temps?${params}`);
    },
  });

  const { data: projetsData } = useQuery<{ items: Projet[] }>({
    queryKey: ["projets-list"],
    queryFn: () => apiGet("/api/projets?limit=100"),
  });

  const { data: employesData } = useQuery<{ items: Employe[] }>({
    queryKey: ["employes-list"],
    queryFn: () => apiGet("/api/employes?limit=200"),
  });

  // Tasks for selected project in form
  const { data: tachesData } = useQuery<{ items: Tache[] }>({
    queryKey: ["taches-form", form.projetId],
    queryFn: () => apiGet(`/api/taches?projetId=${form.projetId}&limit=100`),
    enabled: !!form.projetId,
  });

  const temps    = tempsData?.items ?? [];
  const projets  = projetsData?.items ?? [];
  const employes = employesData?.items ?? [];
  const taches   = tachesData?.items ?? [];

  // ── Mutations ─────────────────────────────────────────────────────────────
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["temps"] });

  const createMut = useMutation({
    mutationFn: (data: TempsForm) =>
      apiPost("/api/temps", {
        tacheId:   data.tacheId,
        employeId: data.employeId,
        heures:    data.heures,
        date:      data.date,
        notes:     data.notes || null,
      }),
    onSuccess: () => { toast.success("Temps ajouté"); invalidate(); setShowForm(false); },
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteMut = useMutation({
    mutationFn: async (id: string) => {
      const res = await apiFetch(`/api/temps/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Suppression échouée");
    },
    onSuccess: () => { toast.success("Entrée supprimée"); invalidate(); },
    onError: (e: Error) => toast.error(e.message),
  });

  // ── Helpers ───────────────────────────────────────────────────────────────
  const set = <K extends keyof TempsForm>(k: K, v: TempsForm[K]) =>
    setForm(f => {
      const next = { ...f, [k]: v };
      if (k === "projetId") next.tacheId = "";
      return next;
    });

  const selectedEmploye = employes.find(e => e.id === form.employeId);
  const estimatedCost   = selectedEmploye ? Number(selectedEmploye.salaireHoraire) * Number(form.heures) : 0;

  const handleSave = () => {
    if (!form.employeId) { toast.error("Employé requis"); return; }
    if (!form.tacheId)   { toast.error("Tâche requise"); return; }
    if (!form.heures || form.heures <= 0) { toast.error("Heures invalides"); return; }
    createMut.mutate(form);
  };

  // ── Filtered ──────────────────────────────────────────────────────────────
  const filtered = temps.filter(e => {
    if (search) {
      const q = search.toLowerCase();
      const name = `${e.employe.prenom} ${e.employe.nom}`.toLowerCase();
      if (!name.includes(q) && !(e.notes ?? "").toLowerCase().includes(q) &&
          !e.tache.nom.toLowerCase().includes(q)) return false;
    }
    return true;
  });

  const totalHeures = filtered.reduce((s, e) => s + Number(e.heures), 0);
  const totalCout   = filtered.reduce((s, e) => s + Number(e.heures) * Number(e.employe.salaireHoraire), 0);

  // ── Par projet (résumé) ───────────────────────────────────────────────────
  const parProjet = Object.values(
    filtered.reduce<Record<string, { nom: string; heures: number; cout: number }>>((acc, e) => {
      const pid = e.tache.projet.id;
      if (!acc[pid]) acc[pid] = { nom: e.tache.projet.nom, heures: 0, cout: 0 };
      acc[pid].heures += Number(e.heures);
      acc[pid].cout   += Number(e.heures) * Number(e.employe.salaireHoraire);
      return acc;
    }, {})
  );

  // ── Form slide-over ───────────────────────────────────────────────────────
  const FormPanel = () => (
    <>
      <div className="fixed inset-0 bg-black/30 z-40" onClick={() => setShowForm(false)} />
      <div className="fixed top-0 right-0 h-full w-full max-w-md bg-white border-l z-50 flex flex-col shadow-2xl">
        <div className="flex items-center justify-between p-5 border-b">
          <h2 className="text-lg font-bold">Saisir du temps</h2>
          <button onClick={() => setShowForm(false)} className="p-1.5 rounded hover:bg-muted">
            <X size={16} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          <div className="space-y-1">
            <Label>Employé *</Label>
            <select className="w-full border border-border rounded-md px-3 py-2 text-sm bg-white"
              value={form.employeId} onChange={e => set("employeId", e.target.value)}>
              <option value="">Sélectionner…</option>
              {employes.map(e => (
                <option key={e.id} value={e.id}>{e.prenom} {e.nom} — {e.salaireHoraire} MAD/h</option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <Label>Projet *</Label>
            <select className="w-full border border-border rounded-md px-3 py-2 text-sm bg-white"
              value={form.projetId} onChange={e => set("projetId", e.target.value)}>
              <option value="">Sélectionner…</option>
              {projets.map(p => <option key={p.id} value={p.id}>{p.nom}</option>)}
            </select>
          </div>
          {form.projetId && (
            <div className="space-y-1">
              <Label>Tâche *</Label>
              <select className="w-full border border-border rounded-md px-3 py-2 text-sm bg-white"
                value={form.tacheId} onChange={e => set("tacheId", e.target.value)}>
                <option value="">Sélectionner…</option>
                {taches.map(t => <option key={t.id} value={t.id}>{t.nom}</option>)}
              </select>
              {taches.length === 0 && (
                <p className="text-xs text-muted-foreground">Aucune tâche dans ce projet.</p>
              )}
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>Heures *</Label>
              <Input type="number" min={0.5} step={0.5} value={form.heures}
                onChange={e => set("heures", +e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Date *</Label>
              <Input type="date" value={form.date} onChange={e => set("date", e.target.value)} />
            </div>
          </div>
          <div className="space-y-1">
            <Label>Notes</Label>
            <Input value={form.notes} onChange={e => set("notes", e.target.value)}
              placeholder="Travaux effectués…" />
          </div>
          {estimatedCost > 0 && (
            <div className="rounded-lg bg-muted/50 p-3 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Coût estimé</span>
                <span className="font-bold text-amber-600">{fmt(estimatedCost)}</span>
              </div>
            </div>
          )}
        </div>
        <div className="p-5 border-t flex gap-2 justify-end">
          <Button variant="outline" onClick={() => setShowForm(false)}>Annuler</Button>
          <Button onClick={handleSave} disabled={createMut.isPending}>Ajouter</Button>
        </div>
      </div>
    </>
  );

  // ─── Page ─────────────────────────────────────────────────────────────────
  return (
    <div className="p-6 space-y-5">
      {showForm && <FormPanel />}

      {/* Header */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Clock size={22} className="text-purple-500" /> Feuille de temps
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {filtered.length} entrée{filtered.length !== 1 ? "s" : ""}
          </p>
        </div>
        <Button size="sm" className="gap-1.5" onClick={() => { setForm(EMPTY_FORM); setShowForm(true); }}>
          <Plus size={14} /> Ajouter temps
        </Button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-3 gap-4">
        <div className="rounded-xl border p-4 bg-card flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-purple-50 flex items-center justify-center">
            <Clock size={18} className="text-purple-500" />
          </div>
          <div>
            <p className="text-2xl font-bold text-purple-600">{totalHeures}h</p>
            <p className="text-xs text-muted-foreground">Heures totales</p>
          </div>
        </div>
        <div className="rounded-xl border p-4 bg-card flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-amber-50 flex items-center justify-center">
            <span className="text-amber-500 font-bold text-sm">MAD</span>
          </div>
          <div>
            <p className="text-2xl font-bold text-amber-600">{fmt(totalCout)}</p>
            <p className="text-xs text-muted-foreground">Coût MO total</p>
          </div>
        </div>
        <div className="rounded-xl border p-4 bg-card flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-blue-50 flex items-center justify-center">
            <span className="text-blue-500 font-bold text-sm">∅</span>
          </div>
          <div>
            <p className="text-2xl font-bold">
              {totalHeures > 0 ? Math.round(totalCout / totalHeures) : 0} MAD/h
            </p>
            <p className="text-xs text-muted-foreground">Taux moyen</p>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex gap-2 flex-wrap items-center">
        <div className="relative flex-1 min-w-48">
          <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input className="pl-8 h-8 text-sm" placeholder="Rechercher…"
            value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <select className="h-8 border border-border rounded-md px-3 text-sm bg-white"
          value={filterEmployeId} onChange={e => setFilterEmployeId(e.target.value)}>
          <option value="">Tous employés</option>
          {employes.map(e => <option key={e.id} value={e.id}>{e.prenom} {e.nom}</option>)}
        </select>
        <select className="h-8 border border-border rounded-md px-3 text-sm bg-white"
          value={filterProjetId} onChange={e => setFilterProjetId(e.target.value)}>
          <option value="">Tous projets</option>
          {projets.map(p => <option key={p.id} value={p.id}>{p.nom}</option>)}
        </select>
        <Input type="date" className="h-8 w-36 text-sm" value={filterDate}
          onChange={e => setFilterDate(e.target.value)} />
        {(search || filterEmployeId || filterProjetId || filterDate) && (
          <button className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1"
            onClick={() => { setSearch(""); setFilterEmployeId(""); setFilterProjetId(""); setFilterDate(""); }}>
            <X size={12} /> Réinitialiser
          </button>
        )}
      </div>

      <div className="grid grid-cols-3 gap-5">
        {/* Table */}
        <div className="col-span-2 rounded-xl border overflow-hidden bg-card">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 border-b">
              <tr>
                <th className="text-left p-3 text-xs font-medium text-muted-foreground">Date</th>
                <th className="text-left p-3 text-xs font-medium text-muted-foreground">Employé</th>
                <th className="text-left p-3 text-xs font-medium text-muted-foreground">Tâche / Projet</th>
                <th className="text-right p-3 text-xs font-medium text-muted-foreground">Heures</th>
                <th className="text-right p-3 text-xs font-medium text-muted-foreground">Coût</th>
                <th className="p-3 text-xs font-medium text-muted-foreground">Notes</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr><td colSpan={7} className="p-8 text-center text-muted-foreground">Chargement…</td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={7} className="p-8 text-center text-muted-foreground">Aucune entrée de temps</td></tr>
              ) : filtered.map(e => (
                <tr key={e.id} className="border-b last:border-0 hover:bg-muted/10">
                  <td className="p-3 text-muted-foreground text-xs">
                    {new Date(e.date).toLocaleDateString("fr-MA")}
                  </td>
                  <td className="p-3">{e.employe.prenom} {e.employe.nom}</td>
                  <td className="p-3">
                    <p className="font-medium text-xs">{e.tache.nom}</p>
                    <p className="text-xs text-muted-foreground">{e.tache.projet.nom}</p>
                  </td>
                  <td className="p-3 text-right font-medium">{e.heures}h</td>
                  <td className="p-3 text-right text-muted-foreground text-xs">
                    {fmt(e.heures * e.employe.salaireHoraire)}
                  </td>
                  <td className="p-3 text-xs text-muted-foreground max-w-xs truncate">
                    {e.notes ?? "—"}
                  </td>
                  <td className="p-3">
                    <button
                      className="p-1.5 rounded hover:bg-red-50 text-red-400"
                      onClick={() => {
                        if (confirm("Supprimer cette entrée ?")) deleteMut.mutate(e.id);
                      }}
                      disabled={deleteMut.isPending}>
                      <Trash2 size={13} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
            {filtered.length > 0 && (
              <tfoot>
                <tr className="bg-muted/30 font-semibold border-t">
                  <td colSpan={3} className="p-3 text-sm">Total</td>
                  <td className="p-3 text-right">{totalHeures}h</td>
                  <td className="p-3 text-right text-sm">{fmt(totalCout)}</td>
                  <td colSpan={2} />
                </tr>
              </tfoot>
            )}
          </table>
        </div>

        {/* Résumé par projet */}
        <div className="space-y-3">
          <h3 className="font-semibold text-sm">Résumé par projet</h3>
          {parProjet.length === 0 ? (
            <p className="text-xs text-muted-foreground">Aucune donnée</p>
          ) : parProjet.map(({ nom, heures, cout }) => (
            <div key={nom} className="rounded-lg border p-3 bg-card space-y-1">
              <p className="font-medium text-sm truncate">{nom}</p>
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>{heures}h</span>
                <span className="font-medium text-foreground">{fmt(cout)}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
