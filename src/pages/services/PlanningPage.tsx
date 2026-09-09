import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Calendar, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { apiGet, apiPut } from "@/lib/api";

// ─── Types ────────────────────────────────────────────────────────────────────

type Intervention = {
  id: string;
  numero: string;
  date: string;  // ISO datetime — includes both date and time
  duree?: number | null;
  type: string;
  statut: string;
  priorite: string;
  description?: string | null;
  client: { id: string; nom: string };
  employe?: { id: string; nom: string; prenom: string } | null;
};

type Employe = { id: string; nom: string; prenom: string };

// ─── Constants ────────────────────────────────────────────────────────────────

const TYPES = ["INSTALLATION", "MAINTENANCE", "REPARATION", "FORMATION", "AUDIT", "AUTRE"] as const;
const STATUTS = ["PLANIFIEE", "EN_COURS", "TERMINEE", "ANNULEE"] as const;

const TYPE_LABELS: Record<string, string> = {
  INSTALLATION: "Installation", MAINTENANCE: "Maintenance", REPARATION: "Réparation",
  FORMATION: "Formation", AUDIT: "Audit", AUTRE: "Autre",
};
const STATUT_LABELS: Record<string, string> = {
  PLANIFIEE: "Planifiée", EN_COURS: "En cours", TERMINEE: "Terminée", ANNULEE: "Annulée",
};
const TYPE_COLOR: Record<string, string> = {
  INSTALLATION: "bg-purple-100 text-purple-800 border-purple-200",
  MAINTENANCE:  "bg-cyan-100 text-cyan-800 border-cyan-200",
  REPARATION:   "bg-rose-100 text-rose-800 border-rose-200",
  FORMATION:    "bg-blue-100 text-blue-800 border-blue-200",
  AUDIT:        "bg-amber-100 text-amber-800 border-amber-200",
  AUTRE:        "bg-gray-100 text-gray-800 border-gray-200",
};

const DAY_LABELS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];
const HOURS = Array.from({ length: 12 }, (_, i) => i + 7); // 7h–18h
const CELL_H = 64;

// ─── Date helpers ─────────────────────────────────────────────────────────────

const addDays    = (d: Date, n: number) => { const r = new Date(d); r.setDate(r.getDate() + n); return r; };
const fmtDate    = (d: Date) => d.toISOString().slice(0, 10);
const isSameDay  = (a: Date, b: Date) => fmtDate(a) === fmtDate(b);

const startOfWeek = (d: Date) => {
  const r = new Date(d);
  const day = r.getDay();
  r.setDate(r.getDate() - (day === 0 ? 6 : day - 1));
  return r;
};

const dayLabel = (d: Date) =>
  d.toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" });

const getDateStr = (i: Intervention) => new Date(i.date).toISOString().slice(0, 10);
const getHeure   = (i: Intervention) => {
  const d = new Date(i.date);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};
const topPx = (heure: string) => {
  const [h, m] = heure.split(":").map(Number);
  return Math.max(0, ((h - HOURS[0]) + m / 60) * CELL_H);
};

// ─── Main Component ───────────────────────────────────────────────────────────

export default function PlanningPage() {
  const navigate    = useNavigate();
  const queryClient = useQueryClient();

  const TODAY = new Date();
  const [weekStart, setWeekStart] = useState(() => startOfWeek(TODAY));
  const [viewMode, setViewMode]   = useState<"Semaine" | "Mois">("Semaine");
  const [filterEmployeId, setFilterEmployeId] = useState("");
  const [filterType, setFilterType]           = useState("");
  const [filterStatut, setFilterStatut]       = useState("");
  const [dragging, setDragging]               = useState<string | null>(null);

  // ── Data ──────────────────────────────────────────────────────────────────
  const { data: intsData } = useQuery<{ items: Intervention[] }>({
    queryKey: ["interventions-planning"],
    queryFn: () => apiGet("/api/interventions?limit=500"),
  });

  const { data: employesData } = useQuery<{ items: Employe[] }>({
    queryKey: ["employes-list"],
    queryFn: () => apiGet("/api/employes?limit=200"),
  });

  const allInts = intsData?.items ?? [];
  const employes = employesData?.items ?? [];

  // ── Mutation (drag-drop) ──────────────────────────────────────────────────
  const moveMut = useMutation({
    mutationFn: ({ id, newDate }: { id: string; newDate: string }) =>
      apiPut(`/api/interventions/${id}`, { date: newDate }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["interventions-planning"] }),
    onError: () => toast.error("Impossible de déplacer l'intervention"),
  });

  // ── Filtered ──────────────────────────────────────────────────────────────
  const visible = allInts.filter(i => {
    if (filterEmployeId && i.employe?.id !== filterEmployeId) return false;
    if (filterType   && i.type   !== filterType)   return false;
    if (filterStatut && i.statut !== filterStatut) return false;
    return true;
  });

  const dayInts = (date: Date) =>
    visible.filter(i => getDateStr(i) === fmtDate(date));

  const weekDates = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

  const handleDrop = (date: Date, hour: number, e: React.DragEvent) => {
    e.preventDefault();
    if (!dragging) return;
    const newDatetime = `${fmtDate(date)}T${String(hour).padStart(2, "0")}:00:00.000Z`;
    moveMut.mutate({ id: dragging, newDate: newDatetime });
    setDragging(null);
  };

  // ── Header ────────────────────────────────────────────────────────────────
  const PlanningHeader = ({ title, onToday, onPrev, onNext }: {
    title: string; onToday: () => void; onPrev: () => void; onNext: () => void;
  }) => (
    <div className="flex items-center justify-between gap-4 flex-wrap">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Calendar size={22} className="text-violet-500" /> Planning
        </h1>
        <p className="text-sm text-muted-foreground mt-0.5">{title}</p>
      </div>
      <div className="flex items-center gap-2 flex-wrap">
        <select className="h-8 border border-border rounded-md px-3 text-sm bg-white"
          value={filterEmployeId} onChange={e => setFilterEmployeId(e.target.value)}>
          <option value="">Tous techniciens</option>
          {employes.map(e => (
            <option key={e.id} value={e.id}>{e.prenom} {e.nom}</option>
          ))}
        </select>
        <select className="h-8 border border-border rounded-md px-3 text-sm bg-white"
          value={filterType} onChange={e => setFilterType(e.target.value)}>
          <option value="">Tous types</option>
          {TYPES.map(t => <option key={t} value={t}>{TYPE_LABELS[t]}</option>)}
        </select>
        <select className="h-8 border border-border rounded-md px-3 text-sm bg-white"
          value={filterStatut} onChange={e => setFilterStatut(e.target.value)}>
          <option value="">Tous statuts</option>
          {STATUTS.map(s => <option key={s} value={s}>{STATUT_LABELS[s]}</option>)}
        </select>
        <div className="flex items-center border rounded-lg overflow-hidden h-8">
          <button onClick={onPrev} className="px-2 h-full hover:bg-muted border-r"><ChevronLeft size={14} /></button>
          <button onClick={onToday} className="px-3 h-full text-xs font-medium hover:bg-muted border-r">Aujourd'hui</button>
          <button onClick={onNext} className="px-2 h-full hover:bg-muted"><ChevronRight size={14} /></button>
        </div>
        <div className="flex items-center border rounded-lg overflow-hidden h-8">
          {(["Semaine", "Mois"] as const).map(v => (
            <button key={v} onClick={() => setViewMode(v)}
              className={`px-3 h-full text-xs font-medium transition-colors ${viewMode === v ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}>
              {v}
            </button>
          ))}
        </div>
        <Button size="sm" className="gap-1.5 h-8" onClick={() => navigate("/interventions")}>
          <Plus size={13} /> Nouvelle
        </Button>
      </div>
    </div>
  );

  // ── MONTH VIEW ────────────────────────────────────────────────────────────
  if (viewMode === "Mois") {
    const firstOfMonth = new Date(TODAY.getFullYear(), TODAY.getMonth(), 1);
    const gridStart    = startOfWeek(firstOfMonth);
    const cells        = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));

    return (
      <div className="p-6 space-y-4">
        <PlanningHeader
          title={TODAY.toLocaleDateString("fr-FR", { month: "long", year: "numeric" })}
          onToday={() => {}} onPrev={() => {}} onNext={() => {}}
        />
        <div className="rounded-xl border overflow-hidden bg-card">
          <div className="grid grid-cols-7 border-b text-center text-xs font-semibold text-muted-foreground uppercase tracking-wider">
            {DAY_LABELS.map(d => <div key={d} className="py-2.5 bg-muted/30">{d}</div>)}
          </div>
          <div className="grid grid-cols-7">
            {cells.map((date, idx) => {
              const isCurrentMonth = date.getMonth() === TODAY.getMonth();
              const isToday        = isSameDay(date, TODAY);
              const cellInts       = dayInts(date);
              return (
                <div key={idx}
                  className={`min-h-[110px] p-1.5 border-r border-b hover:bg-muted/10 cursor-pointer
                    ${!isCurrentMonth ? "opacity-40" : ""}
                    ${idx % 7 === 6 ? "border-r-0" : ""}
                    ${Math.floor(idx / 7) === 5 ? "border-b-0" : ""}
                  `}
                  onClick={() => { setWeekStart(startOfWeek(date)); setViewMode("Semaine"); }}>
                  <span className={`text-xs font-medium inline-flex items-center justify-center w-6 h-6 rounded-full ${
                    isToday ? "bg-primary text-primary-foreground" : "text-muted-foreground"
                  }`}>
                    {date.getDate()}
                  </span>
                  <div className="space-y-0.5 mt-0.5">
                    {cellInts.slice(0, 3).map(i => (
                      <div key={i.id}
                        className={`text-[10px] px-1.5 py-0.5 rounded truncate font-medium border ${TYPE_COLOR[i.type] ?? "bg-gray-100 border-gray-200"}`}
                        onClick={e => { e.stopPropagation(); navigate("/interventions?id=" + i.id); }}>
                        {getHeure(i)} {i.client.nom}
                      </div>
                    ))}
                    {cellInts.length > 3 && (
                      <p className="text-[10px] text-muted-foreground px-1">+{cellInts.length - 3} autres</p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // ── WEEK VIEW ─────────────────────────────────────────────────────────────
  return (
    <div className="p-6 space-y-4">
      <PlanningHeader
        title={`Semaine du ${dayLabel(weekDates[0])}`}
        onToday={() => setWeekStart(startOfWeek(TODAY))}
        onPrev={() => setWeekStart(w => addDays(w, -7))}
        onNext={() => setWeekStart(w => addDays(w, 7))}
      />
      <div className="rounded-xl border overflow-hidden bg-card">
        <div className="grid border-b" style={{ gridTemplateColumns: "60px repeat(7, 1fr)" }}>
          <div className="border-r bg-muted/30" />
          {weekDates.map((date, i) => {
            const isToday = isSameDay(date, TODAY);
            return (
              <div key={i} className={`py-2.5 text-center border-r last:border-r-0 ${isToday ? "bg-primary/5" : "bg-muted/20"}`}>
                <p className="text-[10px] uppercase text-muted-foreground font-semibold tracking-wider">{DAY_LABELS[i]}</p>
                <p className={`text-lg font-bold ${isToday ? "text-primary" : ""}`}>{date.getDate()}</p>
              </div>
            );
          })}
        </div>
        <div className="overflow-y-auto" style={{ maxHeight: "calc(100vh - 280px)" }}>
          <div className="grid relative" style={{ gridTemplateColumns: "60px repeat(7, 1fr)" }}>
            <div className="border-r bg-muted/10">
              {HOURS.map(h => (
                <div key={h} className="border-b text-right pr-2 text-[10px] text-muted-foreground"
                  style={{ height: CELL_H }}>
                  <span className="inline-block mt-1.5">{h}:00</span>
                </div>
              ))}
            </div>
            {weekDates.map((date, di) => {
              const isToday = isSameDay(date, TODAY);
              const colInts = dayInts(date);
              return (
                <div key={di}
                  className={`relative border-r last:border-r-0 ${isToday ? "bg-primary/[0.02]" : ""}`}
                  style={{ height: HOURS.length * CELL_H }}>
                  {HOURS.map(h => (
                    <div key={h} className="border-b hover:bg-muted/30 cursor-pointer" style={{ height: CELL_H }}
                      onClick={() => navigate(`/interventions?from=slot&date=${fmtDate(date)}&heure=${String(h).padStart(2, "0")}:00`)}
                      onDragOver={e => e.preventDefault()}
                      onDrop={e => handleDrop(date, h, e)} />
                  ))}
                  {colInts.map(i => {
                    const heure = getHeure(i);
                    return (
                      <div key={i.id} draggable
                        onDragStart={e => { e.stopPropagation(); setDragging(i.id); }}
                        onDragEnd={() => setDragging(null)}
                        style={{
                          position: "absolute",
                          top:    topPx(heure) + 1,
                          left:   3, right: 3,
                          height: Math.max((i.duree ?? 1) * CELL_H - 4, 22),
                        }}
                        className={`rounded border text-[10px] px-1.5 py-0.5 overflow-hidden cursor-pointer ${TYPE_COLOR[i.type] ?? "bg-gray-100 border-gray-200"} ${dragging === i.id ? "opacity-50" : ""}`}
                        onClick={() => navigate("/interventions?id=" + i.id)}>
                        <p className="font-bold truncate">{heure} {i.client.nom}</p>
                        <p className="truncate opacity-70">{TYPE_LABELS[i.type] ?? i.type}</p>
                        {i.employe && (
                          <p className="truncate opacity-70">{i.employe.prenom} {i.employe.nom}</p>
                        )}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
