import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Factory, Clock, CheckCircle, AlertTriangle, ArrowLeft, Plus,
  Play, Pause, PackagePlus, Eye, Search, X,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "@/components/ui/sonner";
import { apiGet, apiPost, apiPut } from "@/lib/api";

// ─── Types ────────────────────────────────────────────────────────────────────

type OFStatut = "PLANIFIE" | "EN_COURS" | "EN_PAUSE" | "TERMINE" | "EN_RETARD";

interface OF {
  id: string;
  ref: string;
  produit: string;
  clientNom?: string | null;
  quantite: string | number;
  bom?: string | null;
  debut: string;
  fin: string;
  statut: OFStatut;
  progression: number;
  notes?: string | null;
}

const STATUT_LABELS: Record<OFStatut, string> = {
  PLANIFIE:   "Planifié",
  EN_COURS:   "En cours",
  EN_PAUSE:   "En pause",
  TERMINE:    "Terminé",
  EN_RETARD:  "En retard",
};

const STATUT_BADGE: Record<OFStatut, string> = {
  PLANIFIE:   "badge-primary",
  EN_COURS:   "badge-info",
  EN_PAUSE:   "badge-warning",
  TERMINE:    "badge-success",
  EN_RETARD:  "badge-destructive",
};

const today = () => new Date().toISOString().slice(0, 10);
const inDays = (d: number) => new Date(Date.now() + d * 86400000).toISOString().slice(0, 10);
const fmtDate = (iso?: string) => iso ? new Date(iso).toLocaleDateString("fr-MA") : "—";

const emptyForm = () => ({
  produit: "", clientNom: "", quantite: "", bom: "",
  debut: today(), fin: inDays(14), statut: "PLANIFIE" as OFStatut, notes: "",
});

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function FabricationPage() {
  const qc = useQueryClient();
  const [view, setView] = useState<"list" | "form" | "detail">("list");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm());
  const [search, setSearch] = useState("");
  const [filterStatut, setFilterStatut] = useState("tous");

  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));
  const goList = () => { setView("list"); setForm(emptyForm()); setSelectedId(null); };

  // ── Queries ────────────────────────────────────────────────────────────────

  const params = new URLSearchParams({ limit: "100" });
  if (search) params.set("search", search);
  if (filterStatut !== "tous") params.set("statut", filterStatut);

  const { data: ofData, isLoading } = useQuery({
    queryKey: ["fabrication", search, filterStatut],
    queryFn: () => apiGet<{ items: OF[]; total: number }>(`/api/fabrication?${params}`),
  });

  const { data: selectedOF } = useQuery({
    queryKey: ["of", selectedId],
    queryFn: () => apiGet<OF>(`/api/fabrication/${selectedId}`),
    enabled: !!selectedId,
  });

  const ordres = ofData?.items ?? [];

  // ── Mutations ─────────────────────────────────────────────────────────────

  const createMut = useMutation({
    mutationFn: (data: Record<string, unknown>) => apiPost<OF>("/api/fabrication", data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["fabrication"] });
      toast.success("Ordre de fabrication créé");
      goList();
    },
    onError: () => toast.error("Erreur lors de la création"),
  });

  const updateMut = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Record<string, unknown> }) =>
      apiPut<OF>(`/api/fabrication/${id}`, data),
    onSuccess: (_, { id }) => {
      qc.invalidateQueries({ queryKey: ["fabrication"] });
      qc.invalidateQueries({ queryKey: ["of", id] });
      toast.success("Ordre mis à jour");
    },
    onError: () => toast.error("Erreur lors de la mise à jour"),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.produit || !form.quantite) return;
    createMut.mutate({
      produit:    form.produit,
      clientNom:  form.clientNom || undefined,
      quantite:   Number(form.quantite),
      bom:        form.bom || undefined,
      debut:      form.debut,
      fin:        form.fin,
      statut:     form.statut,
      notes:      form.notes || undefined,
    });
  };

  const changeStatut = (id: string, statut: OFStatut, progression?: number) => {
    updateMut.mutate({ id, data: { statut, ...(progression !== undefined ? { progression } : {}) } });
  };

  // KPIs
  const enCours  = ordres.filter(o => o.statut === "EN_COURS").length;
  const termines = ordres.filter(o => o.statut === "TERMINE").length;
  const enRetard = ordres.filter(o => o.statut === "EN_RETARD").length;
  const actifs   = ordres.filter(o => o.statut !== "TERMINE").length;

  // ── Vue formulaire ────────────────────────────────────────────────────────

  if (view === "form") {
    return (
      <div>
        <div className="module-header">
          <div className="flex items-center gap-3">
            <button onClick={goList} className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors">
              <ArrowLeft size={16} /> Retour
            </button>
            <h1 className="module-title">Nouvel ordre de fabrication</h1>
          </div>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="bg-card rounded-xl border p-6 space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="produit">Produit à fabriquer *</Label>
                <Input id="produit" value={form.produit} onChange={e => set("produit", e.target.value)} required placeholder="Nom du produit" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="clientNom">Client</Label>
                <Input id="clientNom" value={form.clientNom} onChange={e => set("clientNom", e.target.value)} placeholder="Client concerné" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="quantite">Quantité *</Label>
                <Input id="quantite" type="number" min="1" value={form.quantite} onChange={e => set("quantite", e.target.value)} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="bom">Référence BOM</Label>
                <Input id="bom" value={form.bom} onChange={e => set("bom", e.target.value)} placeholder="ex: BOM-LED-3x2" />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="debut">Date de début *</Label>
                <Input id="debut" type="date" value={form.debut} onChange={e => set("debut", e.target.value)} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="fin">Date de fin prévue *</Label>
                <Input id="fin" type="date" value={form.fin} onChange={e => set("fin", e.target.value)} required />
              </div>
              <div className="space-y-1.5">
                <Label>Statut initial</Label>
                <Select value={form.statut} onValueChange={v => set("statut", v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="PLANIFIE">Planifié</SelectItem>
                    <SelectItem value="EN_COURS">En cours</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="notes">Notes</Label>
              <Input id="notes" value={form.notes} onChange={e => set("notes", e.target.value)} placeholder="Instructions, priorités…" />
            </div>
            <div className="flex justify-between items-center pt-2">
              <Button type="button" variant="outline" onClick={goList}>Annuler</Button>
              <Button type="submit" disabled={createMut.isPending} className="gap-1.5">
                <Factory size={14} /> {createMut.isPending ? "Création…" : "Lancer la fabrication"}
              </Button>
            </div>
          </div>
        </form>
      </div>
    );
  }

  // ── Vue détail ────────────────────────────────────────────────────────────

  if (view === "detail" && selectedId) {
    const o = selectedOF;
    if (!o) {
      return (
        <div>
          <div className="module-header">
            <button onClick={goList} className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
              <ArrowLeft size={16} /> Retour
            </button>
          </div>
          <div className="bg-card rounded-xl border p-8 text-center text-muted-foreground">Chargement…</div>
        </div>
      );
    }
    return (
      <div>
        <div className="module-header">
          <div className="flex items-center gap-3">
            <button onClick={goList} className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors">
              <ArrowLeft size={16} /> Retour
            </button>
            <div>
              <h1 className="module-title">{o.ref}</h1>
              <p className="text-sm text-muted-foreground">{o.produit}{o.clientNom ? ` — ${o.clientNom}` : ""}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {o.statut === "PLANIFIE" && (
              <Button size="sm" className="gap-1.5 bg-blue-600 hover:bg-blue-700" onClick={() => changeStatut(o.id, "EN_COURS")}>
                <Play size={13} /> Démarrer
              </Button>
            )}
            {o.statut === "EN_COURS" && (
              <Button size="sm" variant="outline" className="gap-1.5" onClick={() => changeStatut(o.id, "EN_PAUSE")}>
                <Pause size={13} /> Pause
              </Button>
            )}
            {o.statut === "EN_PAUSE" && (
              <Button size="sm" className="gap-1.5 bg-blue-600 hover:bg-blue-700" onClick={() => changeStatut(o.id, "EN_COURS")}>
                <Play size={13} /> Reprendre
              </Button>
            )}
            {(o.statut === "EN_COURS" || o.statut === "EN_RETARD") && (
              <Button size="sm" className="gap-1.5 bg-emerald-600 hover:bg-emerald-700" onClick={() => changeStatut(o.id, "TERMINE", 100)}>
                <CheckCircle size={13} /> Terminer
              </Button>
            )}
            {o.statut === "TERMINE" && (
              <Button size="sm" variant="outline" className="gap-1.5" onClick={() => toast.success(`${Number(o.quantite)} × ${o.produit} ajoutés au stock`)}>
                <PackagePlus size={13} /> Ajouter au stock
              </Button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-5">
          <div className="col-span-2 space-y-4">
            <div className="bg-card border rounded-xl p-5 space-y-3">
              <p className="text-xs font-semibold uppercase text-muted-foreground tracking-wider">Informations</p>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div><span className="text-muted-foreground">Client</span><p className="font-medium text-foreground mt-0.5">{o.clientNom || "—"}</p></div>
                <div><span className="text-muted-foreground">Quantité</span><p className="font-bold text-foreground mt-0.5 text-lg">{Number(o.quantite)}</p></div>
                <div><span className="text-muted-foreground">Référence BOM</span><p className="font-mono font-medium text-foreground mt-0.5">{o.bom || "—"}</p></div>
                <div><span className="text-muted-foreground">Statut</span><p className="mt-0.5"><span className={STATUT_BADGE[o.statut]}>{STATUT_LABELS[o.statut]}</span></p></div>
                <div><span className="text-muted-foreground">Date début</span><p className="font-medium text-foreground mt-0.5">{fmtDate(o.debut)}</p></div>
                <div><span className="text-muted-foreground">Date fin prévue</span><p className="font-medium text-foreground mt-0.5">{fmtDate(o.fin)}</p></div>
              </div>
              {o.notes && <p className="text-sm text-muted-foreground border-t pt-3">{o.notes}</p>}
            </div>

            <div className="bg-card border rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase text-muted-foreground tracking-wider">Progression</p>
                <span className="text-lg font-bold text-foreground">{o.progression}%</span>
              </div>
              <div className="h-3 bg-muted rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${o.statut === "TERMINE" ? "bg-emerald-500" : o.statut === "EN_RETARD" ? "bg-red-500" : "bg-primary"}`}
                  style={{ width: `${o.progression}%` }}
                />
              </div>
              {o.statut === "EN_COURS" && (
                <div className="flex gap-2">
                  {[25, 50, 75, 100].map(p => (
                    <Button key={p} size="sm" variant="outline" className="flex-1 h-7 text-xs"
                      onClick={() => {
                        changeStatut(o.id, p === 100 ? "TERMINE" : "EN_COURS", p);
                        toast.success(`Progression mise à jour : ${p}%`);
                      }}>
                      {p}%
                    </Button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="space-y-4">
            <div className="bg-card border rounded-xl p-5 space-y-3">
              <p className="text-xs font-semibold uppercase text-muted-foreground tracking-wider">Impact stock</p>
              <p className="text-sm text-muted-foreground">
                À la fin de l'OF, <strong className="text-foreground">{Number(o.quantite)} × {o.produit}</strong> seront ajoutés au stock.
              </p>
              {o.statut === "TERMINE" && (
                <Button size="sm" className="w-full gap-1.5 bg-emerald-600 hover:bg-emerald-700"
                  onClick={() => toast.success(`${Number(o.quantite)} × ${o.produit} ajoutés au stock`)}>
                  <PackagePlus size={13} /> Ajouter au stock
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ── Vue liste ─────────────────────────────────────────────────────────────

  return (
    <div>
      <div className="module-header">
        <h1 className="module-title">Fabrication</h1>
        <Button size="sm" className="gap-1.5 h-8" onClick={() => setView("form")}>
          <Plus size={14} /> Lancer fabrication
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
        <div className="bg-card border rounded-xl p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-500/10 flex items-center justify-center"><Factory size={18} className="text-blue-600" /></div>
          <div><p className="text-xs text-muted-foreground">Ordres actifs</p><p className="text-lg font-bold text-foreground">{actifs}</p></div>
        </div>
        <div className="bg-card border rounded-xl p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-cyan-500/10 flex items-center justify-center"><Clock size={18} className="text-cyan-600" /></div>
          <div><p className="text-xs text-muted-foreground">En cours</p><p className="text-lg font-bold text-foreground">{enCours}</p></div>
        </div>
        <div className="bg-card border rounded-xl p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 flex items-center justify-center"><CheckCircle size={18} className="text-emerald-600" /></div>
          <div><p className="text-xs text-muted-foreground">Terminés</p><p className="text-lg font-bold text-foreground">{termines}</p></div>
        </div>
        <div className="bg-card border rounded-xl p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-red-500/10 flex items-center justify-center"><AlertTriangle size={18} className="text-red-500" /></div>
          <div><p className="text-xs text-muted-foreground">En retard</p><p className="text-lg font-bold text-foreground">{enRetard}</p></div>
        </div>
      </div>

      <div className="flex items-center gap-2 mb-4 flex-wrap">
        <div className="relative flex-1 min-w-[180px] max-w-xs">
          <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input placeholder="Produit, client, réf…" value={search} onChange={e => setSearch(e.target.value)} className="pl-8 h-8 text-sm" />
        </div>
        <Select value={filterStatut} onValueChange={setFilterStatut}>
          <SelectTrigger className="h-8 w-36 text-sm"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="tous">Tous statuts</SelectItem>
            {(Object.keys(STATUT_LABELS) as OFStatut[]).map(s => (
              <SelectItem key={s} value={s}>{STATUT_LABELS[s]}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        {(search || filterStatut !== "tous") && (
          <button onClick={() => { setSearch(""); setFilterStatut("tous"); }} className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1">
            <X size={12} /> Réinitialiser
          </button>
        )}
        <span className="text-xs text-muted-foreground ml-auto">{ofData?.total ?? 0} ordre{(ofData?.total ?? 0) !== 1 ? "s" : ""}</span>
      </div>

      {isLoading ? (
        <div className="bg-card rounded-xl border p-8 text-center text-muted-foreground text-sm">Chargement…</div>
      ) : ordres.length === 0 ? (
        <div className="bg-card rounded-xl border p-8 text-center text-muted-foreground text-sm">
          Aucun ordre de fabrication. Créez-en un via « Lancer fabrication ».
        </div>
      ) : (
        <div className="bg-card rounded-xl border">
          <table className="data-table">
            <thead>
              <tr><th>Réf.</th><th>Produit</th><th>Client</th><th>Qté</th><th>Progression</th><th>Fin prévue</th><th>Statut</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {ordres.map(o => (
                <tr key={o.id}>
                  <td className="font-medium text-foreground text-sm">{o.ref}</td>
                  <td className="font-medium text-foreground">{o.produit}</td>
                  <td className="text-sm text-muted-foreground">{o.clientNom || "—"}</td>
                  <td className="text-center font-medium">{Number(o.quantite)}</td>
                  <td>
                    <div className="flex items-center gap-2">
                      <div className="h-1.5 w-20 bg-muted rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${o.statut === "TERMINE" ? "bg-emerald-500" : o.statut === "EN_RETARD" ? "bg-red-500" : "bg-primary"}`}
                          style={{ width: `${o.progression}%` }}
                        />
                      </div>
                      <span className="text-xs text-muted-foreground">{o.progression}%</span>
                    </div>
                  </td>
                  <td className="text-sm text-muted-foreground">{fmtDate(o.fin)}</td>
                  <td><span className={STATUT_BADGE[o.statut]}>{STATUT_LABELS[o.statut]}</span></td>
                  <td>
                    <div className="flex items-center gap-0.5">
                      <button onClick={() => { setSelectedId(o.id); setView("detail"); }} title="Voir" className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors">
                        <Eye size={14} />
                      </button>
                      {(o.statut === "PLANIFIE" || o.statut === "EN_PAUSE") && (
                        <button onClick={() => changeStatut(o.id, "EN_COURS")} title="Démarrer" className="p-1.5 rounded hover:bg-blue-50 text-muted-foreground hover:text-blue-600 transition-colors">
                          <Play size={14} />
                        </button>
                      )}
                      {o.statut === "EN_COURS" && (
                        <button onClick={() => changeStatut(o.id, "EN_PAUSE")} title="Pause" className="p-1.5 rounded hover:bg-amber-50 text-muted-foreground hover:text-amber-600 transition-colors">
                          <Pause size={14} />
                        </button>
                      )}
                      {(o.statut === "EN_COURS" || o.statut === "EN_RETARD") && (
                        <button onClick={() => changeStatut(o.id, "TERMINE", 100)} title="Terminer" className="p-1.5 rounded hover:bg-emerald-50 text-muted-foreground hover:text-emerald-600 transition-colors">
                          <CheckCircle size={14} />
                        </button>
                      )}
                      {o.statut === "TERMINE" && (
                        <button onClick={() => toast.success(`${Number(o.quantite)} × ${o.produit} ajoutés au stock`)} title="Ajouter au stock" className="p-1.5 rounded hover:bg-primary/10 text-muted-foreground hover:text-primary transition-colors">
                          <PackagePlus size={14} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
