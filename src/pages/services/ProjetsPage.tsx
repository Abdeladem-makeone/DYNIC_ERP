import { useState, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { apiGet, apiPost, apiPut, apiDelete } from "@/lib/api";
import { ClientSelector } from "@/components/forms/ClientSelector";

// ─── Types ────────────────────────────────────────────────────────────────────

type ProjetStatut =
  | "EN_ATTENTE"
  | "EN_COURS"
  | "EN_RETARD"
  | "TERMINE"
  | "SUSPENDU"
  | "ANNULE";

type TacheStatut =
  | "A_FAIRE"
  | "EN_COURS"
  | "EN_REVUE"
  | "TERMINEE"
  | "ANNULEE";

type ProjetListItem = {
  id: string;
  numero: string;
  nom: string;
  description?: string;
  statut: ProjetStatut;
  budget: number;
  coutReel: number;
  progression: number;
  dateDebut?: string;
  dateFin?: string;
  clientId: string;
  client: { id: string; nom: string };
  responsable?: { id: string; nom: string; prenom: string } | null;
  _count: { taches: number };
};

type ProjetDetail = ProjetListItem & {
  taches: {
    id: string;
    titre: string;
    statut: TacheStatut;
    priorite: string;
    deadline?: string;
    employe?: { id: string; nom: string; prenom: string } | null;
  }[];
  depenses: {
    id: string;
    date: string;
    montant: number;
    description?: string;
    categorie?: string;
  }[];
  factures: {
    id: string;
    numero: string;
    total: number;
    statut: string;
  }[];
};

type Employe = {
  id: string;
  nom: string;
  prenom: string;
};

type ProjetFormData = {
  nom: string;
  clientId: string;
  clientName: string;
  responsableId: string;
  description: string;
  statut: ProjetStatut;
  budget: string;
  progression: string;
  dateDebut: string;
  dateFin: string;
};

// ─── Label/color maps ─────────────────────────────────────────────────────────

const STATUT_LABELS: Record<string, string> = {
  EN_ATTENTE: "En attente",
  EN_COURS: "En cours",
  EN_RETARD: "En retard",
  TERMINE: "Terminé",
  SUSPENDU: "Suspendu",
  ANNULE: "Annulé",
};

const STATUT_COLORS: Record<string, string> = {
  EN_ATTENTE: "bg-blue-100 text-blue-700",
  EN_COURS: "bg-amber-100 text-amber-700",
  EN_RETARD: "bg-red-100 text-red-700",
  TERMINE: "bg-green-100 text-green-700",
  SUSPENDU: "bg-gray-100 text-gray-500",
  ANNULE: "bg-gray-100 text-gray-400",
};

const TACHE_STATUT_LABELS: Record<string, string> = {
  A_FAIRE: "À faire",
  EN_COURS: "En cours",
  EN_REVUE: "En revue",
  TERMINEE: "Terminée",
  ANNULEE: "Annulée",
};

const TACHE_STATUT_COLORS: Record<string, string> = {
  A_FAIRE: "bg-gray-100 text-gray-600",
  EN_COURS: "bg-amber-100 text-amber-700",
  EN_REVUE: "bg-blue-100 text-blue-700",
  TERMINEE: "bg-green-100 text-green-700",
  ANNULEE: "bg-red-100 text-red-500",
};

const PRIORITE_COLORS: Record<string, string> = {
  HAUTE: "text-red-600",
  MOYENNE: "text-amber-600",
  BASSE: "text-green-600",
};

const ALL_STATUTS: ProjetStatut[] = [
  "EN_ATTENTE",
  "EN_COURS",
  "EN_RETARD",
  "TERMINE",
  "SUSPENDU",
  "ANNULE",
];

const KANBAN_COLUMNS: ProjetStatut[] = [
  "EN_ATTENTE",
  "EN_COURS",
  "EN_RETARD",
  "TERMINE",
  "SUSPENDU",
  "ANNULE",
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

const formatCurrency = (n: number) =>
  new Intl.NumberFormat("fr-MA", { maximumFractionDigits: 0 }).format(n) +
  " MAD";

const formatDate = (iso?: string) => {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("fr-MA");
};

const emptyForm = (): ProjetFormData => ({
  nom: "",
  clientId: "",
  clientName: "",
  responsableId: "",
  description: "",
  statut: "EN_ATTENTE",
  budget: "",
  progression: "0",
  dateDebut: "",
  dateFin: "",
});

// ─── Sub-components ───────────────────────────────────────────────────────────

function KpiCard({
  label,
  value,
  sub,
  color,
}: {
  label: string;
  value: string | number;
  sub?: string;
  color?: string;
}) {
  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5 flex flex-col gap-1">
      <span className="text-xs text-gray-500 font-medium uppercase tracking-wide">
        {label}
      </span>
      <span className={`text-2xl font-bold ${color ?? "text-gray-800"}`}>
        {value}
      </span>
      {sub && <span className="text-xs text-gray-400">{sub}</span>}
    </div>
  );
}

function ProgressBar({ value }: { value: number }) {
  const pct = Math.min(100, Math.max(0, value));
  const color =
    pct >= 80 ? "bg-green-500" : pct >= 40 ? "bg-amber-400" : "bg-blue-400";
  return (
    <div className="w-full bg-gray-100 rounded-full h-2">
      <div
        className={`${color} h-2 rounded-full transition-all`}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────

export default function ProjetsPage() {
  const qc = useQueryClient();

  // UI state
  const [view, setView] = useState<"list" | "kanban">("list");
  const [search, setSearch] = useState("");
  const [statutFilter, setStatutFilter] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editProject, setEditProject] = useState<ProjetListItem | null>(null);
  const [formData, setFormData] = useState<ProjetFormData>(emptyForm());
  const [detailTab, setDetailTab] = useState<
    "infos" | "taches" | "depenses" | "factures"
  >("infos");
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const dragId = useRef<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<string | null>(null);

  // ─── Queries ────────────────────────────────────────────────────────────────

  const params = new URLSearchParams({ limit: "100" });
  if (statutFilter) params.set("statut", statutFilter);
  if (search) params.set("search", search);

  const { data: projetsData, isLoading: loadingProjets } = useQuery({
    queryKey: ["projets", statutFilter, search],
    queryFn: () =>
      apiGet<{ items: ProjetListItem[]; total: number }>(
        `/api/projets?${params}`
      ),
  });

  const { data: detailData } = useQuery({
    queryKey: ["projet", selectedId],
    queryFn: () => apiGet<ProjetDetail>(`/api/projets/${selectedId}`),
    enabled: !!selectedId,
  });

  const { data: employesData } = useQuery({
    queryKey: ["employes-dropdown"],
    queryFn: () =>
      apiGet<{ items: Employe[] }>("/api/employes?limit=200"),
    enabled: showForm,
  });

  const projets = projetsData?.items ?? [];
  const employes = employesData?.items ?? [];

  // ─── KPIs ─────────────────────────────────────────────────────────────────────
  // Load all projects without filters for accurate KPIs
  const { data: allProjetsData } = useQuery({
    queryKey: ["projets-all"],
    queryFn: () =>
      apiGet<{ items: ProjetListItem[] }>("/api/projets?limit=500"),
  });
  const allProjets = allProjetsData?.items ?? [];
  const kpiTotal = allProjets.length;
  const kpiEnCours = allProjets.filter((p) => p.statut === "EN_COURS").length;
  const kpiTermine = allProjets.filter((p) => p.statut === "TERMINE").length;
  const kpiBudget = allProjets.reduce((s, p) => s + (p.budget ?? 0), 0);

  // ─── Mutations ───────────────────────────────────────────────────────────────

  const createMutation = useMutation({
    mutationFn: (data: Record<string, unknown>) =>
      apiPost<ProjetListItem>("/api/projets", data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["projets"] });
      qc.invalidateQueries({ queryKey: ["projets-all"] });
      toast.success("Projet créé avec succès");
      closeForm();
    },
    onError: () => toast.error("Erreur lors de la création du projet"),
  });

  const updateMutation = useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: string;
      data: Record<string, unknown>;
    }) => apiPut<ProjetListItem>(`/api/projets/${id}`, data),
    onSuccess: (_, { id }) => {
      qc.invalidateQueries({ queryKey: ["projets"] });
      qc.invalidateQueries({ queryKey: ["projets-all"] });
      qc.invalidateQueries({ queryKey: ["projet", id] });
      toast.success("Projet mis à jour");
      closeForm();
    },
    onError: () => toast.error("Erreur lors de la mise à jour"),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiDelete(`/api/projets/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["projets"] });
      qc.invalidateQueries({ queryKey: ["projets-all"] });
      toast.success("Projet supprimé");
      setConfirmDelete(null);
      if (selectedId === confirmDelete) setSelectedId(null);
    },
    onError: () => toast.error("Erreur lors de la suppression"),
  });

  // ─── Form helpers ────────────────────────────────────────────────────────────

  const openCreate = () => {
    setEditProject(null);
    setFormData(emptyForm());
    setShowForm(true);
  };

  const openEdit = (p: ProjetListItem) => {
    setEditProject(p);
    setFormData({
      nom: p.nom,
      clientId: p.clientId,
      clientName: p.client?.nom ?? "",
      responsableId: p.responsable?.id ?? "",
      description: p.description ?? "",
      statut: p.statut,
      budget: String(p.budget ?? ""),
      progression: String(p.progression ?? 0),
      dateDebut: p.dateDebut ? p.dateDebut.slice(0, 10) : "",
      dateFin: p.dateFin ? p.dateFin.slice(0, 10) : "",
    });
    setShowForm(true);
  };

  const closeForm = () => {
    setShowForm(false);
    setEditProject(null);
    setFormData(emptyForm());
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const payload: Record<string, unknown> = {
      nom: formData.nom.trim(),
      clientId: formData.clientId,
      statut: formData.statut,
      budget: formData.budget ? parseFloat(formData.budget) : 0,
      progression: parseInt(formData.progression, 10) || 0,
    };
    if (formData.responsableId) payload.responsableId = formData.responsableId;
    if (formData.description) payload.description = formData.description.trim();
    if (formData.dateDebut) payload.dateDebut = formData.dateDebut;
    if (formData.dateFin) payload.dateFin = formData.dateFin;

    if (editProject) {
      updateMutation.mutate({ id: editProject.id, data: payload });
    } else {
      createMutation.mutate(payload);
    }
  };

  const set =
    (field: keyof ProjetFormData) =>
    (
      e: React.ChangeEvent<
        HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
      >
    ) =>
      setFormData((prev) => ({ ...prev, [field]: e.target.value }));

  // ─── Render helpers ──────────────────────────────────────────────────────────

  const renderStatutBadge = (statut: string) => (
    <span
      className={`text-xs font-semibold px-2 py-0.5 rounded-full ${STATUT_COLORS[statut] ?? "bg-gray-100 text-gray-600"}`}
    >
      {STATUT_LABELS[statut] ?? statut}
    </span>
  );

  const renderProjectCard = (p: ProjetListItem) => (
    <div
      key={p.id}
      onClick={() => {
        setSelectedId(p.id);
        setDetailTab("infos");
      }}
      className={`bg-white border rounded-xl p-4 shadow-sm cursor-pointer hover:shadow-md transition-shadow ${selectedId === p.id ? "border-indigo-400 ring-1 ring-indigo-300" : "border-gray-100"}`}
    >
      <div className="flex items-start justify-between gap-2 mb-2">
        <div>
          <p className="font-semibold text-gray-800 text-sm leading-tight">
            {p.nom}
          </p>
          <p className="text-xs text-gray-400 mt-0.5">{p.numero}</p>
        </div>
        {renderStatutBadge(p.statut)}
      </div>
      <p className="text-xs text-gray-500 mb-3">{p.client?.nom ?? "—"}</p>
      <ProgressBar value={p.progression} />
      <div className="flex justify-between items-center mt-2">
        <span className="text-xs text-gray-400">{p.progression}%</span>
        <span className="text-xs font-medium text-gray-600">
          {formatCurrency(p.budget)}
        </span>
      </div>
      <div className="flex items-center justify-between mt-3 text-xs text-gray-400">
        <span>
          {p.responsable
            ? `${p.responsable.prenom} ${p.responsable.nom}`
            : "Sans responsable"}
        </span>
        <span>{p._count.taches} tâche(s)</span>
      </div>
    </div>
  );

  // ─── Detail panel ────────────────────────────────────────────────────────────

  const renderDetail = () => {
    if (!selectedId) return null;
    const p = detailData;
    if (!p) {
      return (
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-8 text-center text-gray-400">
          Chargement...
        </div>
      );
    }
    const canDelete = p.statut === "ANNULE" || p.statut === "TERMINE";

    return (
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm flex flex-col h-full">
        {/* Header */}
        <div className="p-5 border-b border-gray-100">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs text-gray-400">{p.numero}</p>
              <h2 className="text-lg font-bold text-gray-800 mt-0.5">
                {p.nom}
              </h2>
              <p className="text-sm text-gray-500">{p.client?.nom}</p>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
              {renderStatutBadge(p.statut)}
              <button
                onClick={() => openEdit(p)}
                className="text-xs border border-indigo-200 text-indigo-600 px-2 py-1 rounded-lg hover:bg-indigo-50"
              >
                Modifier
              </button>
              {canDelete && (
                <button
                  onClick={() => setConfirmDelete(p.id)}
                  className="text-xs border border-red-200 text-red-500 px-2 py-1 rounded-lg hover:bg-red-50"
                >
                  Supprimer
                </button>
              )}
              <button
                onClick={() => setSelectedId(null)}
                className="text-gray-400 hover:text-gray-600 text-lg leading-none"
              >
                ×
              </button>
            </div>
          </div>
          {/* Progress */}
          <div className="mt-4">
            <div className="flex justify-between text-xs text-gray-400 mb-1">
              <span>Progression</span>
              <span>{p.progression}%</span>
            </div>
            <ProgressBar value={p.progression} />
          </div>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-gray-100 px-4 gap-1 text-sm">
          {(
            [
              { key: "infos", label: "Infos" },
              { key: "taches", label: `Tâches (${p.taches?.length ?? 0})` },
              {
                key: "depenses",
                label: `Dépenses (${p.depenses?.length ?? 0})`,
              },
              {
                key: "factures",
                label: `Factures (${p.factures?.length ?? 0})`,
              },
            ] as { key: typeof detailTab; label: string }[]
          ).map((t) => (
            <button
              key={t.key}
              onClick={() => setDetailTab(t.key)}
              className={`px-3 py-2.5 font-medium border-b-2 transition-colors ${detailTab === t.key ? "border-indigo-500 text-indigo-600" : "border-transparent text-gray-500 hover:text-gray-700"}`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Tab content */}
        <div className="flex-1 overflow-y-auto p-5">
          {detailTab === "infos" && (
            <div className="space-y-4 text-sm">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-gray-400 mb-0.5">Client</p>
                  <p className="font-medium text-gray-700">{p.client?.nom}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-400 mb-0.5">Responsable</p>
                  <p className="font-medium text-gray-700">
                    {p.responsable
                      ? `${p.responsable.prenom} ${p.responsable.nom}`
                      : "—"}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-gray-400 mb-0.5">Début</p>
                  <p className="font-medium text-gray-700">
                    {formatDate(p.dateDebut)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-gray-400 mb-0.5">Fin prévue</p>
                  <p className="font-medium text-gray-700">
                    {formatDate(p.dateFin)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-gray-400 mb-0.5">Budget</p>
                  <p className="font-medium text-gray-700">
                    {formatCurrency(p.budget)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-gray-400 mb-0.5">Coût réel</p>
                  <p className="font-medium text-gray-700">
                    {formatCurrency(p.coutReel)}
                  </p>
                </div>
              </div>
              {p.description && (
                <div>
                  <p className="text-xs text-gray-400 mb-1">Description</p>
                  <p className="text-gray-600 leading-relaxed">
                    {p.description}
                  </p>
                </div>
              )}
            </div>
          )}

          {detailTab === "taches" && (
            <div className="space-y-2">
              {p.taches?.length === 0 && (
                <p className="text-sm text-gray-400 text-center py-6">
                  Aucune tâche
                </p>
              )}
              {p.taches?.map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between gap-3 border border-gray-100 rounded-lg px-3 py-2.5"
                >
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-700 truncate">
                      {t.nom}
                    </p>
                    {t.employe && (
                      <p className="text-xs text-gray-400">
                        {t.employe.prenom} {t.employe.nom}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    {t.priorite && (
                      <span
                        className={`text-xs font-medium ${PRIORITE_COLORS[t.priorite] ?? "text-gray-500"}`}
                      >
                        {t.priorite}
                      </span>
                    )}
                    <span
                      className={`text-xs px-2 py-0.5 rounded-full font-medium ${TACHE_STATUT_COLORS[t.statut] ?? "bg-gray-100 text-gray-500"}`}
                    >
                      {TACHE_STATUT_LABELS[t.statut] ?? t.statut}
                    </span>
                    {t.deadline && (
                      <span className="text-xs text-gray-400">
                        {formatDate(t.deadline)}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {detailTab === "depenses" && (
            <div className="space-y-2">
              {p.depenses?.length === 0 && (
                <p className="text-sm text-gray-400 text-center py-6">
                  Aucune dépense
                </p>
              )}
              {p.depenses?.map((d) => (
                <div
                  key={d.id}
                  className="flex items-center justify-between gap-3 border border-gray-100 rounded-lg px-3 py-2.5"
                >
                  <div>
                    <p className="text-sm font-medium text-gray-700">
                      {d.description ?? d.categorie ?? "Dépense"}
                    </p>
                    <p className="text-xs text-gray-400">
                      {formatDate(d.date)}
                      {d.categorie && ` · ${d.categorie}`}
                    </p>
                  </div>
                  <span className="font-semibold text-sm text-gray-700">
                    {formatCurrency(d.montant)}
                  </span>
                </div>
              ))}
              {(p.depenses?.length ?? 0) > 0 && (
                <div className="flex justify-end pt-2 border-t border-gray-100">
                  <span className="font-bold text-gray-800 text-sm">
                    Total:{" "}
                    {formatCurrency(
                      p.depenses?.reduce((s, d) => s + d.montant, 0) ?? 0
                    )}
                  </span>
                </div>
              )}
            </div>
          )}

          {detailTab === "factures" && (
            <div className="space-y-2">
              {p.factures?.length === 0 && (
                <p className="text-sm text-gray-400 text-center py-6">
                  Aucune facture
                </p>
              )}
              {p.factures?.map((f) => (
                <div
                  key={f.id}
                  className="flex items-center justify-between gap-3 border border-gray-100 rounded-lg px-3 py-2.5"
                >
                  <div>
                    <p className="text-sm font-medium text-gray-700">
                      {f.numero}
                    </p>
                    <p className="text-xs text-gray-400">{f.statut}</p>
                  </div>
                  <span className="font-semibold text-sm text-gray-700">
                    {formatCurrency(f.total)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  };

  // ─── Kanban avec drag-and-drop ───────────────────────────────────────────────

  const handleKanbanDrop = (col: ProjetStatut) => {
    if (!dragId.current) return;
    updateMutation.mutate({ id: dragId.current, data: { statut: col } });
    dragId.current = null;
    setDragOverCol(null);
  };

  const renderKanban = () => (
    <div className="flex gap-4 overflow-x-auto pb-4">
      {KANBAN_COLUMNS.map((col) => {
        const items = projets.filter((p) => p.statut === col);
        const isOver = dragOverCol === col;
        return (
          <div
            key={col}
            className="flex-shrink-0 w-64"
            onDragOver={(e) => { e.preventDefault(); setDragOverCol(col); }}
            onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragOverCol(null); }}
            onDrop={(e) => { e.preventDefault(); handleKanbanDrop(col); }}
          >
            <div className="flex items-center justify-between mb-3">
              <span className={`text-xs font-bold px-2 py-1 rounded-full ${STATUT_COLORS[col]}`}>
                {STATUT_LABELS[col]}
              </span>
              <span className="text-xs text-gray-400">{items.length}</span>
            </div>
            <div className={`space-y-3 min-h-[120px] rounded-xl p-1 transition-colors ${isOver ? "bg-indigo-50 ring-2 ring-indigo-200" : ""}`}>
              {items.length === 0 && !isOver && (
                <div className="border-2 border-dashed border-gray-200 rounded-xl p-4 text-center text-xs text-gray-400">
                  Glisser ici
                </div>
              )}
              {items.map((p) => (
                <div
                  key={p.id}
                  draggable
                  onDragStart={() => { dragId.current = p.id; }}
                  onDragEnd={() => { dragId.current = null; setDragOverCol(null); }}
                  className="cursor-grab active:cursor-grabbing"
                >
                  {renderProjectCard(p)}
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );

  // ─── Formulaire inline ────────────────────────────────────────────────────────

  const renderForm = () => {
    if (!showForm) return null;
    const isSubmitting =
      createMutation.isPending || updateMutation.isPending;

    return (
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm flex flex-col overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
            <h2 className="text-base font-semibold text-gray-800">
              {editProject ? "Modifier le projet" : "Nouveau projet"}
            </h2>
            <button
              onClick={closeForm}
              className="text-gray-400 hover:text-gray-600 text-xl leading-none"
            >
              ×
            </button>
          </div>

          <form
            onSubmit={handleSubmit}
            className="flex-1 overflow-y-auto p-6 space-y-4"
          >
            {/* Nom */}
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">
                Nom du projet *
              </label>
              <input
                required
                value={formData.nom}
                onChange={set("nom")}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300"
                placeholder="Nom du projet"
              />
            </div>

            {/* Client */}
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">
                Client *
              </label>
              <ClientSelector
                value={formData.clientName}
                onChange={(v) =>
                  setFormData((prev) => ({ ...prev, clientName: v }))
                }
                onSelect={({ id, nom }) =>
                  setFormData((prev) => ({ ...prev, clientId: id, clientName: nom }))
                }
              />
            </div>

            {/* Responsable */}
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">
                Responsable
              </label>
              <select
                value={formData.responsableId}
                onChange={set("responsableId")}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300 bg-white"
              >
                <option value="">— Aucun —</option>
                {employes.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.prenom} {e.nom}
                  </option>
                ))}
              </select>
            </div>

            {/* Statut */}
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">
                Statut
              </label>
              <select
                value={formData.statut}
                onChange={set("statut")}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300 bg-white"
              >
                {ALL_STATUTS.map((s) => (
                  <option key={s} value={s}>
                    {STATUT_LABELS[s]}
                  </option>
                ))}
              </select>
            </div>

            {/* Budget + Progression */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  Budget (MAD)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={formData.budget}
                  onChange={set("budget")}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300"
                  placeholder="0"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  Progression (%)
                </label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={formData.progression}
                  onChange={set("progression")}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300"
                  placeholder="0"
                />
              </div>
            </div>

            {/* Dates */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  Date début
                </label>
                <input
                  type="date"
                  value={formData.dateDebut}
                  onChange={set("dateDebut")}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  Date fin
                </label>
                <input
                  type="date"
                  value={formData.dateFin}
                  onChange={set("dateFin")}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300"
                />
              </div>
            </div>

            {/* Description */}
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">
                Description
              </label>
              <textarea
                rows={3}
                value={formData.description}
                onChange={set("description")}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300 resize-none"
                placeholder="Description du projet..."
              />
            </div>

            {/* Actions */}
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={closeForm}
                className="px-4 py-2 text-sm text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 disabled:opacity-50"
              >
                {isSubmitting
                  ? "Enregistrement..."
                  : editProject
                    ? "Mettre à jour"
                    : "Créer le projet"}
              </button>
            </div>
          </form>
      </div>
    );
  };

  // ─── Confirm delete modal ─────────────────────────────────────────────────────

  const renderConfirmDelete = () => {
    if (!confirmDelete) return null;
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
        <div className="bg-white rounded-xl shadow-xl p-6 w-80">
          <h3 className="font-semibold text-gray-800 mb-2">
            Supprimer le projet ?
          </h3>
          <p className="text-sm text-gray-500 mb-5">
            Cette action est irréversible.
          </p>
          <div className="flex justify-end gap-2">
            <button
              onClick={() => setConfirmDelete(null)}
              className="px-4 py-2 text-sm text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50"
            >
              Annuler
            </button>
            <button
              onClick={() => deleteMutation.mutate(confirmDelete)}
              disabled={deleteMutation.isPending}
              className="px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 disabled:opacity-50"
            >
              {deleteMutation.isPending ? "Suppression..." : "Supprimer"}
            </button>
          </div>
        </div>
      </div>
    );
  };

  // ─── Main render ──────────────────────────────────────────────────────────────

  return (
    <div className="p-6 space-y-6">
      {/* Page header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Projets</h1>
          <p className="text-sm text-gray-400 mt-0.5">
            Gestion et suivi des projets
          </p>
        </div>
        <button
          onClick={openCreate}
          className="flex items-center gap-2 bg-indigo-600 text-white text-sm font-medium px-4 py-2 rounded-lg hover:bg-indigo-700 transition-colors shadow-sm"
        >
          <span className="text-base leading-none">+</span>
          Nouveau projet
        </button>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <KpiCard label="Total projets" value={kpiTotal} />
        <KpiCard
          label="En cours"
          value={kpiEnCours}
          color="text-amber-600"
        />
        <KpiCard
          label="Terminés"
          value={kpiTermine}
          color="text-green-600"
        />
        <KpiCard
          label="Budget total"
          value={formatCurrency(kpiBudget)}
          color="text-indigo-600"
        />
      </div>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-3">
        {/* Search */}
        <div className="relative flex-1 min-w-48">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher un projet..."
            className="w-full pl-4 pr-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-300"
          />
        </div>

        {/* Statut filter */}
        <select
          value={statutFilter}
          onChange={(e) => setStatutFilter(e.target.value)}
          className="border border-gray-200 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-300"
        >
          <option value="">Tous les statuts</option>
          {ALL_STATUTS.map((s) => (
            <option key={s} value={s}>
              {STATUT_LABELS[s]}
            </option>
          ))}
        </select>

        {/* View toggle */}
        <div className="flex border border-gray-200 rounded-lg overflow-hidden">
          <button
            onClick={() => setView("list")}
            className={`px-3 py-2 text-sm transition-colors ${view === "list" ? "bg-indigo-50 text-indigo-600 font-medium" : "text-gray-500 hover:bg-gray-50"}`}
          >
            Liste
          </button>
          <button
            onClick={() => setView("kanban")}
            className={`px-3 py-2 text-sm transition-colors ${view === "kanban" ? "bg-indigo-50 text-indigo-600 font-medium" : "text-gray-500 hover:bg-gray-50"}`}
          >
            Kanban
          </button>
        </div>
      </div>

      {/* Content area */}
      {showForm ? (
        renderForm()
      ) : loadingProjets ? (
        <div className="text-center py-16 text-gray-400 text-sm">
          Chargement des projets...
        </div>
      ) : (
        <>
          {view === "kanban" ? (
            renderKanban()
          ) : (
            <div
              className={`grid gap-6 ${selectedId ? "grid-cols-1 lg:grid-cols-[1fr_400px]" : "grid-cols-1"}`}
            >
              {/* List */}
              <div>
                {projets.length === 0 ? (
                  <div className="bg-white border border-dashed border-gray-200 rounded-xl p-12 text-center">
                    <p className="text-gray-400 text-sm">Aucun projet trouvé</p>
                    <button
                      onClick={openCreate}
                      className="mt-4 text-sm text-indigo-600 underline"
                    >
                      Créer un premier projet
                    </button>
                  </div>
                ) : (
                  <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {projets.map(renderProjectCard)}
                  </div>
                )}
              </div>

              {/* Detail */}
              {selectedId && (
                <div className="lg:sticky lg:top-6 h-fit max-h-[calc(100vh-8rem)] overflow-hidden flex flex-col">
                  {renderDetail()}
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* Overlays */}
      {renderConfirmDelete()}
    </div>
  );
}
