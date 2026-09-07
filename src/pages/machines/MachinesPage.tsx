import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Search, Pencil, Trash2, X, Cpu, Clock, Gauge } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { apiGet, apiPost, apiPut, apiDelete } from "@/lib/api";

// ─── Types ────────────────────────────────────────────────────────────────────

const TYPES = [
  { value: "LASER_CO2", label: "Laser CO₂" },
  { value: "CNC_ROUTER", label: "CNC Router" },
  { value: "IMPRIMANTE_UV", label: "Imprimante UV" },
  { value: "GRAVEUR", label: "Graveur" },
  { value: "AUTRE", label: "Autre" },
] as const;

interface Machine {
  id: string;
  nom: string;
  type: string;
  modele?: string | null;
  marque?: string | null;
  numeroSerie?: string | null;
  localisation?: string | null;
  surfaceTravail?: string | null;
  puissance?: string | null;
  tauxHoraire: number | string;
  coutFeuille?: number | string | null;
  coutPiece?: number | string | null;
  heuresUsage: number;
  actif: boolean;
  _count?: { composants: number; parametres: number; jobs: number };
}

const emptyForm = () => ({
  nom: "", type: "LASER_CO2",
  modele: "", marque: "", numeroSerie: "",
  localisation: "", surfaceTravail: "", puissance: "",
  tauxHoraire: "", coutFeuille: "", coutPiece: "", notes: "",
});

function typeLabel(t: string) {
  return TYPES.find((x) => x.value === t)?.label ?? t;
}
function fmtNum(n: number) {
  return new Intl.NumberFormat("fr-MA", { maximumFractionDigits: 1 }).format(n);
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function MachinesPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<string>("tous");
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm());

  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const { data, isLoading } = useQuery({
    queryKey: ["machines", search, typeFilter],
    queryFn: () =>
      apiGet<{ items: Machine[]; total: number }>(
        `/api/machines?limit=200${search ? `&search=${encodeURIComponent(search)}` : ""}${
          typeFilter !== "tous" ? `&type=${typeFilter}` : ""
        }`,
      ),
  });

  const machines = data?.items ?? [];

  const createMut = useMutation({
    mutationFn: (body: Record<string, unknown>) => apiPost<Machine>("/api/machines", body),
    onSuccess: (m) => {
      qc.invalidateQueries({ queryKey: ["machines"] });
      toast.success(`« ${m.nom} » créée`);
      closeForm();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const updateMut = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Record<string, unknown> }) =>
      apiPut<Machine>(`/api/machines/${id}`, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["machines"] });
      toast.success("Machine mise à jour");
      closeForm();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => apiDelete(`/api/machines/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["machines"] });
      toast.success("Machine supprimée");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const openCreate = () => { setEditId(null); setForm(emptyForm()); setShowForm(true); };
  const openEdit = (m: Machine) => {
    setEditId(m.id);
    setForm({
      nom: m.nom, type: m.type,
      modele: m.modele ?? "", marque: m.marque ?? "", numeroSerie: m.numeroSerie ?? "",
      localisation: m.localisation ?? "", surfaceTravail: m.surfaceTravail ?? "",
      puissance: m.puissance ?? "", tauxHoraire: String(m.tauxHoraire ?? ""),
      coutFeuille: m.coutFeuille != null ? String(m.coutFeuille) : "",
      coutPiece: m.coutPiece != null ? String(m.coutPiece) : "",
      notes: "",
    });
    setShowForm(true);
  };
  const closeForm = () => { setShowForm(false); setEditId(null); setForm(emptyForm()); };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.nom.trim()) { toast.error("Le nom est obligatoire"); return; }
    const body: Record<string, unknown> = { nom: form.nom.trim(), type: form.type };
    (["modele", "marque", "numeroSerie", "localisation", "surfaceTravail", "puissance", "notes"] as const)
      .forEach((k) => { if (form[k]) body[k] = form[k]; });
    if (form.tauxHoraire !== "") body.tauxHoraire = Number(form.tauxHoraire);
    // Tarifs optionnels : envoyer la valeur, ou null en édition pour effacer.
    body.coutFeuille = form.coutFeuille !== "" ? Number(form.coutFeuille) : (editId ? null : undefined);
    body.coutPiece = form.coutPiece !== "" ? Number(form.coutPiece) : (editId ? null : undefined);
    editId ? updateMut.mutate({ id: editId, body }) : createMut.mutate(body);
  };

  return (
    <div className="space-y-5">
      <div className="module-header">
        <h1 className="module-title">Parc machines</h1>
        <Button size="sm" onClick={openCreate} className="gap-1.5 h-8">
          <Plus size={14} /> Nouvelle machine
        </Button>
      </div>

      {/* Filtres */}
      <div className="flex items-center gap-2 flex-wrap">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Nom, modèle, n° de série…"
            className="pl-8 h-8"
          />
        </div>
        <Select value={typeFilter} onValueChange={setTypeFilter}>
          <SelectTrigger className="h-8 w-40"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="tous">Tous les types</SelectItem>
            {TYPES.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {/* Formulaire inline */}
      {showForm && (
        <form onSubmit={handleSubmit} className="rounded-xl border bg-card p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold">{editId ? "Modifier la machine" : "Nouvelle machine"}</h3>
            <button type="button" onClick={closeForm} className="p-1 text-muted-foreground hover:text-foreground">
              <X size={16} />
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label>Nom *</Label>
              <Input value={form.nom} onChange={(e) => set("nom", e.target.value)} placeholder="Laser CO₂ 1510" />
            </div>
            <div className="space-y-1.5">
              <Label>Type</Label>
              <Select value={form.type} onValueChange={(v) => set("type", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {TYPES.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Coût horaire (DH/h)</Label>
              <Input type="number" step="0.01" min="0" value={form.tauxHoraire}
                onChange={(e) => set("tauxHoraire", e.target.value)} placeholder="120" />
            </div>
            <div className="space-y-1.5">
              <Label>Coût / feuille (DH)</Label>
              <Input type="number" step="0.01" min="0" value={form.coutFeuille}
                onChange={(e) => set("coutFeuille", e.target.value)} placeholder="ex. 60" />
            </div>
            <div className="space-y-1.5">
              <Label>Coût / pièce (DH)</Label>
              <Input type="number" step="0.01" min="0" value={form.coutPiece}
                onChange={(e) => set("coutPiece", e.target.value)} placeholder="ex. 8" />
            </div>
            <div className="space-y-1.5">
              <Label>Marque</Label>
              <Input value={form.marque} onChange={(e) => set("marque", e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Modèle</Label>
              <Input value={form.modele} onChange={(e) => set("modele", e.target.value)} placeholder="1510" />
            </div>
            <div className="space-y-1.5">
              <Label>N° de série</Label>
              <Input value={form.numeroSerie} onChange={(e) => set("numeroSerie", e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Surface de travail</Label>
              <Input value={form.surfaceTravail} onChange={(e) => set("surfaceTravail", e.target.value)} placeholder="1500x1000" />
            </div>
            <div className="space-y-1.5">
              <Label>Puissance</Label>
              <Input value={form.puissance} onChange={(e) => set("puissance", e.target.value)} placeholder="130W" />
            </div>
            <div className="space-y-1.5">
              <Label>Localisation</Label>
              <Input value={form.localisation} onChange={(e) => set("localisation", e.target.value)} placeholder="Atelier découpe" />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Notes</Label>
            <Input value={form.notes} onChange={(e) => set("notes", e.target.value)} />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" size="sm" onClick={closeForm}>Annuler</Button>
            <Button type="submit" size="sm" disabled={createMut.isPending || updateMut.isPending}>
              {editId ? "Enregistrer" : "Créer"}
            </Button>
          </div>
        </form>
      )}

      {/* Liste */}
      {isLoading ? (
        <p className="text-sm text-muted-foreground py-8 text-center">Chargement…</p>
      ) : machines.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <Cpu size={32} className="mx-auto mb-3 opacity-30" />
          <p className="text-sm">Aucune machine. Ajoutez votre laser ou votre CNC.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {machines.map((m) => (
            <div
              key={m.id}
              onClick={() => navigate(`/machines/${m.id}`)}
              className="rounded-xl border bg-card p-4 cursor-pointer hover:border-primary/40 hover:shadow-sm transition-all group"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
                    <Cpu size={17} />
                  </div>
                  <div>
                    <p className="font-semibold text-sm leading-tight">{m.nom}</p>
                    <p className="text-xs text-muted-foreground">{typeLabel(m.type)}{m.modele ? ` · ${m.modele}` : ""}</p>
                  </div>
                </div>
                {!m.actif && <Badge variant="destructive" className="text-[10px]">Inactive</Badge>}
              </div>

              <div className="flex flex-wrap gap-x-3 gap-y-1 mt-3 text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <Gauge size={12} /> {Number(m.tauxHoraire) || 0} DH/h
                </span>
                {m.coutFeuille != null && <span>· {Number(m.coutFeuille)} DH/feuille</span>}
                {m.coutPiece != null && <span>· {Number(m.coutPiece)} DH/pièce</span>}
                <span className="flex items-center gap-1.5">
                  <Clock size={12} /> {fmtNum(m.heuresUsage)} h cumulées
                </span>
              </div>

              <div className="flex items-center gap-3 mt-3 pt-3 border-t text-[11px] text-muted-foreground">
                <span>{m._count?.composants ?? 0} composants</span>
                <span>{m._count?.parametres ?? 0} recettes</span>
                <span>{m._count?.jobs ?? 0} jobs</span>
                <div className="ml-auto flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    onClick={(e) => { e.stopPropagation(); openEdit(m); }}
                    className="p-1 rounded hover:bg-muted"
                    title="Modifier"
                  >
                    <Pencil size={13} />
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      if (confirm(`Supprimer « ${m.nom} » ?`)) deleteMut.mutate(m.id);
                    }}
                    className="p-1 rounded hover:bg-destructive/10 text-destructive"
                    title="Supprimer"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
