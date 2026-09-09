import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { apiGet, apiPost, apiPut, apiFetch } from "@/lib/api";
import {
  Plus, Eye, Pencil, Trash2, X, ChevronRight, Wrench,
  Calendar, Clock, User, Building2, DollarSign, FileText, Tag,
} from "lucide-react";

// ── Types ────────────────────────────────────────────────────────────────────

type Intervention = {
  id: string;
  numero: string;
  type: string;
  statut: string;
  priorite: string;
  date: string;
  duree?: number | null;
  description?: string | null;
  rapport?: string | null;
  cout?: number | null;
  clientId: string;
  employeId?: string | null;
  ticketId?: string | null;
  client: { id: string; nom: string; telephone?: string | null };
  employe?: { id: string; nom: string; prenom: string; email?: string } | null;
  ticket?: { id: string; numero: string; sujet: string; statut: string; priorite: string } | null;
};

type InterventionListResponse = {
  items: Intervention[];
  total: number;
  page: number;
  limit: number;
  pages: number;
};

type Client = { id: string; nom: string; telephone?: string | null };
type Employe = { id: string; nom: string; prenom: string };

// ── Label / colour mappings ───────────────────────────────────────────────────

const STATUT_LABELS: Record<string, string> = {
  PLANIFIEE: "Planifiée",
  EN_COURS: "En cours",
  TERMINEE: "Terminée",
  ANNULEE: "Annulée",
};
const STATUT_COLORS: Record<string, string> = {
  PLANIFIEE: "bg-blue-100 text-blue-700",
  EN_COURS: "bg-amber-100 text-amber-700",
  TERMINEE: "bg-green-100 text-green-700",
  ANNULEE: "bg-gray-100 text-gray-500",
};
const TYPE_LABELS: Record<string, string> = {
  INSTALLATION: "Installation",
  MAINTENANCE: "Maintenance",
  REPARATION: "Réparation",
  FORMATION: "Formation",
  AUDIT: "Audit",
  AUTRE: "Autre",
};
const TYPE_COLORS: Record<string, string> = {
  INSTALLATION: "bg-purple-100 text-purple-700",
  MAINTENANCE: "bg-cyan-100 text-cyan-700",
  REPARATION: "bg-rose-100 text-rose-700",
  FORMATION: "bg-blue-100 text-blue-700",
  AUDIT: "bg-amber-100 text-amber-700",
  AUTRE: "bg-gray-100 text-gray-600",
};
const PRIORITE_LABELS: Record<string, string> = {
  FAIBLE: "Faible",
  NORMALE: "Normale",
  HAUTE: "Haute",
  URGENTE: "Urgente",
};
const PRIORITE_COLORS: Record<string, string> = {
  FAIBLE: "bg-slate-100 text-slate-600",
  NORMALE: "bg-slate-100 text-slate-600",
  HAUTE: "bg-orange-100 text-orange-700",
  URGENTE: "bg-red-100 text-red-700",
};

const TYPES = ["INSTALLATION", "MAINTENANCE", "REPARATION", "FORMATION", "AUDIT", "AUTRE"];
const STATUTS = ["PLANIFIEE", "EN_COURS", "TERMINEE", "ANNULEE"];
const PRIORITES = ["FAIBLE", "NORMALE", "HAUTE", "URGENTE"];

// ── Helpers ──────────────────────────────────────────────────────────────────

function Badge({
  value,
  map,
  colorMap,
}: {
  value: string;
  map: Record<string, string>;
  colorMap: Record<string, string>;
}) {
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
        colorMap[value] ?? "bg-gray-100 text-gray-600"
      }`}
    >
      {map[value] ?? value}
    </span>
  );
}

function fmt(iso: string) {
  return new Date(iso).toLocaleDateString("fr-MA", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

// ── KPI Card ─────────────────────────────────────────────────────────────────

function KpiCard({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-4 flex flex-col gap-1 shadow-sm">
      <p className="text-xs text-gray-500 font-medium">{label}</p>
      <p className={`text-2xl font-bold ${color}`}>{value}</p>
    </div>
  );
}

// ── Form (slide-over) ─────────────────────────────────────────────────────────

type FormData = {
  clientId: string;
  employeId: string;
  type: string;
  statut: string;
  priorite: string;
  date: string;
  duree: string;
  description: string;
  rapport: string;
  cout: string;
};

const EMPTY_FORM: FormData = {
  clientId: "",
  employeId: "",
  type: "INSTALLATION",
  statut: "PLANIFIEE",
  priorite: "NORMALE",
  date: new Date().toISOString().slice(0, 16),
  duree: "",
  description: "",
  rapport: "",
  cout: "",
};

function InterventionForm({
  initial,
  editId,
  clients,
  employes,
  onClose,
}: {
  initial: FormData;
  editId: string | null;
  clients: Client[];
  employes: Employe[];
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const [form, setForm] = useState<FormData>(initial);

  const set =
    (key: keyof FormData) =>
    (
      e: React.ChangeEvent<
        HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
      >
    ) =>
      setForm((f) => ({ ...f, [key]: e.target.value }));

  const mutation = useMutation({
    mutationFn: async (data: FormData) => {
      const payload = {
        clientId: data.clientId,
        employeId: data.employeId || null,
        type: data.type,
        statut: data.statut,
        priorite: data.priorite,
        date: data.date ? new Date(data.date).toISOString() : undefined,
        duree: data.duree ? parseFloat(data.duree) : null,
        description: data.description || null,
        rapport: data.rapport || null,
        cout: data.cout ? parseFloat(data.cout) : null,
      };
      if (editId) return apiPut(`/api/interventions/${editId}`, payload);
      return apiPost("/api/interventions", payload);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["interventions"] });
      toast.success(editId ? "Intervention mise à jour" : "Intervention créée");
      onClose();
    },
    onError: (err: Error) =>
      toast.error(err.message ?? "Erreur lors de la sauvegarde"),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.clientId) {
      toast.error("Le client est obligatoire");
      return;
    }
    if (!form.date) {
      toast.error("La date est obligatoire");
      return;
    }
    mutation.mutate(form);
  };

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b">
          <h2 className="font-semibold text-lg">
            {editId ? "Modifier l'intervention" : "Nouvelle intervention"}
          </h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="px-6 py-4 space-y-4">
          {/* Client */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Client *
            </label>
            <select
              value={form.clientId}
              onChange={set("clientId")}
              required
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">— Sélectionner —</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nom}
                </option>
              ))}
            </select>
          </div>

          {/* Technicien */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Technicien
            </label>
            <select
              value={form.employeId}
              onChange={set("employeId")}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">— Aucun —</option>
              {employes.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.prenom} {e.nom}
                </option>
              ))}
            </select>
          </div>

          {/* Type + Statut */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Type *
              </label>
              <select
                value={form.type}
                onChange={set("type")}
                required
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {TYPES.map((t) => (
                  <option key={t} value={t}>
                    {TYPE_LABELS[t]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Statut *
              </label>
              <select
                value={form.statut}
                onChange={set("statut")}
                required
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {STATUTS.map((s) => (
                  <option key={s} value={s}>
                    {STATUT_LABELS[s]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Priorité + Date */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Priorité
              </label>
              <select
                value={form.priorite}
                onChange={set("priorite")}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {PRIORITES.map((p) => (
                  <option key={p} value={p}>
                    {PRIORITE_LABELS[p]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Date *
              </label>
              <input
                type="datetime-local"
                value={form.date}
                onChange={set("date")}
                required
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          {/* Durée + Coût */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Durée (h)
              </label>
              <input
                type="number"
                min="0"
                step="0.5"
                value={form.duree}
                onChange={set("duree")}
                placeholder="ex: 2.5"
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Coût (MAD)
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={form.cout}
                onChange={set("cout")}
                placeholder="0.00"
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          {/* Description */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Description
            </label>
            <textarea
              rows={3}
              value={form.description}
              onChange={set("description")}
              placeholder="Détails de l'intervention..."
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
            />
          </div>

          {/* Rapport */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Rapport de clôture
            </label>
            <textarea
              rows={3}
              value={form.rapport}
              onChange={set("rapport")}
              placeholder="Rapport du technicien..."
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
            />
          </div>

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={mutation.isPending}
              className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
            >
              {mutation.isPending
                ? "Enregistrement..."
                : editId
                ? "Mettre à jour"
                : "Créer"}
            </button>
          </div>
        </form>
    </div>
  );
}

// ── Detail panel ──────────────────────────────────────────────────────────────

function DetailPanel({
  intervention,
  onClose,
  onEdit,
  onStatusChange,
  onDelete,
}: {
  intervention: Intervention;
  onClose: () => void;
  onEdit: () => void;
  onStatusChange: (statut: string) => void;
  onDelete: () => void;
}) {
  const InfoRow = ({
    icon,
    label,
    value,
  }: {
    icon: React.ReactNode;
    label: string;
    value?: string | null;
  }) =>
    value ? (
      <div className="flex items-start gap-3">
        <span className="mt-0.5 text-gray-400">{icon}</span>
        <div>
          <p className="text-xs text-gray-500">{label}</p>
          <p className="text-sm font-medium text-gray-800">{value}</p>
        </div>
      </div>
    ) : null;

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-gray-900">
              {intervention.numero}
            </span>
            <Badge
              value={intervention.type}
              map={TYPE_LABELS}
              colorMap={TYPE_COLORS}
            />
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600"
          >
            <X size={20} />
          </button>
        </div>

        <div className="flex-1 px-6 py-5 space-y-5">
          {/* Badges */}
          <div className="flex flex-wrap gap-2">
            <Badge
              value={intervention.statut}
              map={STATUT_LABELS}
              colorMap={STATUT_COLORS}
            />
            <Badge
              value={intervention.priorite}
              map={PRIORITE_LABELS}
              colorMap={PRIORITE_COLORS}
            />
          </div>

          {/* Info grid */}
          <div className="space-y-3">
            <InfoRow
              icon={<Building2 size={16} />}
              label="Client"
              value={`${intervention.client.nom}${
                intervention.client.telephone
                  ? ` · ${intervention.client.telephone}`
                  : ""
              }`}
            />
            <InfoRow
              icon={<User size={16} />}
              label="Technicien"
              value={
                intervention.employe
                  ? `${intervention.employe.prenom} ${intervention.employe.nom}`
                  : undefined
              }
            />
            <InfoRow
              icon={<Calendar size={16} />}
              label="Date"
              value={fmt(intervention.date)}
            />
            <InfoRow
              icon={<Clock size={16} />}
              label="Durée"
              value={
                intervention.duree != null
                  ? `${intervention.duree} h`
                  : undefined
              }
            />
            <InfoRow
              icon={<DollarSign size={16} />}
              label="Coût"
              value={
                intervention.cout != null
                  ? `${intervention.cout.toLocaleString("fr-MA")} MAD`
                  : undefined
              }
            />
          </div>

          {/* Description */}
          {intervention.description && (
            <div>
              <p className="text-xs text-gray-500 mb-1 font-medium flex items-center gap-1">
                <FileText size={13} /> Description
              </p>
              <p className="text-sm text-gray-700 whitespace-pre-wrap bg-gray-50 rounded-lg p-3">
                {intervention.description}
              </p>
            </div>
          )}

          {/* Rapport */}
          {intervention.rapport && (
            <div>
              <p className="text-xs text-gray-500 mb-1 font-medium flex items-center gap-1">
                <FileText size={13} /> Rapport de clôture
              </p>
              <p className="text-sm text-gray-700 whitespace-pre-wrap bg-gray-50 rounded-lg p-3">
                {intervention.rapport}
              </p>
            </div>
          )}

          {/* Ticket lié */}
          {intervention.ticket && (
            <div className="border border-gray-200 rounded-lg p-3">
              <p className="text-xs text-gray-500 mb-1 font-medium flex items-center gap-1">
                <Tag size={13} /> Ticket SAV lié
              </p>
              <p className="text-sm font-medium text-gray-800">
                {intervention.ticket.numero} — {intervention.ticket.sujet}
              </p>
              <div className="flex gap-2 mt-1">
                <Badge
                  value={intervention.ticket.statut}
                  map={{}}
                  colorMap={{}}
                />
                <Badge
                  value={intervention.ticket.priorite}
                  map={PRIORITE_LABELS}
                  colorMap={PRIORITE_COLORS}
                />
              </div>
            </div>
          )}

          {/* Status transitions */}
          <div className="flex flex-wrap gap-2 pt-2">
            {intervention.statut === "PLANIFIEE" && (
              <button
                onClick={() => onStatusChange("EN_COURS")}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-500 text-white rounded-lg text-sm font-medium hover:bg-amber-600"
              >
                <ChevronRight size={15} /> Démarrer
              </button>
            )}
            {intervention.statut === "EN_COURS" && (
              <button
                onClick={() => onStatusChange("TERMINEE")}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-green-600 text-white rounded-lg text-sm font-medium hover:bg-green-700"
              >
                <ChevronRight size={15} /> Terminer
              </button>
            )}
            <button
              onClick={onEdit}
              className="flex items-center gap-1.5 px-3 py-1.5 border border-gray-300 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-50"
            >
              <Pencil size={14} /> Modifier
            </button>
            {intervention.statut === "ANNULEE" && (
              <button
                onClick={onDelete}
                className="flex items-center gap-1.5 px-3 py-1.5 border border-red-300 text-red-600 rounded-lg text-sm font-medium hover:bg-red-50"
              >
                <Trash2 size={14} /> Supprimer
              </button>
            )}
          </div>
        </div>
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────

export default function InterventionsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const qc = useQueryClient();

  const [search, setSearch] = useState("");
  const [filterStatut, setFilterStatut] = useState("");
  const [filterType, setFilterType] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editIntervention, setEditIntervention] =
    useState<Intervention | null>(null);
  const [detailId, setDetailId] = useState<string | null>(
    searchParams.get("id")
  );

  // ── Queries ──
  const { data, isLoading, isError } = useQuery<InterventionListResponse>({
    queryKey: ["interventions"],
    queryFn: () =>
      apiGet<InterventionListResponse>("/api/interventions?limit=200"),
  });

  const { data: detailData } = useQuery<Intervention>({
    queryKey: ["interventions", detailId],
    queryFn: () => apiGet<Intervention>(`/api/interventions/${detailId}`),
    enabled: !!detailId,
  });

  const { data: clientsData } = useQuery<{ items: Client[] }>({
    queryKey: ["clients-dropdown"],
    queryFn: () => apiGet<{ items: Client[] }>("/api/clients?limit=200"),
  });

  const { data: employesData } = useQuery<{ items: Employe[] }>({
    queryKey: ["employes-dropdown"],
    queryFn: () => apiGet<{ items: Employe[] }>("/api/employes?limit=200"),
  });

  const items: Intervention[] = data?.items ?? [];
  const clients: Client[] = clientsData?.items ?? [];
  const employes: Employe[] = employesData?.items ?? [];

  // ── Mutations ──
  const statusMutation = useMutation({
    mutationFn: ({ id, statut }: { id: string; statut: string }) =>
      apiPut(`/api/interventions/${id}`, { statut }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["interventions"] });
      toast.success("Statut mis à jour");
    },
    onError: (err: Error) => toast.error(err.message ?? "Erreur"),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/api/interventions/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["interventions"] });
      setDetailId(null);
      setSearchParams({});
      toast.success("Intervention supprimée");
    },
    onError: (err: Error) =>
      toast.error(err.message ?? "Erreur lors de la suppression"),
  });

  // ── Filtering ──
  const filtered = items.filter((i) => {
    if (filterStatut && i.statut !== filterStatut) return false;
    if (filterType && i.type !== filterType) return false;
    if (search) {
      const q = search.toLowerCase();
      return (
        i.numero.toLowerCase().includes(q) ||
        i.client.nom.toLowerCase().includes(q) ||
        (i.description ?? "").toLowerCase().includes(q)
      );
    }
    return true;
  });

  // ── KPIs ──
  const total = items.length;
  const planifiees = items.filter((i) => i.statut === "PLANIFIEE").length;
  const enCours = items.filter((i) => i.statut === "EN_COURS").length;
  const terminees = items.filter((i) => i.statut === "TERMINEE").length;

  // ── Handlers ──
  const openDetail = (id: string) => {
    setDetailId(id);
    setSearchParams({ id });
  };
  const closeDetail = () => {
    setDetailId(null);
    setSearchParams({});
  };

  const openCreate = () => {
    setEditIntervention(null);
    setShowForm(true);
  };

  const openEdit = (intervention: Intervention) => {
    setEditIntervention(intervention);
    closeDetail();
    setShowForm(true);
  };

  const closeForm = () => {
    setShowForm(false);
    setEditIntervention(null);
  };

  const formInitial: FormData = editIntervention
    ? {
        clientId: editIntervention.clientId,
        employeId: editIntervention.employeId ?? "",
        type: editIntervention.type,
        statut: editIntervention.statut,
        priorite: editIntervention.priorite,
        date: editIntervention.date
          ? new Date(editIntervention.date).toISOString().slice(0, 16)
          : "",
        duree:
          editIntervention.duree != null ? String(editIntervention.duree) : "",
        description: editIntervention.description ?? "",
        rapport: editIntervention.rapport ?? "",
        cout:
          editIntervention.cout != null ? String(editIntervention.cout) : "",
      }
    : EMPTY_FORM;

  // ── Render ──
  return (
    <div className="p-6 space-y-6">
      {/* Page header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-rose-100 rounded-lg">
            <Wrench className="text-rose-600" size={22} />
          </div>
          <div>
            <h1 className="text-xl font-bold text-gray-900">Interventions</h1>
            <p className="text-sm text-gray-500">
              Suivi des interventions terrain
            </p>
          </div>
        </div>
        <button
          onClick={openCreate}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 shadow-sm"
        >
          <Plus size={16} /> Nouvelle intervention
        </button>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <KpiCard label="Total" value={total} color="text-gray-900" />
        <KpiCard label="Planifiées" value={planifiees} color="text-blue-600" />
        <KpiCard label="En cours" value={enCours} color="text-amber-600" />
        <KpiCard label="Terminées" value={terminees} color="text-green-600" />
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <input
          type="text"
          placeholder="Rechercher…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="border border-gray-300 rounded-lg px-3 py-2 text-sm w-56 focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <select
          value={filterStatut}
          onChange={(e) => setFilterStatut(e.target.value)}
          className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">Tous les statuts</option>
          {STATUTS.map((s) => (
            <option key={s} value={s}>
              {STATUT_LABELS[s]}
            </option>
          ))}
        </select>
        <select
          value={filterType}
          onChange={(e) => setFilterType(e.target.value)}
          className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">Tous les types</option>
          {TYPES.map((t) => (
            <option key={t} value={t}>
              {TYPE_LABELS[t]}
            </option>
          ))}
        </select>
        {(filterStatut || filterType || search) && (
          <button
            onClick={() => {
              setFilterStatut("");
              setFilterType("");
              setSearch("");
            }}
            className="text-sm text-gray-500 hover:text-gray-700 flex items-center gap-1"
          >
            <X size={14} /> Effacer
          </button>
        )}
      </div>

      {/* Create / Edit form — inline */}
      {showForm && (
        <InterventionForm
          initial={formInitial}
          editId={editIntervention?.id ?? null}
          clients={clients}
          employes={employes}
          onClose={closeForm}
        />
      )}

      {/* Table */}
      {!showForm && <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        {isLoading ? (
          <div className="flex items-center justify-center py-20 text-gray-400 text-sm">
            Chargement…
          </div>
        ) : isError ? (
          <div className="flex items-center justify-center py-20 text-red-500 text-sm">
            Erreur lors du chargement des données.
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-gray-400">
            <Wrench size={36} className="mb-3 opacity-30" />
            <p className="text-sm">Aucune intervention trouvée</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">
                    N°
                  </th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">
                    Client
                  </th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">
                    Type
                  </th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">
                    Statut
                  </th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">
                    Priorité
                  </th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">
                    Date
                  </th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">
                    Technicien
                  </th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filtered.map((item) => (
                  <tr
                    key={item.id}
                    className="hover:bg-gray-50 transition-colors"
                  >
                    <td className="px-4 py-3 font-mono text-xs text-gray-600">
                      {item.numero}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-gray-800">
                        {item.client.nom}
                      </p>
                      {item.client.telephone && (
                        <p className="text-xs text-gray-400">
                          {item.client.telephone}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        value={item.type}
                        map={TYPE_LABELS}
                        colorMap={TYPE_COLORS}
                      />
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        value={item.statut}
                        map={STATUT_LABELS}
                        colorMap={STATUT_COLORS}
                      />
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        value={item.priorite}
                        map={PRIORITE_LABELS}
                        colorMap={PRIORITE_COLORS}
                      />
                    </td>
                    <td className="px-4 py-3 text-gray-600 whitespace-nowrap">
                      {fmt(item.date)}
                    </td>
                    <td className="px-4 py-3 text-gray-600">
                      {item.employe ? (
                        `${item.employe.prenom} ${item.employe.nom}`
                      ) : (
                        <span className="text-gray-300">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        onClick={() => openDetail(item.id)}
                        className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                      >
                        <Eye size={16} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>}

      {/* Result count */}
      {!isLoading && !isError && !showForm && (
        <p className="text-xs text-gray-400">
          {filtered.length} résultat{filtered.length !== 1 ? "s" : ""} sur{" "}
          {total}
        </p>
      )}

      {/* Detail panel — inline */}
      {detailId && detailData && !showForm && (
        <DetailPanel
          intervention={detailData}
          onClose={closeDetail}
          onEdit={() => openEdit(detailData)}
          onStatusChange={(statut) =>
            statusMutation.mutate({ id: detailData.id, statut })
          }
          onDelete={() => {
            if (confirm("Supprimer cette intervention ?"))
              deleteMutation.mutate(detailData.id);
          }}
        />
      )}
    </div>
  );
}
