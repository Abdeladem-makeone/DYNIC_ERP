import { useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Plus, Download, TrendingUp, Banknote, CheckCircle, XCircle,
  Send, ChevronRight, User, ArrowLeft, Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";
import { apiGet, apiPost, apiPut, apiDelete } from "@/lib/api";

// ─── Types ────────────────────────────────────────────────────────────────────

type EtapeDB = "PROSPECT" | "QUALIFICATION" | "PROPOSITION" | "NEGOCIATION" | "GAGNE" | "PERDU";

interface Opportunite {
  id: string;
  clientNom: string;
  montant: string | number;
  date: string;
  responsable: string;
  etape: EtapeDB;
  description?: string | null;
  probabilite: number;
}

// ─── Config étapes ────────────────────────────────────────────────────────────

const ETAPES: { id: EtapeDB; label: string; color: string; dot: string; bg: string }[] = [
  { id: "PROSPECT",      label: "Prospect",      color: "text-slate-600",   dot: "bg-slate-400",   bg: "bg-slate-50 dark:bg-slate-900/30" },
  { id: "QUALIFICATION", label: "Qualification", color: "text-blue-600",    dot: "bg-blue-500",    bg: "bg-blue-50 dark:bg-blue-900/20" },
  { id: "PROPOSITION",   label: "Proposition",   color: "text-purple-600",  dot: "bg-purple-500",  bg: "bg-purple-50 dark:bg-purple-900/20" },
  { id: "NEGOCIATION",   label: "Négociation",   color: "text-amber-600",   dot: "bg-amber-500",   bg: "bg-amber-50 dark:bg-amber-900/20" },
  { id: "GAGNE",         label: "Gagné",         color: "text-emerald-600", dot: "bg-emerald-500", bg: "bg-emerald-50 dark:bg-emerald-900/20" },
  { id: "PERDU",         label: "Perdu",         color: "text-red-500",     dot: "bg-red-400",     bg: "bg-red-50 dark:bg-red-900/20" },
];

const ETAPE_LABEL: Record<EtapeDB, string> = Object.fromEntries(
  ETAPES.map(e => [e.id, e.label])
) as Record<EtapeDB, string>;

const fmt = (n: number) =>
  new Intl.NumberFormat("fr-MA", { maximumFractionDigits: 0 }).format(n) + " MAD";

// ─── Formulaire nouvelle opportunité ─────────────────────────────────────────

const emptyForm = () => ({
  clientNom: "",
  montant: "",
  date: new Date().toISOString().slice(0, 10),
  responsable: "",
  etape: "PROSPECT" as EtapeDB,
  description: "",
  probabilite: 0,
});

function NouvelleOppForm({
  onAdd,
  onCancel,
  isPending,
}: {
  onAdd: (data: ReturnType<typeof emptyForm>) => void;
  onCancel: () => void;
  isPending: boolean;
}) {
  const [form, setForm] = useState(emptyForm());
  const set = (k: string, v: string | number) => setForm(f => ({ ...f, [k]: v }));

  return (
    <div className="bg-card border rounded-xl p-5 space-y-4">
      <div className="flex items-center gap-2">
        <button onClick={onCancel} className="text-muted-foreground hover:text-foreground transition-colors">
          <ArrowLeft size={16} />
        </button>
        <h3 className="text-sm font-semibold">Nouvelle opportunité</h3>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="space-y-1.5">
          <Label>Client *</Label>
          <Input
            placeholder="Nom du client"
            value={form.clientNom}
            onChange={e => set("clientNom", e.target.value)}
            autoFocus
          />
        </div>
        <div className="space-y-1.5">
          <Label>Montant (MAD)</Label>
          <Input
            type="number"
            placeholder="0"
            value={form.montant}
            onChange={e => set("montant", e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label>Responsable</Label>
          <Input
            placeholder="Nom du responsable"
            value={form.responsable}
            onChange={e => set("responsable", e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label>Étape</Label>
          <Select value={form.etape} onValueChange={v => set("etape", v)}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {ETAPES.map(e => (
                <SelectItem key={e.id} value={e.id}>{e.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="sm:col-span-3 space-y-1.5">
          <Label>Description</Label>
          <Input
            placeholder="Objet de l'opportunité"
            value={form.description}
            onChange={e => set("description", e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label>Date</Label>
          <Input type="date" value={form.date} onChange={e => set("date", e.target.value)} />
        </div>
      </div>
      <div className="flex gap-2 justify-end">
        <Button type="button" size="sm" variant="outline" onClick={onCancel}>Annuler</Button>
        <Button
          size="sm"
          onClick={() => { if (!form.clientNom) return; onAdd(form); }}
          disabled={!form.clientNom || isPending}
        >
          {isPending ? "Ajout…" : "Ajouter"}
        </Button>
      </div>
    </div>
  );
}

// ─── Carte opportunité ────────────────────────────────────────────────────────

function OppCard({
  opp, onDragStart, onDragEnd, onClick,
}: {
  opp: Opportunite;
  onDragStart: () => void;
  onDragEnd: () => void;
  onClick: () => void;
}) {
  const initials = opp.clientNom.split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase();
  const resp = opp.responsable.split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase();

  return (
    <div
      draggable
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onClick={onClick}
      className="bg-card border rounded-lg p-3 cursor-grab active:cursor-grabbing hover:shadow-md hover:border-primary/30 transition-all select-none space-y-2.5"
    >
      <div className="flex items-center gap-2">
        <div className="w-7 h-7 rounded-md bg-primary/10 flex items-center justify-center text-primary text-[10px] font-bold shrink-0">
          {initials}
        </div>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-foreground truncate">{opp.clientNom}</p>
          {opp.description && (
            <p className="text-[10px] text-muted-foreground truncate leading-tight">{opp.description}</p>
          )}
        </div>
      </div>
      <div className="flex items-center justify-between">
        <span className="text-sm font-bold text-emerald-600">{fmt(Number(opp.montant))}</span>
        <span className="text-[10px] text-muted-foreground">
          {opp.date.slice(0, 10).slice(5).replace("-", "/")}
        </span>
      </div>
      <div className="flex items-center gap-1.5">
        <div className="w-5 h-5 rounded-full bg-muted flex items-center justify-center text-[9px] font-semibold text-muted-foreground">
          {resp}
        </div>
        <span className="text-[10px] text-muted-foreground truncate">{opp.responsable.split(" ")[0]}</span>
      </div>
    </div>
  );
}

// ─── Page principale ──────────────────────────────────────────────────────────

export default function PipelinePage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [adding, setAdding] = useState(false);
  const [dragOverEtape, setDragOverEtape] = useState<EtapeDB | null>(null);
  const [filterResp, setFilterResp] = useState("tous");
  const [selectedOpp, setSelectedOpp] = useState<Opportunite | null>(null);
  const dragId = useRef<string | null>(null);

  // ── Queries ────────────────────────────────────────────────────────────────

  const { data, isLoading } = useQuery({
    queryKey: ["opportunites"],
    queryFn: () => apiGet<{ items: Opportunite[]; total: number }>("/api/opportunites?limit=200"),
  });

  const opps = data?.items ?? [];

  // ── Mutations ─────────────────────────────────────────────────────────────

  const createMut = useMutation({
    mutationFn: (body: Record<string, unknown>) => apiPost<Opportunite>("/api/opportunites", body),
    onSuccess: (opp) => {
      qc.invalidateQueries({ queryKey: ["opportunites"] });
      toast.success(`Opportunité "${opp.clientNom}" ajoutée`);
      setAdding(false);
    },
    onError: () => toast.error("Erreur lors de la création"),
  });

  const updateMut = useMutation({
    mutationFn: ({ id, ...body }: { id: string } & Record<string, unknown>) =>
      apiPut<Opportunite>(`/api/opportunites/${id}`, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["opportunites"] }),
    onError: () => toast.error("Erreur lors du déplacement"),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => apiDelete(`/api/opportunites/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["opportunites"] });
      setSelectedOpp(null);
      toast.success("Opportunité supprimée");
    },
    onError: () => toast.error("Erreur lors de la suppression"),
  });

  // ── Filtrage ───────────────────────────────────────────────────────────────

  const responsables = [...new Set(opps.map(o => o.responsable).filter(Boolean))].sort();
  const filtered = filterResp === "tous" ? opps : opps.filter(o => o.responsable === filterResp);

  // ── KPIs ──────────────────────────────────────────────────────────────────

  const prospects  = opps.filter(o => o.etape === "PROSPECT").length;
  const enCours    = opps.filter(o => ["QUALIFICATION", "PROPOSITION", "NEGOCIATION"].includes(o.etape)).length;
  const gagnes     = opps.filter(o => o.etape === "GAGNE").length;
  const perdus     = opps.filter(o => o.etape === "PERDU").length;
  const tauxConv   = gagnes + perdus > 0 ? Math.round((gagnes / (gagnes + perdus)) * 100) : 0;
  const caEstime   = opps.filter(o => o.etape !== "PERDU").reduce((s, o) => s + Number(o.montant), 0);

  // ── Handlers ──────────────────────────────────────────────────────────────

  const handleAdd = (form: ReturnType<typeof emptyForm>) => {
    createMut.mutate({
      clientNom:   form.clientNom,
      montant:     form.montant ? Number(form.montant) : 0,
      date:        form.date,
      responsable: form.responsable,
      etape:       form.etape,
      description: form.description || undefined,
      probabilite: form.probabilite,
    });
  };

  const handleDrop = (etape: EtapeDB) => {
    if (!dragId.current) return;
    const id = dragId.current;
    updateMut.mutate({ id, etape });
    toast.success(`Déplacé vers "${ETAPE_LABEL[etape]}"`);
    dragId.current = null;
    setDragOverEtape(null);
  };

  return (
    <div className="space-y-5">

      {/* ── Header ── */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <h1 className="text-xl font-bold text-foreground">Pipeline commercial</h1>
        <div className="flex items-center gap-2">
          <Select value={filterResp} onValueChange={setFilterResp}>
            <SelectTrigger className="h-8 w-44 text-sm">
              <SelectValue placeholder="Responsable" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="tous">Tous les responsables</SelectItem>
              {responsables.map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}
            </SelectContent>
          </Select>
          <Button size="sm" variant="outline" className="gap-1.5 h-8" onClick={() => toast.info("Export en cours...")}>
            <Download size={13} /> Exporter
          </Button>
          <Button size="sm" className="gap-1.5 h-8" onClick={() => { setAdding(true); setSelectedOpp(null); }}>
            <Plus size={14} /> Opportunité
          </Button>
        </div>
      </div>

      {/* ── KPIs ── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: "Prospects",       value: prospects,      color: "text-slate-600" },
          { label: "Devis en cours",  value: enCours,        color: "text-blue-600" },
          { label: "Taux conversion", value: `${tauxConv}%`, color: "text-emerald-600" },
          { label: "CA estimé",       value: fmt(caEstime),  color: "text-amber-600" },
        ].map(k => (
          <div key={k.label} className="bg-card border rounded-xl px-4 py-3 flex items-center gap-3">
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">{k.label}</p>
              <p className={`text-sm font-bold truncate ${k.color}`}>{String(k.value)}</p>
            </div>
          </div>
        ))}
      </div>

      {/* ── Formulaire ajout ── */}
      {adding && (
        <NouvelleOppForm
          onAdd={handleAdd}
          onCancel={() => setAdding(false)}
          isPending={createMut.isPending}
        />
      )}

      {/* ── Kanban ── */}
      {isLoading ? (
        <div className="bg-card border rounded-xl p-8 text-center text-muted-foreground text-sm">Chargement…</div>
      ) : (
        <div className="overflow-x-auto pb-2">
          <div className="flex gap-3 min-w-[900px]">
            {ETAPES.map(etape => {
              const cards = filtered.filter(o => o.etape === etape.id);
              const total = cards.reduce((s, o) => s + Number(o.montant), 0);
              const isOver = dragOverEtape === etape.id;

              return (
                <div key={etape.id} className="flex-1 min-w-[150px]">
                  <div className="flex items-center justify-between mb-2 px-1">
                    <div className="flex items-center gap-1.5">
                      <div className={`w-2 h-2 rounded-full ${etape.dot}`} />
                      <span className={`text-xs font-semibold ${etape.color}`}>{etape.label}</span>
                      <span className="text-[10px] bg-muted text-muted-foreground rounded-full px-1.5 py-0.5 font-medium">{cards.length}</span>
                    </div>
                    {total > 0 && <span className="text-[10px] text-muted-foreground font-medium">{fmt(total)}</span>}
                  </div>

                  <div
                    onDragOver={e => { e.preventDefault(); setDragOverEtape(etape.id); }}
                    onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragOverEtape(null); }}
                    onDrop={e => { e.preventDefault(); handleDrop(etape.id); }}
                    className={`min-h-[200px] rounded-xl p-2 space-y-2 transition-colors ${etape.bg} ${isOver ? "ring-2 ring-primary/40 ring-inset" : ""}`}
                  >
                    {cards.map(opp => (
                      <OppCard
                        key={opp.id}
                        opp={opp}
                        onDragStart={() => { dragId.current = opp.id; }}
                        onDragEnd={() => { dragId.current = null; setDragOverEtape(null); }}
                        onClick={() => setSelectedOpp(opp === selectedOpp ? null : opp)}
                      />
                    ))}
                    {cards.length === 0 && (
                      <div className="flex items-center justify-center h-16 text-[11px] text-muted-foreground/50 italic">
                        Glisser ici
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── Detail fiche ── */}
      {selectedOpp && (
        <div className="bg-card border rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-foreground">{selectedOpp.clientNom}</h3>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={() => navigate("/vente/crm")}>
                <User size={12} /> Fiche client
              </Button>
              <Button size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={() => navigate("/vente/devis?new=1")}>
                <Send size={12} /> Créer devis
              </Button>
              <button
                onClick={() => deleteMut.mutate(selectedOpp.id)}
                disabled={deleteMut.isPending}
                className="text-muted-foreground hover:text-red-500 transition-colors ml-1"
                title="Supprimer"
              >
                <Trash2 size={15} />
              </button>
              <button onClick={() => setSelectedOpp(null)} className="text-muted-foreground hover:text-foreground ml-1">
                <XCircle size={16} />
              </button>
            </div>
          </div>
          <Separator />
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
            <div>
              <p className="text-xs text-muted-foreground mb-0.5">Montant</p>
              <p className="font-semibold text-emerald-600">{fmt(Number(selectedOpp.montant))}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground mb-0.5">Étape</p>
              <p className="font-medium">{ETAPE_LABEL[selectedOpp.etape]}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground mb-0.5">Responsable</p>
              <p className="font-medium">{selectedOpp.responsable}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground mb-0.5">Date</p>
              <p className="font-medium">{selectedOpp.date.slice(0, 10)}</p>
            </div>
          </div>
          {selectedOpp.description && (
            <p className="text-sm text-muted-foreground">{selectedOpp.description}</p>
          )}
        </div>
      )}

      {/* ── Activité récente (placeholder) ── */}
      <div className="bg-card border rounded-xl p-5">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold text-foreground">Activité récente</h2>
        </div>
        <div className="flex flex-col items-center justify-center py-6 text-muted-foreground/50">
          <ChevronRight size={24} className="mb-2 opacity-30" />
          <p className="text-xs">Aucune activité enregistrée.</p>
        </div>
      </div>

    </div>
  );
}
