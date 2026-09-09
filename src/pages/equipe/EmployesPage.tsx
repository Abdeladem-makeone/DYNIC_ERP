import { useState } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Users, Plus, Search, Phone, Mail, Clock, TrendingUp,
  Eye, Pencil, UserX, UserCheck, X, ChevronRight,
  Briefcase, Calendar, CheckSquare, Wrench,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { apiGet, apiPost, apiPut } from "@/lib/api";

// ─── Types ────────────────────────────────────────────────────────────────────

type Role = { id: string; nom: string; description?: string };

type Employe = {
  id: string;
  nom: string;
  prenom: string;
  email: string;
  telephone?: string;
  poste?: string;
  equipe?: string;
  roleId: string;
  role: Role;
  salaireHoraire: number;
  actif: boolean;
  dateEmbauche?: string;
  _count?: { taches: number; interventions: number };
};

type EmployeDetail = Employe & {
  presences: { id: string; date: string; statut: string; heuresEffectuees?: number }[];
  taches: {
    id: string;
    titre: string;
    statut: string;
    deadline?: string;
    projet?: { id: string; nom: string };
  }[];
};

type EmployeForm = {
  id?: string;
  nom: string;
  prenom: string;
  email: string;
  telephone: string;
  poste: string;
  equipe: string;
  roleId: string;
  salaireHoraire: number;
  actif: boolean;
  dateEmbauche: string;
};

// ─── Constants ────────────────────────────────────────────────────────────────

const EQUIPES = ["Admin", "Commercial", "Studio", "Terrain"];

const EQUIPE_COLORS: Record<string, string> = {
  Admin:      "bg-slate-100 text-slate-600",
  Commercial: "bg-sky-100 text-sky-700",
  Studio:     "bg-violet-100 text-violet-700",
  Terrain:    "bg-orange-100 text-orange-700",
};

const PRESENCE_COLORS: Record<string, string> = {
  PRESENT:    "bg-green-100 text-green-700",
  ABSENT:     "bg-red-100 text-red-700",
  RETARD:     "bg-amber-100 text-amber-700",
  CONGE:      "bg-blue-100 text-blue-700",
  TELETRAVAIL:"bg-violet-100 text-violet-700",
};

const TACHE_STATUT_COLORS: Record<string, string> = {
  TERMINEE:   "bg-green-100 text-green-700",
  EN_COURS:   "bg-blue-100 text-blue-700",
  A_FAIRE:    "bg-gray-100 text-gray-600",
  EN_ATTENTE: "bg-amber-100 text-amber-700",
};

const TABS = ["Infos", "Présences", "Tâches", "Interventions"] as const;
type Tab = typeof TABS[number];

const EMPTY_FORM: EmployeForm = {
  nom: "", prenom: "", email: "", telephone: "", poste: "",
  equipe: "Terrain", roleId: "", salaireHoraire: 120,
  actif: true, dateEmbauche: "",
};

// ─── Sub-components ───────────────────────────────────────────────────────────

function StatutBadge({ actif }: { actif: boolean }) {
  return (
    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${actif ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"}`}>
      {actif ? "Actif" : "Inactif"}
    </span>
  );
}

function RoleBadge({ nom }: { nom: string }) {
  return (
    <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-primary/10 text-primary">
      {nom}
    </span>
  );
}

function KpiCard({ icon, label, value, sub }: { icon: React.ReactNode; label: string; value: string | number; sub?: string }) {
  return (
    <div className="bg-white rounded-lg border border-border p-4 flex gap-3 items-start">
      <div className="p-2 rounded-lg bg-primary/10 text-primary mt-0.5">{icon}</div>
      <div>
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="text-xl font-bold">{value}</p>
        {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value?: string | number }) {
  return (
    <div className="flex justify-between text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium">{value ?? "—"}</span>
    </div>
  );
}

// ─── Detail view ──────────────────────────────────────────────────────────────

function EmployeDetailView({ emp, onBack, onEdit }: { emp: Employe; onBack: () => void; onEdit: () => void }) {
  const [activeTab, setActiveTab] = useState<Tab>("Infos");
  const navigate = useNavigate();

  const { data: detail } = useQuery<EmployeDetail>({
    queryKey: ["employe", emp.id],
    queryFn: () => apiGet(`/api/employes/${emp.id}`),
  });

  const fullName = `${emp.prenom} ${emp.nom}`;
  const taches = detail?.taches ?? [];
  const presences = detail?.presences ?? [];
  const tacheCount = emp._count?.taches ?? taches.length;
  const interventionCount = emp._count?.interventions ?? 0;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <button onClick={onBack} className="hover:text-foreground">Employés</button>
        <ChevronRight className="h-3 w-3" />
        <span className="text-foreground font-medium">{fullName}</span>
      </div>

      <div className="bg-white rounded-lg border border-border p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-xl">
              {emp.prenom[0]}{emp.nom[0]}
            </div>
            <div>
              <h2 className="text-lg font-bold">{fullName}</h2>
              <p className="text-sm text-muted-foreground">{emp.poste}</p>
              <div className="flex gap-2 mt-1">
                <RoleBadge nom={emp.role.nom} />
                {emp.equipe && (
                  <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${EQUIPE_COLORS[emp.equipe] ?? "bg-gray-100 text-gray-600"}`}>
                    {emp.equipe}
                  </span>
                )}
                <StatutBadge actif={emp.actif} />
              </div>
            </div>
          </div>
          <Button size="sm" variant="outline" onClick={onEdit}>
            <Pencil className="h-3.5 w-3.5 mr-1" />Modifier
          </Button>
        </div>

        <div className="grid grid-cols-3 gap-3 mt-4 pt-4 border-t border-border">
          <div className="text-center">
            <p className="text-lg font-bold text-primary">{tacheCount}</p>
            <p className="text-xs text-muted-foreground">Tâches assignées</p>
          </div>
          <div className="text-center">
            <p className="text-lg font-bold">{interventionCount}</p>
            <p className="text-xs text-muted-foreground">Interventions</p>
          </div>
          <div className="text-center">
            <p className="text-lg font-bold">{emp.salaireHoraire} MAD/h</p>
            <p className="text-xs text-muted-foreground">Taux horaire</p>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-border">
        {TABS.map(t => (
          <button key={t} onClick={() => setActiveTab(t)}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${activeTab === t ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}>
            {t}
          </button>
        ))}
      </div>

      {/* Infos */}
      {activeTab === "Infos" && (
        <div className="grid grid-cols-2 gap-4">
          <div className="bg-white rounded-lg border border-border p-4 space-y-3">
            <h3 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide">Coordonnées</h3>
            <div className="flex items-center gap-2 text-sm"><Mail className="h-4 w-4 text-muted-foreground" />{emp.email}</div>
            {emp.telephone && <div className="flex items-center gap-2 text-sm"><Phone className="h-4 w-4 text-muted-foreground" />{emp.telephone}</div>}
          </div>
          <div className="bg-white rounded-lg border border-border p-4 space-y-3">
            <h3 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide">Informations RH</h3>
            <Row label="Rôle" value={emp.role.nom} />
            <Row label="Équipe" value={emp.equipe} />
            <Row label="Poste" value={emp.poste} />
            <Row label="Date embauche" value={emp.dateEmbauche ? new Date(emp.dateEmbauche).toLocaleDateString("fr-MA") : undefined} />
            <Row label="Taux horaire" value={`${emp.salaireHoraire} MAD/h`} />
          </div>
        </div>
      )}

      {/* Présences */}
      {activeTab === "Présences" && (
        <div className="bg-white rounded-lg border border-border overflow-hidden">
          <div className="p-4 border-b border-border flex items-center justify-between">
            <h3 className="font-semibold">Présences — 30 derniers jours ({presences.length})</h3>
            <Button size="sm" variant="outline" onClick={() => navigate("/planning")}>
              <Calendar className="h-3.5 w-3.5 mr-1" />Planning
            </Button>
          </div>
          {presences.length === 0 ? (
            <p className="p-4 text-sm text-muted-foreground">Aucune présence enregistrée.</p>
          ) : (
            <table className="w-full text-sm">
              <thead><tr className="border-b border-border bg-muted/30">
                <th className="text-left p-3 text-xs font-medium text-muted-foreground">Date</th>
                <th className="text-left p-3 text-xs font-medium text-muted-foreground">Statut</th>
                <th className="text-right p-3 text-xs font-medium text-muted-foreground">Heures</th>
              </tr></thead>
              <tbody>
                {presences.map(p => (
                  <tr key={p.id} className="border-b border-border last:border-0">
                    <td className="p-3 text-muted-foreground">{new Date(p.date).toLocaleDateString("fr-MA")}</td>
                    <td className="p-3">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${PRESENCE_COLORS[p.statut] ?? "bg-gray-100 text-gray-600"}`}>
                        {p.statut}
                      </span>
                    </td>
                    <td className="p-3 text-right">{p.heuresEffectuees != null ? `${p.heuresEffectuees}h` : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Tâches */}
      {activeTab === "Tâches" && (
        <div className="bg-white rounded-lg border border-border overflow-hidden">
          <div className="p-4 border-b border-border flex items-center justify-between">
            <h3 className="font-semibold">Tâches en cours ({taches.length})</h3>
            <Button size="sm" variant="outline" onClick={() => navigate("/taches")}>
              <CheckSquare className="h-3.5 w-3.5 mr-1" />Voir tout
            </Button>
          </div>
          {taches.length === 0 ? (
            <p className="p-4 text-sm text-muted-foreground">Aucune tâche active assignée.</p>
          ) : (
            <table className="w-full text-sm">
              <thead><tr className="border-b border-border bg-muted/30">
                <th className="text-left p-3 text-xs font-medium text-muted-foreground">Tâche</th>
                <th className="text-left p-3 text-xs font-medium text-muted-foreground">Projet</th>
                <th className="text-left p-3 text-xs font-medium text-muted-foreground">Statut</th>
                <th className="text-left p-3 text-xs font-medium text-muted-foreground">Deadline</th>
              </tr></thead>
              <tbody>
                {taches.map(t => (
                  <tr key={t.id} className="border-b border-border last:border-0 hover:bg-muted/20 cursor-pointer"
                    onClick={() => t.projet && navigate(`/projets?id=${t.projet.id}&tab=taches`)}>
                    <td className="p-3 font-medium">{t.titre}</td>
                    <td className="p-3 text-muted-foreground">{t.projet?.nom ?? "—"}</td>
                    <td className="p-3">
                      <span className={`px-2 py-0.5 rounded-full text-xs ${TACHE_STATUT_COLORS[t.statut] ?? "bg-gray-100 text-gray-600"}`}>
                        {t.statut}
                      </span>
                    </td>
                    <td className="p-3 text-xs text-muted-foreground">{t.deadline ? new Date(t.deadline).toLocaleDateString("fr-MA") : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Interventions */}
      {activeTab === "Interventions" && (
        <div className="bg-white rounded-lg border border-border p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-semibold">Interventions ({interventionCount})</h3>
            <Button size="sm" variant="outline" onClick={() => navigate("/interventions")}>
              <Wrench className="h-3.5 w-3.5 mr-1" />Voir tout
            </Button>
          </div>
          <p className="text-sm text-muted-foreground">
            {interventionCount > 0
              ? `${interventionCount} intervention(s) au total — consultez la page Interventions pour le détail.`
              : "Aucune intervention assignée."}
          </p>
        </div>
      )}
    </div>
  );
}

// ─── Form slide-over ──────────────────────────────────────────────────────────

function EmployeFormSlideOver({
  initial, roles, onClose, onSave,
}: {
  initial?: Employe;
  roles: Role[];
  onClose: () => void;
  onSave: (data: EmployeForm) => void;
}) {
  const [form, setForm] = useState<EmployeForm>(
    initial
      ? {
          id: initial.id,
          nom: initial.nom,
          prenom: initial.prenom,
          email: initial.email,
          telephone: initial.telephone ?? "",
          poste: initial.poste ?? "",
          equipe: initial.equipe ?? "Terrain",
          roleId: initial.roleId,
          salaireHoraire: initial.salaireHoraire,
          actif: initial.actif,
          dateEmbauche: initial.dateEmbauche
            ? new Date(initial.dateEmbauche).toISOString().slice(0, 10)
            : "",
        }
      : { ...EMPTY_FORM, roleId: roles[0]?.id ?? "" }
  );

  const set = <K extends keyof EmployeForm>(k: K, v: EmployeForm[K]) =>
    setForm(f => ({ ...f, [k]: v }));

  const handleSubmit = () => {
    if (!form.prenom.trim() || !form.nom.trim()) {
      toast.error("Prénom et nom obligatoires");
      return;
    }
    if (!form.email.trim()) {
      toast.error("Email obligatoire");
      return;
    }
    if (!form.roleId) {
      toast.error("Rôle obligatoire");
      return;
    }
    onSave(form);
  };

  return (
    <>
      <div className="fixed inset-0 bg-black/30 z-40" onClick={onClose} />
      <div className="fixed top-0 right-0 h-full w-full max-w-lg bg-white shadow-xl z-50 overflow-y-auto">
        <div className="flex items-center justify-between p-4 border-b border-border sticky top-0 bg-white z-10">
          <h2 className="font-semibold">{initial ? "Modifier l'employé" : "Nouvel employé"}</h2>
          <button onClick={onClose}><X className="h-4 w-4" /></button>
        </div>
        <div className="p-4 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">Prénom *</Label>
              <Input className="mt-1" value={form.prenom} onChange={e => set("prenom", e.target.value)} />
            </div>
            <div>
              <Label className="text-xs">Nom *</Label>
              <Input className="mt-1" value={form.nom} onChange={e => set("nom", e.target.value)} />
            </div>
          </div>
          <div>
            <Label className="text-xs">Email *</Label>
            <Input className="mt-1" type="email" value={form.email} onChange={e => set("email", e.target.value)} />
          </div>
          <div>
            <Label className="text-xs">Téléphone</Label>
            <Input className="mt-1" value={form.telephone} onChange={e => set("telephone", e.target.value)} />
          </div>
          <div>
            <Label className="text-xs">Poste</Label>
            <Input className="mt-1" value={form.poste} onChange={e => set("poste", e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">Rôle *</Label>
              <select className="mt-1 w-full border border-border rounded-md px-3 py-2 text-sm bg-white"
                value={form.roleId} onChange={e => set("roleId", e.target.value)}>
                {roles.map(r => <option key={r.id} value={r.id}>{r.nom}</option>)}
              </select>
            </div>
            <div>
              <Label className="text-xs">Équipe</Label>
              <select className="mt-1 w-full border border-border rounded-md px-3 py-2 text-sm bg-white"
                value={form.equipe} onChange={e => set("equipe", e.target.value)}>
                {EQUIPES.map(eq => <option key={eq}>{eq}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">Taux horaire (MAD/h)</Label>
              <Input className="mt-1" type="number" value={form.salaireHoraire}
                onChange={e => set("salaireHoraire", +e.target.value)} />
            </div>
            <div>
              <Label className="text-xs">Date embauche</Label>
              <Input className="mt-1" type="date" value={form.dateEmbauche}
                onChange={e => set("dateEmbauche", e.target.value)} />
            </div>
          </div>
          <div>
            <Label className="text-xs">Statut</Label>
            <select className="mt-1 w-full border border-border rounded-md px-3 py-2 text-sm bg-white"
              value={form.actif ? "Actif" : "Inactif"}
              onChange={e => set("actif", e.target.value === "Actif")}>
              <option>Actif</option>
              <option>Inactif</option>
            </select>
          </div>
        </div>
        <div className="sticky bottom-0 bg-white border-t border-border p-4 flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>Annuler</Button>
          <Button onClick={handleSubmit}>{initial ? "Enregistrer" : "Créer"}</Button>
        </div>
      </div>
    </>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────

export default function EmployesPage() {
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState("");
  const [filterEquipe, setFilterEquipe] = useState("");
  const [filterStatut, setFilterStatut] = useState("");
  const [view, setView] = useState<"list" | "detail">("list");
  const [selected, setSelected] = useState<Employe | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<Employe | undefined>(undefined);

  // ── Data fetching ──────────────────────────────────────────────────────────
  const { data: empData, isLoading } = useQuery<{ items: Employe[]; total: number }>({
    queryKey: ["employes"],
    queryFn: () => apiGet("/api/employes?limit=200"),
  });

  const { data: roles = [] } = useQuery<Role[]>({
    queryKey: ["roles"],
    queryFn: () => apiGet("/api/roles"),
  });

  const employes = empData?.items ?? [];

  // ── Mutations ─────────────────────────────────────────────────────────────
  const createMut = useMutation({
    mutationFn: (data: EmployeForm) => {
      const { id: _id, ...body } = data;
      return apiPost("/api/employes", body);
    },
    onSuccess: (_emp: Employe) => {
      toast.success(`${_emp.prenom} ${_emp.nom} ajouté`);
      queryClient.invalidateQueries({ queryKey: ["employes"] });
      setFormOpen(false);
      setEditTarget(undefined);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const updateMut = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<EmployeForm> }) =>
      apiPut(`/api/employes/${id}`, data),
    onSuccess: (updated: Employe) => {
      toast.success("Employé mis à jour");
      queryClient.invalidateQueries({ queryKey: ["employes"] });
      queryClient.invalidateQueries({ queryKey: ["employe", updated.id] });
      setSelected(updated);
      setFormOpen(false);
      setEditTarget(undefined);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const toggleMut = useMutation({
    mutationFn: (emp: Employe) => apiPut(`/api/employes/${emp.id}`, { actif: !emp.actif }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["employes"] }),
    onError: (e: Error) => toast.error(e.message),
  });

  // ── URL param: open detail ─────────────────────────────────────────────────
  const refParam = searchParams.get("id") ?? searchParams.get("ref");
  if (refParam && employes.length > 0 && view === "list" && !selected) {
    const found = employes.find(e => e.id === refParam);
    if (found) { setSelected(found); setView("detail"); }
  }

  // ── Computed ──────────────────────────────────────────────────────────────
  const filtered = employes.filter(e => {
    const name = `${e.prenom} ${e.nom}`.toLowerCase();
    if (search && !name.includes(search.toLowerCase()) && !(e.poste ?? "").toLowerCase().includes(search.toLowerCase())) return false;
    if (filterEquipe && e.equipe !== filterEquipe) return false;
    if (filterStatut === "Actif" && !e.actif) return false;
    if (filterStatut === "Inactif" && e.actif) return false;
    return true;
  });

  const actifs = employes.filter(e => e.actif);
  const terrain = employes.filter(e => e.equipe === "Terrain" && e.actif);
  const tauxMoyen = actifs.length
    ? Math.round(actifs.reduce((s, e) => s + e.salaireHoraire, 0) / actifs.length)
    : 0;

  // ── Handlers ──────────────────────────────────────────────────────────────
  const handleSave = (form: EmployeForm) => {
    if (form.id) {
      updateMut.mutate({ id: form.id, data: form });
    } else {
      createMut.mutate(form);
    }
  };

  // ── Detail view ───────────────────────────────────────────────────────────
  if (view === "detail" && selected) {
    return (
      <div className="p-6 space-y-4">
        <EmployeDetailView
          emp={selected}
          onBack={() => setView("list")}
          onEdit={() => { setEditTarget(selected); setFormOpen(true); }}
        />
        {formOpen && (
          <EmployeFormSlideOver
            initial={editTarget}
            roles={roles}
            onClose={() => { setFormOpen(false); setEditTarget(undefined); }}
            onSave={handleSave}
          />
        )}
      </div>
    );
  }

  // ── List view ─────────────────────────────────────────────────────────────
  return (
    <div className="p-6 space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2">
            <Users className="h-5 w-5 text-primary" />Employés
          </h1>
          <p className="text-sm text-muted-foreground">
            {isLoading ? "Chargement…" : `${actifs.length} actifs · ${employes.length} au total`}
          </p>
        </div>
        <Button size="sm" onClick={() => { setEditTarget(undefined); setFormOpen(true); }}>
          <Plus className="h-4 w-4 mr-1" />Ajouter employé
        </Button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-4 gap-3">
        <KpiCard icon={<Users className="h-4 w-4" />} label="Total employés" value={employes.length} sub={`${actifs.length} actifs`} />
        <KpiCard icon={<Briefcase className="h-4 w-4" />} label="Équipe terrain" value={terrain.length} sub="techniciens actifs" />
        <KpiCard icon={<Clock className="h-4 w-4" />} label="Taux moyen" value={`${tauxMoyen} MAD/h`} sub="main d'œuvre" />
        <KpiCard
          icon={<TrendingUp className="h-4 w-4" />}
          label="Masse salariale"
          value={`${actifs.reduce((s, e) => s + e.salaireHoraire * 173, 0).toLocaleString("fr-MA")} MAD`}
          sub="mensuelle estimée"
        />
      </div>

      {/* Filtres */}
      <div className="flex flex-wrap gap-2">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <Input className="pl-8 h-9" placeholder="Rechercher un employé…"
            value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <select className="h-9 border border-border rounded-md px-3 text-sm bg-white"
          value={filterStatut} onChange={e => setFilterStatut(e.target.value)}>
          <option value="">Tous les statuts</option>
          <option>Actif</option>
          <option>Inactif</option>
        </select>
        <select className="h-9 border border-border rounded-md px-3 text-sm bg-white"
          value={filterEquipe} onChange={e => setFilterEquipe(e.target.value)}>
          <option value="">Toutes les équipes</option>
          {EQUIPES.map(eq => <option key={eq}>{eq}</option>)}
        </select>
      </div>

      {/* Table */}
      <div className="bg-white rounded-lg border border-border overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border bg-muted/30">
              <th className="text-left p-3 text-xs font-medium text-muted-foreground">Employé</th>
              <th className="text-left p-3 text-xs font-medium text-muted-foreground">Rôle</th>
              <th className="text-left p-3 text-xs font-medium text-muted-foreground">Équipe</th>
              <th className="text-left p-3 text-xs font-medium text-muted-foreground">Téléphone</th>
              <th className="text-right p-3 text-xs font-medium text-muted-foreground">Taux</th>
              <th className="text-left p-3 text-xs font-medium text-muted-foreground">Statut</th>
              <th className="text-right p-3 text-xs font-medium text-muted-foreground">Actions</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr><td colSpan={7} className="p-8 text-center text-muted-foreground">Chargement…</td></tr>
            ) : filtered.length === 0 ? (
              <tr><td colSpan={7} className="p-8 text-center text-muted-foreground">Aucun employé trouvé</td></tr>
            ) : filtered.map(e => (
              <tr key={e.id} className="border-b border-border last:border-0 hover:bg-muted/20">
                <td className="p-3">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-primary text-xs font-bold">
                      {e.prenom[0]}{e.nom[0]}
                    </div>
                    <div>
                      <p className="font-medium">{e.prenom} {e.nom}</p>
                      <p className="text-xs text-muted-foreground">{e.poste}</p>
                    </div>
                  </div>
                </td>
                <td className="p-3"><RoleBadge nom={e.role.nom} /></td>
                <td className="p-3">
                  {e.equipe ? (
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${EQUIPE_COLORS[e.equipe] ?? "bg-gray-100 text-gray-600"}`}>
                      {e.equipe}
                    </span>
                  ) : "—"}
                </td>
                <td className="p-3 text-muted-foreground">{e.telephone ?? "—"}</td>
                <td className="p-3 text-right font-medium">{e.salaireHoraire} MAD/h</td>
                <td className="p-3"><StatutBadge actif={e.actif} /></td>
                <td className="p-3">
                  <div className="flex items-center justify-end gap-1">
                    <button className="p-1.5 rounded hover:bg-muted" title="Voir profil"
                      onClick={() => { setSelected(e); setView("detail"); }}>
                      <Eye className="h-4 w-4 text-muted-foreground" />
                    </button>
                    <button className="p-1.5 rounded hover:bg-muted" title="Modifier"
                      onClick={() => { setEditTarget(e); setFormOpen(true); }}>
                      <Pencil className="h-4 w-4 text-muted-foreground" />
                    </button>
                    <button
                      className="p-1.5 rounded hover:bg-muted"
                      title={e.actif ? "Désactiver" : "Réactiver"}
                      onClick={() => toggleMut.mutate(e)}
                      disabled={toggleMut.isPending}>
                      {e.actif
                        ? <UserX className="h-4 w-4 text-red-400" />
                        : <UserCheck className="h-4 w-4 text-green-500" />}
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Form slide-over */}
      {formOpen && (
        <EmployeFormSlideOver
          initial={editTarget}
          roles={roles}
          onClose={() => { setFormOpen(false); setEditTarget(undefined); }}
          onSave={handleSave}
        />
      )}
    </div>
  );
}
