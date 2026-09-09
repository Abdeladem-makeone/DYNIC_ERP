import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Clock, MapPin, User, ArrowLeft, Plus, ChevronLeft, ChevronRight, Trash2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { apiGet, apiPost, apiDelete } from "@/lib/api";

// ─── Types ────────────────────────────────────────────────────────────────────

interface RDV {
  id: string;
  titre: string;
  date: string;
  duree: string;
  lieu?: string | null;
  contact?: string | null;
  type: string;
  notes?: string | null;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

const toDateStr = (d: Date) => d.toISOString().slice(0, 10);
const todayStr = () => toDateStr(new Date());

const fmtHeure = (iso: string) =>
  new Date(iso).toLocaleTimeString("fr-MA", { hour: "2-digit", minute: "2-digit" });

const fmtDateLong = (iso: string) =>
  new Date(iso).toLocaleDateString("fr-MA", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

const addDays = (dateStr: string, days: number) => {
  const d = new Date(dateStr);
  d.setDate(d.getDate() + days);
  return toDateStr(d);
};

const emptyForm = (date: string) => ({
  titre: "", heure: "09:00", duree: "1h", lieu: "", contact: "", type: "Client", notes: "",
  dateStr: date,
});

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function RendezVousPage() {
  const qc = useQueryClient();
  const [selectedDate, setSelectedDate] = useState(todayStr());
  const [view, setView]   = useState<"list" | "form">("list");
  const [form, setForm]   = useState(emptyForm(selectedDate));

  const goList = () => { setView("list"); setForm(emptyForm(selectedDate)); };
  const set    = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  // ── Queries ────────────────────────────────────────────────────────────────

  const { data: rdvData, isLoading } = useQuery({
    queryKey: ["rendez-vous", selectedDate],
    queryFn: () => apiGet<{ items: RDV[]; total: number }>(`/api/rendez-vous?date=${selectedDate}`),
  });

  const rdvs = rdvData?.items ?? [];

  // ── Mutations ─────────────────────────────────────────────────────────────

  const createMut = useMutation({
    mutationFn: (data: Record<string, unknown>) => apiPost<RDV>("/api/rendez-vous", data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["rendez-vous"] });
      toast.success("Rendez-vous ajouté");
      goList();
    },
    onError: () => toast.error("Erreur lors de la création"),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => apiDelete(`/api/rendez-vous/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["rendez-vous"] });
      toast.success("Rendez-vous supprimé");
    },
    onError: () => toast.error("Erreur lors de la suppression"),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.titre || !form.heure) return;
    const fullDate = new Date(`${form.dateStr}T${form.heure}:00.000Z`).toISOString();
    createMut.mutate({
      titre:   form.titre,
      date:    fullDate,
      duree:   form.duree,
      lieu:    form.lieu   || undefined,
      contact: form.contact || undefined,
      type:    form.type,
      notes:   form.notes  || undefined,
    });
  };

  // ── Vue formulaire ────────────────────────────────────────────────────────

  if (view === "form") {
    return (
      <div>
        <div className="module-header">
          <div className="flex items-center gap-3">
            <button onClick={goList} className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors">
              <ArrowLeft size={16} /> Retour
            </button>
            <h1 className="module-title">Nouveau rendez-vous</h1>
          </div>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="bg-card rounded-xl border p-6 space-y-4 max-w-lg">
            <div className="space-y-1.5">
              <Label htmlFor="titre">Titre *</Label>
              <Input id="titre" value={form.titre} onChange={e => set("titre", e.target.value)} required placeholder="Objet du rendez-vous" autoFocus />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="dateStr">Date *</Label>
                <Input id="dateStr" type="date" value={form.dateStr} onChange={e => set("dateStr", e.target.value)} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="heure">Heure *</Label>
                <Input id="heure" type="time" value={form.heure} onChange={e => set("heure", e.target.value)} required />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Durée</Label>
              <Select value={form.duree} onValueChange={v => set("duree", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="15min">15 min</SelectItem>
                  <SelectItem value="30min">30 min</SelectItem>
                  <SelectItem value="45min">45 min</SelectItem>
                  <SelectItem value="1h">1h</SelectItem>
                  <SelectItem value="1h30">1h30</SelectItem>
                  <SelectItem value="2h">2h</SelectItem>
                  <SelectItem value="3h">3h</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="lieu">Lieu</Label>
              <Input id="lieu" value={form.lieu} onChange={e => set("lieu", e.target.value)} placeholder="Adresse ou Visioconférence" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="contact">Contact</Label>
                <Input id="contact" value={form.contact} onChange={e => set("contact", e.target.value)} placeholder="Nom du participant" />
              </div>
              <div className="space-y-1.5">
                <Label>Type</Label>
                <Select value={form.type} onValueChange={v => set("type", v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Client">Client</SelectItem>
                    <SelectItem value="Interne">Interne</SelectItem>
                    <SelectItem value="Fournisseur">Fournisseur</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="flex justify-between items-center pt-2">
              <Button type="button" variant="outline" onClick={goList}>Annuler</Button>
              <Button type="submit" disabled={createMut.isPending}>
                {createMut.isPending ? "Enregistrement…" : "Enregistrer"}
              </Button>
            </div>
          </div>
        </form>
      </div>
    );
  }

  // ── Vue liste ─────────────────────────────────────────────────────────────

  return (
    <div>
      <div className="module-header">
        <h1 className="module-title">Rendez-vous</h1>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1">
            <button onClick={() => setSelectedDate(d => addDays(d, -1))} className="p-1.5 rounded hover:bg-muted text-muted-foreground">
              <ChevronLeft size={16} />
            </button>
            <Input type="date" value={selectedDate} onChange={e => setSelectedDate(e.target.value)} className="h-8 w-36 text-sm text-center" />
            <button onClick={() => setSelectedDate(d => addDays(d, 1))} className="p-1.5 rounded hover:bg-muted text-muted-foreground">
              <ChevronRight size={16} />
            </button>
            {selectedDate !== todayStr() && (
              <button onClick={() => setSelectedDate(todayStr())} className="text-xs text-primary hover:underline ml-1">
                Aujourd'hui
              </button>
            )}
          </div>
          <Button size="sm" onClick={() => { setForm(emptyForm(selectedDate)); setView("form"); }} className="gap-1.5 h-8">
            <Plus size={14} /> Nouveau RDV
          </Button>
        </div>
      </div>

      <p className="text-sm text-muted-foreground mb-4 capitalize">{fmtDateLong(selectedDate + "T12:00:00")}</p>

      {isLoading ? (
        <div className="bg-card rounded-xl border p-8 text-center text-muted-foreground text-sm">Chargement…</div>
      ) : rdvs.length === 0 ? (
        <div className="bg-card rounded-xl border p-10 text-center text-muted-foreground">
          <Clock size={32} className="mx-auto mb-3 opacity-30" />
          <p className="text-sm">Aucun rendez-vous ce jour.</p>
          <Button size="sm" variant="outline" className="mt-3 gap-1.5" onClick={() => { setForm(emptyForm(selectedDate)); setView("form"); }}>
            <Plus size={13} /> Planifier un RDV
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          {rdvs.map(r => (
            <div key={r.id} className="bg-card rounded-xl border p-5 flex items-start gap-5 hover:shadow-sm transition-shadow group">
              <div className="text-center min-w-[60px]">
                <p className="text-lg font-bold text-primary">{fmtHeure(r.date)}</p>
                <p className="text-xs text-muted-foreground">{r.duree}</p>
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="font-semibold text-foreground">{r.titre}</h3>
                <div className="flex flex-wrap gap-4 mt-2 text-sm text-muted-foreground">
                  {r.lieu    && <span className="flex items-center gap-1"><MapPin size={13} />{r.lieu}</span>}
                  {r.contact && <span className="flex items-center gap-1"><User size={13} />{r.contact}</span>}
                  <span className="flex items-center gap-1"><Clock size={13} />{r.duree}</span>
                </div>
                {r.notes && <p className="text-xs text-muted-foreground mt-1 italic">{r.notes}</p>}
              </div>
              <div className="flex items-center gap-2">
                <span className={r.type === "Client" ? "badge-primary" : r.type === "Interne" ? "badge-info" : "badge-warning"}>{r.type}</span>
                <button
                  onClick={() => deleteMut.mutate(r.id)}
                  className="opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-red-500 p-1"
                  title="Supprimer"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
