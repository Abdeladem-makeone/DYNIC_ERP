import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  CalendarDays, Plus, ChevronLeft, ChevronRight, X,
  UserCheck, UserX, Clock, AlertTriangle, Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { apiGet, apiPost, apiFetch } from "@/lib/api";

// ─── Types ────────────────────────────────────────────────────────────────────

type Presence = {
  id: string;
  employeId: string;
  date: string;
  statut: "PRESENT" | "ABSENT" | "RETARD" | "CONGE" | "TELETRAVAIL";
  entree?: string | null;
  sortie?: string | null;
  notes?: string | null;
  employe: { id: string; nom: string; prenom: string };
};

type Employe = { id: string; nom: string; prenom: string; actif: boolean };

type PresenceForm = {
  employeId: string;
  date: string;
  statut: string;
  entree: string;
  sortie: string;
  notes: string;
};

// ─── Constants ────────────────────────────────────────────────────────────────

const STATUT_LABELS: Record<string, string> = {
  PRESENT: "Présent", ABSENT: "Absent", RETARD: "Retard", CONGE: "Congé", TELETRAVAIL: "Télétravail",
};
const STATUT_CFG: Record<string, { color: string; icon: React.ReactNode }> = {
  PRESENT:    { color: "bg-green-100 text-green-700 border-green-200",  icon: <UserCheck className="h-3.5 w-3.5" /> },
  ABSENT:     { color: "bg-red-100 text-red-600 border-red-200",        icon: <UserX className="h-3.5 w-3.5" /> },
  RETARD:     { color: "bg-amber-100 text-amber-700 border-amber-200",  icon: <AlertTriangle className="h-3.5 w-3.5" /> },
  CONGE:      { color: "bg-blue-100 text-blue-700 border-blue-200",     icon: <CalendarDays className="h-3.5 w-3.5" /> },
  TELETRAVAIL:{ color: "bg-violet-100 text-violet-700 border-violet-200", icon: <Clock className="h-3.5 w-3.5" /> },
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

function addDays(date: string, n: number): string {
  const d = new Date(date);
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}

function fmtDate(date: string): string {
  return new Date(date + "T00:00:00").toLocaleDateString("fr-MA", {
    weekday: "short", day: "numeric", month: "short",
  });
}

function getWeekDays(base: string): string[] {
  const d = new Date(base + "T00:00:00");
  const day = d.getDay();
  const monday = new Date(d);
  monday.setDate(d.getDate() - (day === 0 ? 6 : day - 1));
  return Array.from({ length: 5 }, (_, i) => {
    const x = new Date(monday);
    x.setDate(monday.getDate() + i);
    return x.toISOString().slice(0, 10);
  });
}

function extractTime(isoOrNull?: string | null): string {
  if (!isoOrNull) return "";
  const d = new Date(isoOrNull);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

// ─── KPI Card ─────────────────────────────────────────────────────────────────

function KpiCard({ icon, label, value, color }: { icon: React.ReactNode; label: string; value: number; color: string }) {
  return (
    <div className={`rounded-lg border p-4 flex items-center gap-3 ${color}`}>
      <div className="opacity-70">{icon}</div>
      <div>
        <p className="text-2xl font-bold">{value}</p>
        <p className="text-xs opacity-80">{label}</p>
      </div>
    </div>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────

export default function PresencePage() {
  const queryClient = useQueryClient();

  const TODAY = new Date().toISOString().slice(0, 10);
  const [selectedDate, setSelectedDate] = useState(TODAY);
  const [filterEmployeId, setFilterEmployeId] = useState("");
  const [filterStatut, setFilterStatut]       = useState("");
  const [showForm, setShowForm]  = useState(false);
  const [form, setForm]          = useState<PresenceForm>({
    employeId: "", date: TODAY, statut: "PRESENT", entree: "08:00", sortie: "17:00", notes: "",
  });

  const weekDays = getWeekDays(selectedDate);
  const weekStart = weekDays[0];
  const weekEnd   = weekDays[4];

  // ── Data ──────────────────────────────────────────────────────────────────
  const { data: presencesData, isLoading } = useQuery<Presence[]>({
    queryKey: ["presences", weekStart, weekEnd, filterEmployeId],
    queryFn: () => {
      const params = new URLSearchParams({ dateDebut: weekStart, dateFin: weekEnd });
      if (filterEmployeId) params.set("employeId", filterEmployeId);
      return apiGet(`/api/employes/presences?${params}`);
    },
  });

  const { data: employesData } = useQuery<{ items: Employe[] }>({
    queryKey: ["employes-list"],
    queryFn: () => apiGet("/api/employes?limit=200"),
  });

  const presences = presencesData ?? [];
  const employes  = (employesData?.items ?? []).filter(e => e.actif);

  // ── Mutations ─────────────────────────────────────────────────────────────
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["presences"] });

  const saveMut = useMutation({
    mutationFn: (data: PresenceForm) => {
      const body: Record<string, unknown> = {
        employeId: data.employeId,
        date:      data.date,
        statut:    data.statut,
        notes:     data.notes || null,
      };
      if (data.entree) body.entree = `${data.date}T${data.entree}:00.000Z`;
      if (data.sortie) body.sortie = `${data.date}T${data.sortie}:00.000Z`;
      return apiPost("/api/employes/presences", body);
    },
    onSuccess: () => { toast.success("Présence enregistrée"); invalidate(); setShowForm(false); },
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteMut = useMutation({
    mutationFn: async (id: string) => {
      const res = await apiFetch(`/api/employes/presences/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Suppression échouée");
    },
    onSuccess: () => { toast.success("Entrée supprimée"); invalidate(); },
    onError: (e: Error) => toast.error(e.message),
  });

  // ── Helpers ───────────────────────────────────────────────────────────────
  const set = <K extends keyof PresenceForm>(k: K, v: PresenceForm[K]) =>
    setForm(f => ({ ...f, [k]: v }));

  const openForm = (p?: Presence) => {
    if (p) {
      setForm({
        employeId: p.employeId,
        date:      new Date(p.date).toISOString().slice(0, 10),
        statut:    p.statut,
        entree:    extractTime(p.entree),
        sortie:    extractTime(p.sortie),
        notes:     p.notes ?? "",
      });
    } else {
      setForm({
        employeId: employes[0]?.id ?? "",
        date:      selectedDate,
        statut:    "PRESENT",
        entree:    "08:00",
        sortie:    "17:00",
        notes:     "",
      });
    }
    setShowForm(true);
  };

  const dayPresence = presences.filter(p => {
    const d = new Date(p.date).toISOString().slice(0, 10);
    if (d !== selectedDate) return false;
    if (filterStatut && p.statut !== filterStatut) return false;
    return true;
  });

  // KPIs
  const presents = dayPresence.filter(p => p.statut === "PRESENT").length;
  const absents  = dayPresence.filter(p => p.statut === "ABSENT").length;
  const retards  = dayPresence.filter(p => p.statut === "RETARD").length;
  const conges   = dayPresence.filter(p => p.statut === "CONGE" || p.statut === "TELETRAVAIL").length;

  // Count per week day
  const countForDay = (day: string) =>
    presences.filter(p => new Date(p.date).toISOString().slice(0, 10) === day).length;

  // ── Form slide-over ───────────────────────────────────────────────────────
  const FormSlideOver = () => (
    <>
      <div className="fixed inset-0 bg-black/30 z-40" onClick={() => setShowForm(false)} />
      <div className="fixed top-0 right-0 h-full w-full max-w-md bg-white shadow-xl z-50 overflow-y-auto">
        <div className="flex items-center justify-between p-4 border-b sticky top-0 bg-white z-10">
          <h2 className="font-semibold">Saisir une présence</h2>
          <button onClick={() => setShowForm(false)}><X className="h-4 w-4" /></button>
        </div>
        <div className="p-4 space-y-4">
          <div>
            <Label className="text-xs">Employé *</Label>
            <select className="mt-1 w-full border border-border rounded-md px-3 py-2 text-sm bg-white"
              value={form.employeId} onChange={e => set("employeId", e.target.value)}>
              <option value="">Sélectionner…</option>
              {employes.map(e => <option key={e.id} value={e.id}>{e.prenom} {e.nom}</option>)}
            </select>
          </div>
          <div>
            <Label className="text-xs">Date *</Label>
            <Input className="mt-1" type="date" value={form.date} onChange={e => set("date", e.target.value)} />
          </div>
          <div>
            <Label className="text-xs">Statut</Label>
            <select className="mt-1 w-full border border-border rounded-md px-3 py-2 text-sm bg-white"
              value={form.statut} onChange={e => set("statut", e.target.value)}>
              {Object.entries(STATUT_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
          {(form.statut === "PRESENT" || form.statut === "RETARD" || form.statut === "TELETRAVAIL") && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs">Heure d'entrée</Label>
                <Input className="mt-1" type="time" value={form.entree} onChange={e => set("entree", e.target.value)} />
              </div>
              <div>
                <Label className="text-xs">Heure de sortie</Label>
                <Input className="mt-1" type="time" value={form.sortie} onChange={e => set("sortie", e.target.value)} />
              </div>
            </div>
          )}
          <div>
            <Label className="text-xs">Notes</Label>
            <Input className="mt-1" value={form.notes} onChange={e => set("notes", e.target.value)}
              placeholder="Motif, commentaire…" />
          </div>
        </div>
        <div className="sticky bottom-0 bg-white border-t p-4 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setShowForm(false)}>Annuler</Button>
          <Button onClick={() => {
            if (!form.employeId) { toast.error("Employé requis"); return; }
            saveMut.mutate(form);
          }} disabled={saveMut.isPending}>
            Enregistrer
          </Button>
        </div>
      </div>
    </>
  );

  return (
    <div className="p-6 space-y-5">
      {showForm && <FormSlideOver />}

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2">
            <CalendarDays className="h-5 w-5 text-primary" /> Présence
          </h1>
          <p className="text-sm text-muted-foreground">{fmtDate(selectedDate)}</p>
        </div>
        <Button size="sm" onClick={() => openForm()}>
          <Plus className="h-4 w-4 mr-1" /> Ajouter entrée
        </Button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-4 gap-3">
        <KpiCard icon={<UserCheck className="h-5 w-5" />} label="Présents"  value={presents} color="border-green-200 bg-green-50 text-green-800" />
        <KpiCard icon={<UserX className="h-5 w-5" />}     label="Absents"   value={absents}  color="border-red-200 bg-red-50 text-red-800" />
        <KpiCard icon={<AlertTriangle className="h-5 w-5" />} label="Retards" value={retards} color="border-amber-200 bg-amber-50 text-amber-800" />
        <KpiCard icon={<CalendarDays className="h-5 w-5" />}  label="Congés / Télétravail" value={conges} color="border-blue-200 bg-blue-50 text-blue-800" />
      </div>

      {/* Navigation semaine */}
      <div className="bg-white rounded-lg border border-border p-3">
        <div className="flex items-center gap-2 mb-3">
          <button className="p-1.5 rounded hover:bg-muted"
            onClick={() => setSelectedDate(d => addDays(d, -7))}>
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="text-sm font-medium flex-1 text-center">
            Semaine du {fmtDate(weekDays[0])} au {fmtDate(weekDays[4])}
          </span>
          <button className="p-1.5 rounded hover:bg-muted"
            onClick={() => setSelectedDate(d => addDays(d, 7))}>
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
        <div className="grid grid-cols-5 gap-1">
          {weekDays.map(day => {
            const count      = countForDay(day);
            const isSelected = day === selectedDate;
            const isToday    = day === TODAY;
            return (
              <button key={day} onClick={() => setSelectedDate(day)}
                className={`p-2 rounded-lg text-center transition-colors ${isSelected ? "bg-primary text-white" : "hover:bg-muted/60"}`}>
                <p className={`text-xs font-medium ${isSelected ? "text-white/80" : "text-muted-foreground"}`}>
                  {fmtDate(day).split(" ")[0].toUpperCase()}
                </p>
                <p className={`text-sm font-bold ${isToday && !isSelected ? "text-primary" : ""}`}>
                  {new Date(day + "T00:00:00").getDate()}
                </p>
                <p className={`text-xs ${isSelected ? "text-white/70" : "text-muted-foreground"}`}>{count}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Filtres */}
      <div className="flex gap-2">
        <select className="h-9 border border-border rounded-md px-3 text-sm bg-white flex-1"
          value={filterEmployeId} onChange={e => setFilterEmployeId(e.target.value)}>
          <option value="">Tous les employés</option>
          {employes.map(e => <option key={e.id} value={e.id}>{e.prenom} {e.nom}</option>)}
        </select>
        <select className="h-9 border border-border rounded-md px-3 text-sm bg-white"
          value={filterStatut} onChange={e => setFilterStatut(e.target.value)}>
          <option value="">Tous les statuts</option>
          {Object.entries(STATUT_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>

      {/* Table */}
      <div className="bg-white rounded-lg border border-border overflow-hidden">
        <div className="p-3 border-b border-border bg-muted/20">
          <p className="text-sm font-medium">{fmtDate(selectedDate)} — {dayPresence.length} entrée(s)</p>
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border bg-muted/20">
              <th className="text-left p-3 text-xs font-medium text-muted-foreground">Employé</th>
              <th className="text-left p-3 text-xs font-medium text-muted-foreground">Statut</th>
              <th className="text-left p-3 text-xs font-medium text-muted-foreground">Entrée</th>
              <th className="text-left p-3 text-xs font-medium text-muted-foreground">Sortie</th>
              <th className="text-left p-3 text-xs font-medium text-muted-foreground">Notes</th>
              <th className="text-right p-3 text-xs font-medium text-muted-foreground">Actions</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr><td colSpan={6} className="p-8 text-center text-muted-foreground">Chargement…</td></tr>
            ) : dayPresence.length === 0 ? (
              <tr><td colSpan={6} className="p-8 text-center text-muted-foreground">Aucune entrée pour cette date</td></tr>
            ) : dayPresence.map(p => {
              const cfg = STATUT_CFG[p.statut] ?? STATUT_CFG.PRESENT;
              return (
                <tr key={p.id} className="border-b border-border last:border-0 hover:bg-muted/10">
                  <td className="p-3">
                    <p className="font-medium">{p.employe.prenom} {p.employe.nom}</p>
                  </td>
                  <td className="p-3">
                    <span className={`flex items-center gap-1.5 w-fit px-2 py-0.5 rounded-full text-xs font-medium border ${cfg.color}`}>
                      {cfg.icon}{STATUT_LABELS[p.statut]}
                    </span>
                  </td>
                  <td className="p-3 text-muted-foreground">{p.entree ? extractTime(p.entree) : "—"}</td>
                  <td className="p-3 text-muted-foreground">{p.sortie ? extractTime(p.sortie) : "—"}</td>
                  <td className="p-3 text-muted-foreground text-xs">{p.notes ?? "—"}</td>
                  <td className="p-3">
                    <div className="flex items-center justify-end gap-1">
                      <button className="p-1.5 rounded hover:bg-muted"
                        onClick={() => openForm(p)}>
                        <CalendarDays className="h-3.5 w-3.5 text-muted-foreground" />
                      </button>
                      <button className="p-1.5 rounded hover:bg-red-50 text-red-400"
                        onClick={() => { if (confirm("Supprimer cette entrée ?")) deleteMut.mutate(p.id); }}
                        disabled={deleteMut.isPending}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
