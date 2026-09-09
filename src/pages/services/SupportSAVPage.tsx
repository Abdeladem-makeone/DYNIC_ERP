import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";
import {
  Headphones,
  Plus,
  Eye,
  Pencil,
  ArrowLeft,
  AlertTriangle,
  CheckCircle,
  Clock,
  Search,
  X,
  Wrench,
  User,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { apiGet, apiPost, apiPut } from "@/lib/api";

// ── Types ──────────────────────────────────────────────────────────────────

type Ticket = {
  id: string;
  numero: string;
  clientId: string;
  employeId?: string | null;
  statut: "OUVERT" | "EN_COURS" | "RESOLU" | "FERME";
  priorite: "FAIBLE" | "NORMALE" | "HAUTE" | "URGENTE";
  sujet: string;
  message: string;
  resolution?: string | null;
  closedAt?: string | null;
  createdAt: string;
  client: { id: string; nom: string };
  employe?: { id: string; nom: string; prenom: string } | null;
};

type TicketListResponse = {
  items: Ticket[];
  total: number;
  page: number;
  limit: number;
};

type ClientItem = { id: string; nom: string };
type ClientListResponse = { items: ClientItem[] };

// ── Label / colour maps ────────────────────────────────────────────────────

const STATUT_LABELS: Record<Ticket["statut"], string> = {
  OUVERT: "Ouvert",
  EN_COURS: "En cours",
  RESOLU: "Résolu",
  FERME: "Fermé",
};

const STATUT_COLORS: Record<Ticket["statut"], string> = {
  OUVERT: "bg-blue-100 text-blue-700",
  EN_COURS: "bg-amber-100 text-amber-700",
  RESOLU: "bg-green-100 text-green-700",
  FERME: "bg-gray-100 text-gray-500",
};

const PRIORITE_LABELS: Record<Ticket["priorite"], string> = {
  FAIBLE: "Faible",
  NORMALE: "Normale",
  HAUTE: "Haute",
  URGENTE: "Urgente",
};

const PRIORITE_COLORS: Record<Ticket["priorite"], string> = {
  FAIBLE: "bg-slate-100 text-slate-600",
  NORMALE: "bg-slate-100 text-slate-600",
  HAUTE: "bg-orange-100 text-orange-700",
  URGENTE: "bg-red-100 text-red-700",
};

// ── View type ──────────────────────────────────────────────────────────────

type View =
  | { mode: "list" }
  | { mode: "detail"; ticketId: string }
  | { mode: "form"; ticketId?: string };

// ── Helper: badge ──────────────────────────────────────────────────────────

function Badge({ label, colorClass }: { label: string; colorClass: string }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${colorClass}`}
    >
      {label}
    </span>
  );
}

// ── KPI card ───────────────────────────────────────────────────────────────

function KpiCard({
  icon,
  label,
  value,
  colorClass,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  colorClass: string;
}) {
  return (
    <div className="rounded-xl border bg-white p-4 shadow-sm flex items-center gap-4">
      <div className={`rounded-full p-3 ${colorClass}`}>{icon}</div>
      <div>
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className="text-2xl font-bold">{value}</p>
      </div>
    </div>
  );
}

// ── Main component ─────────────────────────────────────────────────────────

export default function SupportSAVPage() {
  const navigate = useNavigate();
  const [view, setView] = useState<View>({ mode: "list" });

  return (
    <div className="p-6 space-y-6">
      {view.mode === "list" && (
        <ListView
          onDetail={(id) => setView({ mode: "detail", ticketId: id })}
          onCreate={() => setView({ mode: "form" })}
        />
      )}
      {view.mode === "detail" && (
        <DetailView
          ticketId={view.ticketId}
          onBack={() => setView({ mode: "list" })}
          onEdit={(id) => setView({ mode: "form", ticketId: id })}
          onNavigateInterventions={() => navigate("/interventions")}
        />
      )}
      {view.mode === "form" && (
        <FormView
          ticketId={view.ticketId}
          onBack={() =>
            view.ticketId
              ? setView({ mode: "detail", ticketId: view.ticketId })
              : setView({ mode: "list" })
          }
          onSaved={(id) => setView({ mode: "detail", ticketId: id })}
        />
      )}
    </div>
  );
}

// ── List view ──────────────────────────────────────────────────────────────

function ListView({
  onDetail,
  onCreate,
}: {
  onDetail: (id: string) => void;
  onCreate: () => void;
}) {
  const [searchTerm, setSearchTerm] = useState("");
  const [filterStatut, setFilterStatut] = useState<string>("");
  const [filterPriorite, setFilterPriorite] = useState<string>("");

  const { data, isLoading, isError } = useQuery<TicketListResponse>({
    queryKey: ["tickets"],
    queryFn: () => apiGet<TicketListResponse>("/api/interventions/tickets?limit=100"),
  });

  const tickets = data?.items ?? [];

  const filtered = tickets.filter((t) => {
    const matchSearch =
      !searchTerm ||
      t.sujet.toLowerCase().includes(searchTerm.toLowerCase()) ||
      t.numero.toLowerCase().includes(searchTerm.toLowerCase()) ||
      t.client.nom.toLowerCase().includes(searchTerm.toLowerCase());
    const matchStatut = !filterStatut || t.statut === filterStatut;
    const matchPriorite = !filterPriorite || t.priorite === filterPriorite;
    return matchSearch && matchStatut && matchPriorite;
  });

  const kpis = {
    ouverts: tickets.filter((t) => t.statut === "OUVERT").length,
    enCours: tickets.filter((t) => t.statut === "EN_COURS").length,
    resolus: tickets.filter((t) => t.statut === "RESOLU").length,
    urgents: tickets.filter((t) => t.priorite === "URGENTE").length,
  };

  return (
    <>
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="rounded-full bg-blue-100 p-2">
            <Headphones className="h-5 w-5 text-blue-600" />
          </div>
          <div>
            <h1 className="text-xl font-semibold">Support & SAV</h1>
            <p className="text-sm text-muted-foreground">Gestion des tickets de support</p>
          </div>
        </div>
        <Button onClick={onCreate}>
          <Plus className="mr-2 h-4 w-4" />
          Nouveau ticket
        </Button>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <KpiCard
          icon={<Headphones className="h-5 w-5 text-blue-600" />}
          label="Ouverts"
          value={kpis.ouverts}
          colorClass="bg-blue-100"
        />
        <KpiCard
          icon={<Clock className="h-5 w-5 text-amber-600" />}
          label="En cours"
          value={kpis.enCours}
          colorClass="bg-amber-100"
        />
        <KpiCard
          icon={<CheckCircle className="h-5 w-5 text-green-600" />}
          label="Résolus"
          value={kpis.resolus}
          colorClass="bg-green-100"
        />
        <KpiCard
          icon={<AlertTriangle className="h-5 w-5 text-red-600" />}
          label="Urgents"
          value={kpis.urgents}
          colorClass="bg-red-100"
        />
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            className="pl-9"
            placeholder="Rechercher un ticket…"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
          {searchTerm && (
            <button
              className="absolute right-3 top-1/2 -translate-y-1/2"
              onClick={() => setSearchTerm("")}
            >
              <X className="h-4 w-4 text-muted-foreground" />
            </button>
          )}
        </div>
        <select
          className="rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm"
          value={filterStatut}
          onChange={(e) => setFilterStatut(e.target.value)}
        >
          <option value="">Tous les statuts</option>
          {(Object.keys(STATUT_LABELS) as Ticket["statut"][]).map((s) => (
            <option key={s} value={s}>
              {STATUT_LABELS[s]}
            </option>
          ))}
        </select>
        <select
          className="rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm"
          value={filterPriorite}
          onChange={(e) => setFilterPriorite(e.target.value)}
        >
          <option value="">Toutes les priorités</option>
          {(Object.keys(PRIORITE_LABELS) as Ticket["priorite"][]).map((p) => (
            <option key={p} value={p}>
              {PRIORITE_LABELS[p]}
            </option>
          ))}
        </select>
      </div>

      {/* Table */}
      <div className="rounded-xl border bg-white shadow-sm overflow-hidden">
        {isLoading ? (
          <div className="p-8 text-center text-muted-foreground">Chargement…</div>
        ) : isError ? (
          <div className="p-8 text-center text-red-500">Erreur lors du chargement des tickets.</div>
        ) : filtered.length === 0 ? (
          <div className="p-8 text-center text-muted-foreground">Aucun ticket trouvé.</div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-muted-foreground">
              <tr>
                <th className="px-4 py-3 text-left font-medium">Numéro</th>
                <th className="px-4 py-3 text-left font-medium">Sujet</th>
                <th className="px-4 py-3 text-left font-medium">Client</th>
                <th className="px-4 py-3 text-left font-medium">Statut</th>
                <th className="px-4 py-3 text-left font-medium">Priorité</th>
                <th className="px-4 py-3 text-left font-medium">Date</th>
                <th className="px-4 py-3 text-left font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((ticket) => (
                <tr
                  key={ticket.id}
                  className="border-t hover:bg-muted/30 transition-colors"
                >
                  <td className="px-4 py-3 font-mono text-xs text-muted-foreground">
                    {ticket.numero}
                  </td>
                  <td className="px-4 py-3 font-medium max-w-[220px] truncate">
                    {ticket.sujet}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{ticket.client.nom}</td>
                  <td className="px-4 py-3">
                    <Badge
                      label={STATUT_LABELS[ticket.statut]}
                      colorClass={STATUT_COLORS[ticket.statut]}
                    />
                  </td>
                  <td className="px-4 py-3">
                    <Badge
                      label={PRIORITE_LABELS[ticket.priorite]}
                      colorClass={PRIORITE_COLORS[ticket.priorite]}
                    />
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {new Date(ticket.createdAt).toLocaleDateString("fr-FR")}
                  </td>
                  <td className="px-4 py-3">
                    <Button variant="ghost" size="sm" onClick={() => onDetail(ticket.id)}>
                      <Eye className="h-4 w-4" />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}

// ── Detail view ────────────────────────────────────────────────────────────

function DetailView({
  ticketId,
  onBack,
  onEdit,
  onNavigateInterventions,
}: {
  ticketId: string;
  onBack: () => void;
  onEdit: (id: string) => void;
  onNavigateInterventions: () => void;
}) {
  const queryClient = useQueryClient();
  const [resolutionText, setResolutionText] = useState("");

  const { data: ticketsData, isLoading } = useQuery<TicketListResponse>({
    queryKey: ["tickets"],
    queryFn: () => apiGet<TicketListResponse>("/api/interventions/tickets?limit=100"),
  });

  const ticket = ticketsData?.items.find((t) => t.id === ticketId) ?? null;

  const transitionMutation = useMutation({
    mutationFn: (payload: Partial<Ticket>) =>
      apiPut<Ticket>(`/api/interventions/tickets/${ticketId}`, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tickets"] });
      toast.success("Statut mis à jour.");
    },
    onError: () => toast.error("Erreur lors de la mise à jour du statut."),
  });

  if (isLoading) {
    return <div className="p-8 text-center text-muted-foreground">Chargement…</div>;
  }

  if (!ticket) {
    return (
      <div className="p-8 text-center text-red-500">
        Ticket introuvable.{" "}
        <Button variant="link" onClick={onBack}>
          Retour
        </Button>
      </div>
    );
  }

  const handleTransition = (newStatut: Ticket["statut"]) => {
    const payload: Partial<Ticket> = { statut: newStatut };
    if (newStatut === "RESOLU" && resolutionText.trim()) {
      payload.resolution = resolutionText.trim();
    }
    if (newStatut === "FERME") {
      payload.closedAt = new Date().toISOString();
    }
    transitionMutation.mutate(payload);
  };

  return (
    <>
      {/* Back + title */}
      <div className="flex items-center gap-3 flex-wrap">
        <Button variant="ghost" size="sm" onClick={onBack}>
          <ArrowLeft className="mr-1 h-4 w-4" />
          Retour
        </Button>
        <h1 className="text-xl font-semibold">{ticket.sujet}</h1>
        <Badge label={STATUT_LABELS[ticket.statut]} colorClass={STATUT_COLORS[ticket.statut]} />
        <Badge
          label={PRIORITE_LABELS[ticket.priorite]}
          colorClass={PRIORITE_COLORS[ticket.priorite]}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Main info */}
        <div className="lg:col-span-2 space-y-4">
          <div className="rounded-xl border bg-white p-5 shadow-sm space-y-4">
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-muted-foreground">Numéro</p>
                <p className="font-mono font-medium">{ticket.numero}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Client</p>
                <p className="font-medium flex items-center gap-1">
                  <User className="h-4 w-4 text-muted-foreground" />
                  {ticket.client.nom}
                </p>
              </div>
              <div>
                <p className="text-muted-foreground">Créé le</p>
                <p className="font-medium">
                  {new Date(ticket.createdAt).toLocaleDateString("fr-FR")}
                </p>
              </div>
              {ticket.employe && (
                <div>
                  <p className="text-muted-foreground">Assigné à</p>
                  <p className="font-medium">
                    {ticket.employe.prenom} {ticket.employe.nom}
                  </p>
                </div>
              )}
            </div>

            <div>
              <p className="text-sm text-muted-foreground mb-1">Description</p>
              <p className="text-sm whitespace-pre-wrap bg-muted/30 rounded-md p-3">
                {ticket.message}
              </p>
            </div>

            {ticket.resolution && (
              <div>
                <p className="text-sm text-muted-foreground mb-1 flex items-center gap-1">
                  <CheckCircle className="h-4 w-4 text-green-600" />
                  Résolution
                </p>
                <p className="text-sm whitespace-pre-wrap bg-green-50 rounded-md p-3 text-green-800">
                  {ticket.resolution}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Actions panel */}
        <div className="space-y-4">
          <div className="rounded-xl border bg-white p-5 shadow-sm space-y-3">
            <p className="text-sm font-medium text-muted-foreground uppercase tracking-wide">
              Actions
            </p>

            {ticket.statut === "OUVERT" && (
              <Button
                className="w-full"
                onClick={() => handleTransition("EN_COURS")}
                disabled={transitionMutation.isPending}
              >
                <Clock className="mr-2 h-4 w-4" />
                Marquer En cours
              </Button>
            )}

            {ticket.statut === "EN_COURS" && (
              <div className="space-y-2">
                <Label htmlFor="resolution-input" className="text-xs">
                  Résolution (optionnelle)
                </Label>
                <Textarea
                  id="resolution-input"
                  rows={3}
                  placeholder="Décrivez la résolution…"
                  value={resolutionText}
                  onChange={(e) => setResolutionText(e.target.value)}
                />
                <Button
                  className="w-full"
                  onClick={() => handleTransition("RESOLU")}
                  disabled={transitionMutation.isPending}
                >
                  <CheckCircle className="mr-2 h-4 w-4" />
                  Marquer Résolu
                </Button>
              </div>
            )}

            {ticket.statut === "RESOLU" && (
              <Button
                className="w-full"
                variant="secondary"
                onClick={() => handleTransition("FERME")}
                disabled={transitionMutation.isPending}
              >
                <X className="mr-2 h-4 w-4" />
                Fermer le ticket
              </Button>
            )}

            <Button
              variant="outline"
              className="w-full"
              onClick={() => onEdit(ticket.id)}
            >
              <Pencil className="mr-2 h-4 w-4" />
              Modifier
            </Button>

            <Button
              variant="outline"
              className="w-full"
              onClick={onNavigateInterventions}
            >
              <Wrench className="mr-2 h-4 w-4" />
              Créer intervention
            </Button>
          </div>
        </div>
      </div>
    </>
  );
}

// ── Form view ──────────────────────────────────────────────────────────────

type FormData = {
  clientId: string;
  sujet: string;
  message: string;
  priorite: Ticket["priorite"];
  statut: Ticket["statut"];
  resolution: string;
};

const EMPTY_FORM: FormData = {
  clientId: "",
  sujet: "",
  message: "",
  priorite: "NORMALE",
  statut: "OUVERT",
  resolution: "",
};

function FormView({
  ticketId,
  onBack,
  onSaved,
}: {
  ticketId?: string;
  onBack: () => void;
  onSaved: (id: string) => void;
}) {
  const queryClient = useQueryClient();
  const isEditing = Boolean(ticketId);

  const { data: ticketsData, isLoading: ticketsLoading } = useQuery<TicketListResponse>({
    queryKey: ["tickets"],
    queryFn: () => apiGet<TicketListResponse>("/api/interventions/tickets?limit=100"),
    enabled: isEditing,
  });

  const existing = isEditing
    ? (ticketsData?.items.find((t) => t.id === ticketId) ?? null)
    : null;

  const { data: clientsData, isLoading: clientsLoading } = useQuery<ClientListResponse>({
    queryKey: ["clients-mini"],
    queryFn: () => apiGet<ClientListResponse>("/api/clients?limit=200"),
  });
  const clients = clientsData?.items ?? [];

  const [form, setForm] = useState<FormData>(EMPTY_FORM);
  const [initialised, setInitialised] = useState(false);

  if (isEditing && existing && !initialised) {
    setForm({
      clientId: existing.clientId,
      sujet: existing.sujet,
      message: existing.message,
      priorite: existing.priorite,
      statut: existing.statut,
      resolution: existing.resolution ?? "",
    });
    setInitialised(true);
  }

  const set =
    (field: keyof FormData) =>
    (
      e: React.ChangeEvent<
        HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
      >
    ) =>
      setForm((prev) => ({ ...prev, [field]: e.target.value }));

  const createMutation = useMutation({
    mutationFn: (payload: Partial<Ticket>) =>
      apiPost<Ticket>("/api/interventions/tickets", payload),
    onSuccess: (ticket) => {
      queryClient.invalidateQueries({ queryKey: ["tickets"] });
      toast.success("Ticket créé avec succès.");
      onSaved(ticket.id);
    },
    onError: () => toast.error("Erreur lors de la création du ticket."),
  });

  const updateMutation = useMutation({
    mutationFn: (payload: Partial<Ticket>) =>
      apiPut<Ticket>(`/api/interventions/tickets/${ticketId}`, payload),
    onSuccess: (ticket) => {
      queryClient.invalidateQueries({ queryKey: ["tickets"] });
      toast.success("Ticket mis à jour.");
      onSaved(ticket.id);
    },
    onError: () => toast.error("Erreur lors de la mise à jour du ticket."),
  });

  const isPending = createMutation.isPending || updateMutation.isPending;
  const isLoading = (isEditing && ticketsLoading) || clientsLoading;

  if (isLoading) {
    return <div className="p-8 text-center text-muted-foreground">Chargement…</div>;
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.clientId || !form.sujet.trim() || !form.message.trim()) {
      toast.error("Veuillez remplir tous les champs obligatoires.");
      return;
    }
    const payload: Partial<Ticket> = {
      clientId: form.clientId,
      sujet: form.sujet.trim(),
      message: form.message.trim(),
      priorite: form.priorite,
    };
    if (isEditing) {
      payload.statut = form.statut;
      if (form.resolution.trim()) payload.resolution = form.resolution.trim();
      updateMutation.mutate(payload);
    } else {
      createMutation.mutate(payload);
    }
  };

  return (
    <>
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" onClick={onBack}>
          <ArrowLeft className="mr-1 h-4 w-4" />
          Retour
        </Button>
        <h1 className="text-xl font-semibold">
          {isEditing ? "Modifier le ticket" : "Nouveau ticket"}
        </h1>
      </div>

      <form
        onSubmit={handleSubmit}
        className="max-w-2xl space-y-5 rounded-xl border bg-white p-6 shadow-sm"
      >
        {/* Client */}
        <div className="space-y-1.5">
          <Label htmlFor="clientId">
            Client <span className="text-red-500">*</span>
          </Label>
          <select
            id="clientId"
            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-ring"
            value={form.clientId}
            onChange={set("clientId")}
            required
          >
            <option value="">Sélectionner un client…</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nom}
              </option>
            ))}
          </select>
        </div>

        {/* Sujet */}
        <div className="space-y-1.5">
          <Label htmlFor="sujet">
            Sujet <span className="text-red-500">*</span>
          </Label>
          <Input
            id="sujet"
            placeholder="Sujet du ticket…"
            value={form.sujet}
            onChange={set("sujet")}
            required
          />
        </div>

        {/* Message */}
        <div className="space-y-1.5">
          <Label htmlFor="message">
            Description <span className="text-red-500">*</span>
          </Label>
          <Textarea
            id="message"
            rows={4}
            placeholder="Décrivez le problème…"
            value={form.message}
            onChange={set("message")}
            required
          />
        </div>

        {/* Priorité */}
        <div className="space-y-1.5">
          <Label htmlFor="priorite">Priorité</Label>
          <select
            id="priorite"
            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-ring"
            value={form.priorite}
            onChange={set("priorite")}
          >
            {(Object.keys(PRIORITE_LABELS) as Ticket["priorite"][]).map((p) => (
              <option key={p} value={p}>
                {PRIORITE_LABELS[p]}
              </option>
            ))}
          </select>
        </div>

        {/* Statut — edit only */}
        {isEditing && (
          <div className="space-y-1.5">
            <Label htmlFor="statut">Statut</Label>
            <select
              id="statut"
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-ring"
              value={form.statut}
              onChange={set("statut")}
            >
              {(Object.keys(STATUT_LABELS) as Ticket["statut"][]).map((s) => (
                <option key={s} value={s}>
                  {STATUT_LABELS[s]}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Resolution — edit only */}
        {isEditing && (
          <div className="space-y-1.5">
            <Label htmlFor="resolution">Résolution</Label>
            <Textarea
              id="resolution"
              rows={3}
              placeholder="Décrivez la résolution apportée…"
              value={form.resolution}
              onChange={set("resolution")}
            />
          </div>
        )}

        <div className="flex gap-3 pt-2">
          <Button type="submit" disabled={isPending}>
            {isPending
              ? "Enregistrement…"
              : isEditing
              ? "Enregistrer les modifications"
              : "Créer le ticket"}
          </Button>
          <Button type="button" variant="outline" onClick={onBack} disabled={isPending}>
            Annuler
          </Button>
        </div>
      </form>
    </>
  );
}
