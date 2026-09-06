import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft, Plus, Search, X, Trash2, Check, Download,
  Car, UtensilsCrossed, Hotel, ShoppingBag, Package, MoreHorizontal,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { PageLoader } from "@/components/PageLoader";
import { EmptyState, EmptyRow } from "@/components/EmptyState";
import { ErrorState } from "@/components/ErrorState";
import { apiGet, apiPost, apiDelete } from "@/lib/api";
import { useConfirm } from "@/components/ConfirmDialog";
import { toast } from "@/components/ui/sonner";

// ─── Types ────────────────────────────────────────────────────────────────────

interface DepenseAPI {
  id: string;
  categorie: string;
  montant: number;
  date: string;
  description: string | null;
  fournisseur: string | null;
  statut: string;
  employe: { id: string; nom: string; prenom: string } | null;
}

interface EmployeRef {
  id: string;
  nom: string;
  prenom: string;
}

// ─── Mapping enums ─────────────────────────────────────────────────────────────

const DB_TO_CAT: Record<string, string> = {
  SALAIRE: "Salaire", LOYER: "Loyer", MATERIEL: "Matériel", TRANSPORT: "Transport",
  REPAS: "Repas", HOTEL: "Hébergement", MARKETING: "Marketing",
  SOUS_TRAITANCE: "Sous-traitance", IMPOTS: "Impôts", AUTRE: "Autre",
};
const CAT_TO_DB: Record<string, string> = {
  "Salaire": "SALAIRE", "Loyer": "LOYER", "Matériel": "MATERIEL",
  "Transport": "TRANSPORT", "Repas": "REPAS", "Hébergement": "HOTEL",
  "Marketing": "MARKETING", "Sous-traitance": "SOUS_TRAITANCE", "Impôts": "IMPOTS", "Autre": "AUTRE",
};
const DB_TO_STATUT: Record<string, string> = {
  EN_ATTENTE: "En attente", APPROUVEE: "Approuvée", REMBOURSEE: "Remboursée", REJETEE: "Refusée",
};

const CATEGORIES = Object.keys(CAT_TO_DB);

const CATEGORIE_ICON: Record<string, React.ElementType> = {
  Transport: Car, Repas: UtensilsCrossed, Hébergement: Hotel,
  Matériel: ShoppingBag, Salaire: Package, Loyer: Package,
  default: Package,
};

function catLabel(c: string)    { return DB_TO_CAT[c] ?? c; }
function statutLabel(s: string) { return DB_TO_STATUT[s] ?? s; }

const fmt = (n: number) => n.toLocaleString("fr-MA", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const today   = () => new Date().toISOString().slice(0, 10);
const isoDate = (d?: string) => d ? `${d}T00:00:00.000Z` : undefined;
const thisMonth = () => new Date().toISOString().slice(0, 7);

function exportCSV(depenses: DepenseAPI[]) {
  const rows = [
    ["Date", "Employé", "Fournisseur", "Catégorie", "Montant", "Statut"],
    ...depenses.map(d => [
      d.date.slice(0, 10),
      d.employe ? `${d.employe.prenom} ${d.employe.nom}` : "—",
      d.fournisseur ?? "",
      catLabel(d.categorie),
      fmt(Number(d.montant)),
      statutLabel(d.statut),
    ]),
  ];
  const csv = rows.map(r => r.map(v => `"${v}"`).join(";")).join("\n");
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = "depenses.csv"; a.click();
  URL.revokeObjectURL(url);
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function FraisPage() {
  const qc = useQueryClient();
  const confirm = useConfirm();
  const [view, setView] = useState<"list" | "form">("list");
  const [search, setSearch] = useState("");
  const [filterCategorie, setFilterCategorie] = useState("tous");
  const [filterStatut, setFilterStatut] = useState("tous");

  // Form state
  const [employeId, setEmployeId] = useState("");
  const [fournisseur, setFournisseur] = useState("");
  const [categorie, setCategorie] = useState("Transport");
  const [description, setDescription] = useState("");
  const [montant, setMontant] = useState<number | "">("");
  const [date, setDate] = useState(today());

  // ── Queries ──────────────────────────────────────────────────────────────────

  const { data: res, isLoading, isError } = useQuery({
    queryKey: ["depenses"],
    queryFn: () => apiGet<{ data: DepenseAPI[] }>("/api/depenses?limit=200"),
  });
  const depenses = res?.data ?? [];

  const { data: empRes } = useQuery({
    queryKey: ["employes-refs"],
    queryFn: () => apiGet<{ items: EmployeRef[] }>("/api/employes?limit=200"),
    enabled: view === "form",
  });
  const employes = empRes?.items ?? [];

  // ── Mutations ────────────────────────────────────────────────────────────────

  const invalidate = () => qc.invalidateQueries({ queryKey: ["depenses"] });

  const createMut = useMutation({
    mutationFn: (body: object) => apiPost("/api/depenses", body),
    onSuccess: () => { toast.success("Note de frais soumise"); invalidate(); goList(); },
    onError: (e: Error) => toast.error(e.message),
  });

  const approveMut = useMutation({
    mutationFn: (id: string) => apiPost(`/api/depenses/${id}/approuver`, {}),
    onSuccess: () => { toast.success("Approuvée"); invalidate(); },
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => apiDelete(`/api/depenses/${id}`),
    onSuccess: () => { toast.success("Supprimée"); invalidate(); },
    onError: (e: Error) => toast.error(e.message),
  });

  // ── Navigation ───────────────────────────────────────────────────────────────

  const goList = () => {
    setView("list");
    setEmployeId(""); setFournisseur(""); setCategorie("Transport");
    setDescription(""); setMontant(""); setDate(today());
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!montant || montant <= 0) { toast.error("Entrez un montant"); return; }
    createMut.mutate({
      categorie: CAT_TO_DB[categorie] ?? "AUTRE",
      montant,
      date: isoDate(date),
      description,
      fournisseur: fournisseur || undefined,
      employeId:  employeId || undefined,
    });
  };

  // ── Filtres ──────────────────────────────────────────────────────────────────

  const filtered = depenses.filter(d => {
    const q = search.toLowerCase();
    const empNom = d.employe ? `${d.employe.prenom} ${d.employe.nom}` : "";
    if (q && !empNom.toLowerCase().includes(q) && !(d.fournisseur ?? "").toLowerCase().includes(q) && !(d.description ?? "").toLowerCase().includes(q)) return false;
    if (filterCategorie !== "tous" && catLabel(d.categorie) !== filterCategorie) return false;
    if (filterStatut !== "tous" && statutLabel(d.statut) !== filterStatut) return false;
    return true;
  });

  // KPIs
  const totalMois       = depenses.filter(d => d.date.startsWith(thisMonth())).reduce((s, d) => s + Number(d.montant), 0);
  const totalApprouvees = depenses.filter(d => d.statut === "APPROUVEE").reduce((s, d) => s + Number(d.montant), 0);
  const nbEnAttente     = depenses.filter(d => d.statut === "EN_ATTENTE").length;

  // ── Vue formulaire ────────────────────────────────────────────────────────────

  if (view === "form") {
    return (
      <div>
        <div className="module-header">
          <div className="flex items-center gap-3">
            <button onClick={goList} className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors">
              <ArrowLeft size={16} /> Retour
            </button>
            <h1 className="module-title">Nouvelle note de frais</h1>
          </div>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="bg-card rounded-xl border p-6 space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Employé</Label>
                <Select value={employeId || "none"} onValueChange={v => setEmployeId(v === "none" ? "" : v)}>
                  <SelectTrigger><SelectValue placeholder="Sélectionner" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Sans employé</SelectItem>
                    {employes.map(e => (
                      <SelectItem key={e.id} value={e.id}>{e.prenom} {e.nom}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Catégorie *</Label>
                <Select value={categorie} onValueChange={setCategorie}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="fournisseur">Fournisseur / Prestataire</Label>
              <Input id="fournisseur" value={fournisseur} onChange={e => setFournisseur(e.target.value)} placeholder="ex: Hôtel Ibis, Total Maroc…" />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="description">Description *</Label>
              <Textarea id="description" value={description} onChange={e => setDescription(e.target.value)} required placeholder="Motif de la dépense" rows={2} />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="montant">Montant (MAD) *</Label>
                <Input id="montant" type="number" min="0" step="0.01" value={montant || ""} onChange={e => setMontant(Number(e.target.value))} required placeholder="0.00" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="date">Date *</Label>
                <Input id="date" type="date" value={date} onChange={e => setDate(e.target.value)} required />
              </div>
            </div>

            <div className="flex justify-between items-center pt-2">
              <Button type="button" variant="outline" onClick={goList}>Annuler</Button>
              <Button type="submit" className="gap-1.5" disabled={createMut.isPending}>
                <Check size={14} /> Soumettre
              </Button>
            </div>
          </div>
        </form>
      </div>
    );
  }

  // ── Vue liste ─────────────────────────────────────────────────────────────────

  if (isLoading) return <PageLoader rows={5} columns={8} />;
  if (isError)   return <ErrorState onRetry={() => invalidate()} />;

  return (
    <div>
      <div className="module-header">
        <h1 className="module-title">Notes de frais</h1>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" className="gap-1.5 h-8" onClick={() => exportCSV(depenses)} disabled={depenses.length === 0}>
            <Download size={13} /> Exporter
          </Button>
          <Button size="sm" className="gap-1.5 h-8" onClick={() => setView("form")}>
            <Plus size={14} /> Nouvelle note
          </Button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-5">
        <div className="bg-card border rounded-xl p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-orange-500/10 flex items-center justify-center"><ShoppingBag size={18} className="text-orange-600" /></div>
          <div>
            <p className="text-xs text-muted-foreground">Ce mois</p>
            <p className="text-lg font-bold text-foreground">{fmt(totalMois)} MAD</p>
          </div>
        </div>
        <div className="bg-card border rounded-xl p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 flex items-center justify-center"><Check size={18} className="text-emerald-600" /></div>
          <div>
            <p className="text-xs text-muted-foreground">Total approuvé</p>
            <p className="text-lg font-bold text-foreground">{fmt(totalApprouvees)} MAD</p>
          </div>
        </div>
        <div className="bg-card border rounded-xl p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 flex items-center justify-center"><MoreHorizontal size={18} className="text-amber-600" /></div>
          <div>
            <p className="text-xs text-muted-foreground">En attente</p>
            <p className="text-lg font-bold text-foreground">{nbEnAttente} note{nbEnAttente !== 1 ? "s" : ""}</p>
          </div>
        </div>
      </div>

      {/* Filtres */}
      <div className="flex items-center gap-2 mb-4 flex-wrap">
        <div className="relative flex-1 min-w-[180px] max-w-xs">
          <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input placeholder="Employé, fournisseur…" value={search} onChange={e => setSearch(e.target.value)} className="pl-8 h-8 text-sm" />
        </div>
        <Select value={filterCategorie} onValueChange={setFilterCategorie}>
          <SelectTrigger className="h-8 w-40 text-sm"><SelectValue placeholder="Catégorie" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="tous">Toutes catégories</SelectItem>
            {CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={filterStatut} onValueChange={setFilterStatut}>
          <SelectTrigger className="h-8 w-36 text-sm"><SelectValue placeholder="Statut" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="tous">Tous statuts</SelectItem>
            <SelectItem value="En attente">En attente</SelectItem>
            <SelectItem value="Approuvée">Approuvée</SelectItem>
            <SelectItem value="Refusée">Refusée</SelectItem>
          </SelectContent>
        </Select>
        {(search || filterCategorie !== "tous" || filterStatut !== "tous") && (
          <button onClick={() => { setSearch(""); setFilterCategorie("tous"); setFilterStatut("tous"); }} className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1">
            <X size={12} /> Réinitialiser
          </button>
        )}
        <span className="text-xs text-muted-foreground ml-auto">{filtered.length} note{filtered.length !== 1 ? "s" : ""}</span>
      </div>

      {depenses.length === 0 ? (
        <EmptyState title="Aucune note de frais" description="Soumettez votre première note de frais." actionLabel="Nouvelle note" onAction={() => setView("form")} />
      ) : (
        <div className="bg-card rounded-xl border">
          <table className="data-table">
            <thead>
              <tr>
                <th>Employé</th><th>Fournisseur</th><th>Catégorie</th>
                <th>Montant</th><th>Date</th><th>Statut</th><th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <EmptyRow colSpan={7} message="Aucune note ne correspond aux filtres" />
              ) : filtered.map(d => {
                const Icon = CATEGORIE_ICON[catLabel(d.categorie)] ?? CATEGORIE_ICON.default;
                const empNom = d.employe ? `${d.employe.prenom} ${d.employe.nom}` : "—";
                return (
                  <tr key={d.id}>
                    <td className="font-medium text-foreground">{empNom}</td>
                    <td className="text-sm text-muted-foreground">{d.fournisseur || "—"}</td>
                    <td>
                      <div className="flex items-center gap-1.5">
                        <Icon size={13} className="text-muted-foreground" />
                        <span className="text-sm">{catLabel(d.categorie)}</span>
                      </div>
                    </td>
                    <td className="font-bold text-orange-600">{fmt(Number(d.montant))} MAD</td>
                    <td className="text-sm text-muted-foreground">{d.date.slice(0, 10)}</td>
                    <td>
                      <span className={
                        d.statut === "APPROUVEE"  ? "badge-success" :
                        d.statut === "REJETEE"    ? "badge-destructive" :
                        "badge-warning"
                      }>{statutLabel(d.statut)}</span>
                    </td>
                    <td>
                      <div className="flex items-center gap-0.5">
                        {d.statut === "EN_ATTENTE" && (
                          <button onClick={() => approveMut.mutate(d.id)} title="Approuver" className="p-1.5 rounded hover:bg-emerald-50 text-muted-foreground hover:text-emerald-600 transition-colors">
                            <Check size={14} />
                          </button>
                        )}
                        <button onClick={async () => { if (await confirm({ title: "Supprimer cette dépense ?", confirmText: "Supprimer", destructive: true })) deleteMut.mutate(d.id); }} title="Supprimer" className="p-1.5 rounded hover:bg-red-50 text-muted-foreground hover:text-red-500 transition-colors">
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
