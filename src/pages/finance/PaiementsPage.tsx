import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Plus, Search, X, Trash2, Link2, ArrowLeft, Banknote,
  CreditCard, Wallet, Building2, CheckCircle, Download, FileText,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { PageLoader } from "@/components/PageLoader";
import { ErrorState } from "@/components/ErrorState";
import { apiGet, apiPost, apiDelete } from "@/lib/api";
import { toast } from "@/components/ui/sonner";

// ─── Types ────────────────────────────────────────────────────────────────────

interface PaiementAPI {
  id: string;
  date: string;
  montant: number;
  mode: string;
  reference: string | null;
  notes: string | null;
  facture: {
    id: string;
    numero: string;
    client: { id: string; nom: string };
  };
}

interface FactureRef {
  id: string;
  numero: string;
  client: { nom: string };
}

// ─── Mapping mode paiement ────────────────────────────────────────────────────

const DB_TO_MODE: Record<string, string> = {
  VIREMENT: "Virement bancaire", CHEQUE: "Chèque", CASH: "Espèces",
  CARTE: "Carte bancaire", MOBILE: "Mobile",
};
const MODE_TO_DB: Record<string, string> = {
  "Virement bancaire": "VIREMENT", "Chèque": "CHEQUE", "Espèces": "CASH",
  "Carte bancaire": "CARTE", "Mobile": "MOBILE",
};
const METHODES = ["Virement bancaire", "Chèque", "Espèces", "Carte bancaire", "Mobile"];

const METHODE_ICON: Record<string, React.ElementType> = {
  "Virement bancaire": Building2,
  "Chèque":           CheckCircle,
  "Espèces":          Wallet,
  "Carte bancaire":   CreditCard,
  "Mobile":           Banknote,
};

const METHODE_COLOR: Record<string, string> = {
  "Virement bancaire": "bg-blue-500/10 text-blue-600",
  "Chèque":            "bg-purple-500/10 text-purple-600",
  "Espèces":           "bg-emerald-500/10 text-emerald-600",
  "Carte bancaire":    "bg-cyan-500/10 text-cyan-600",
  "Mobile":            "bg-amber-500/10 text-amber-600",
};

function modeLabel(m: string) { return DB_TO_MODE[m] ?? m; }

const fmt = (n: number) => n.toLocaleString("fr-MA", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const today   = () => new Date().toISOString().slice(0, 10);
const isoDate = (d?: string) => d ? `${d}T00:00:00.000Z` : undefined;
const thisMonth = () => new Date().toISOString().slice(0, 7);

function exportCSV(paiements: PaiementAPI[]) {
  const rows = [
    ["Date", "Client", "Montant", "Mode", "Facture", "Notes"],
    ...paiements.map(p => [
      p.date.slice(0, 10), p.facture.client.nom, fmt(Number(p.montant)),
      modeLabel(p.mode), p.facture.numero, p.notes ?? "",
    ]),
  ];
  const csv = rows.map(r => r.map(v => `"${v}"`).join(";")).join("\n");
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = "paiements.csv"; a.click();
  URL.revokeObjectURL(url);
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function PaiementsPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const [showForm, setShowForm] = useState(() => searchParams.get("new") === "1");
  const [search, setSearch] = useState("");
  const [filterMode, setFilterMode] = useState("tous");

  // Form state
  const [factureId, setFactureId] = useState("");
  const [montant, setMontant] = useState<number | "">("");
  const [mode, setMode] = useState("Virement bancaire");
  const [date, setDate] = useState(today());
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    if (searchParams.get("new")) setSearchParams({}, { replace: true });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Queries ──────────────────────────────────────────────────────────────────

  const { data: res, isLoading, isError } = useQuery({
    queryKey: ["paiements"],
    queryFn: () => apiGet<{ data: PaiementAPI[] }>("/api/paiements?limit=200"),
  });
  const paiements = res?.data ?? [];

  const { data: facturesRes } = useQuery({
    queryKey: ["factures-refs"],
    queryFn: () => apiGet<{ data: FactureRef[] }>("/api/factures?limit=200"),
    enabled: showForm,
  });
  const factures = facturesRes?.data ?? [];

  // ── Mutations ────────────────────────────────────────────────────────────────

  const createMut = useMutation({
    mutationFn: ({ fid, body }: { fid: string; body: object }) =>
      apiPost(`/api/factures/${fid}/paiements`, body),
    onSuccess: () => {
      toast.success("Paiement enregistré");
      qc.invalidateQueries({ queryKey: ["paiements"] });
      qc.invalidateQueries({ queryKey: ["factures"] });
      closeForm();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  // ── Helpers ──────────────────────────────────────────────────────────────────

  const openForm = () => {
    setFactureId(""); setMontant(""); setMode("Virement bancaire");
    setDate(today()); setReference(""); setNotes("");
    setShowForm(true);
  };
  const closeForm = () => setShowForm(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!factureId || !montant || montant <= 0) {
      toast.error("Sélectionnez une facture et entrez un montant");
      return;
    }
    createMut.mutate({
      fid: factureId,
      body: { montant, mode: MODE_TO_DB[mode] ?? mode, date: isoDate(date), reference, notes },
    });
  };

  // ── Filtres ──────────────────────────────────────────────────────────────────

  const filtered = paiements.filter(p => {
    const q = search.toLowerCase();
    if (q && !p.facture.client.nom.toLowerCase().includes(q) && !p.facture.numero.toLowerCase().includes(q)) return false;
    if (filterMode !== "tous" && modeLabel(p.mode) !== filterMode) return false;
    return true;
  });

  // KPIs
  const totalEncaisse  = paiements.reduce((s, p) => s + Number(p.montant), 0);
  const cesMois        = paiements.filter(p => p.date.startsWith(thisMonth())).reduce((s, p) => s + Number(p.montant), 0);
  const nbPaiements    = paiements.length;

  const FormIcon      = METHODE_ICON[mode] ?? Banknote;
  const formIconColor = METHODE_COLOR[mode] ?? "bg-primary/10 text-primary";

  if (isLoading) return <PageLoader rows={5} columns={6} />;
  if (isError)   return <ErrorState onRetry={() => qc.invalidateQueries({ queryKey: ["paiements"] })} />;

  return (
    <div className="relative">
      {/* Header */}
      <div className="module-header">
        <h1 className="module-title">Paiements</h1>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" className="gap-1.5 h-8" onClick={() => exportCSV(paiements)} disabled={paiements.length === 0}>
            <Download size={13} /> Exporter
          </Button>
          <Button size="sm" className="gap-1.5 h-8" onClick={openForm}>
            <Plus size={14} /> Ajouter paiement
          </Button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-5">
        <div className="bg-card border rounded-xl p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 flex items-center justify-center"><Banknote size={18} className="text-emerald-600" /></div>
          <div>
            <p className="text-xs text-muted-foreground">Total encaissé</p>
            <p className="text-lg font-bold text-foreground">{fmt(totalEncaisse)} MAD</p>
          </div>
        </div>
        <div className="bg-card border rounded-xl p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-500/10 flex items-center justify-center"><CheckCircle size={18} className="text-blue-600" /></div>
          <div>
            <p className="text-xs text-muted-foreground">Ce mois</p>
            <p className="text-lg font-bold text-foreground">{fmt(cesMois)} MAD</p>
          </div>
        </div>
        <div className="bg-card border rounded-xl p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-purple-500/10 flex items-center justify-center"><CreditCard size={18} className="text-purple-600" /></div>
          <div>
            <p className="text-xs text-muted-foreground">Nombre de paiements</p>
            <p className="text-lg font-bold text-foreground">{nbPaiements}</p>
          </div>
        </div>
      </div>

      {/* Filtres */}
      <div className="flex items-center gap-2 mb-4 flex-wrap">
        <div className="relative flex-1 min-w-[180px] max-w-xs">
          <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input placeholder="Client, facture…" value={search} onChange={e => setSearch(e.target.value)} className="pl-8 h-8 text-sm" />
        </div>
        <Select value={filterMode} onValueChange={setFilterMode}>
          <SelectTrigger className="h-8 w-44 text-sm"><SelectValue placeholder="Mode paiement" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="tous">Tous modes</SelectItem>
            {METHODES.map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}
          </SelectContent>
        </Select>
        {(search || filterMode !== "tous") && (
          <button onClick={() => { setSearch(""); setFilterMode("tous"); }} className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1">
            <X size={12} /> Réinitialiser
          </button>
        )}
        <span className="text-xs text-muted-foreground ml-auto">{filtered.length} paiement{filtered.length !== 1 ? "s" : ""}</span>
      </div>

      {/* Table */}
      <div className="bg-card rounded-xl border">
        <table className="data-table">
          <thead>
            <tr>
              <th>Date</th><th>Client</th><th>Montant</th><th>Méthode</th><th>Facture liée</th><th>Notes</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="text-center py-10 text-muted-foreground text-sm">
                  {paiements.length === 0 ? "Aucun paiement enregistré" : "Aucun paiement trouvé"}
                </td>
              </tr>
            ) : filtered.map(p => {
              const RowIcon = METHODE_ICON[modeLabel(p.mode)] ?? Banknote;
              const rowColor = METHODE_COLOR[modeLabel(p.mode)] ?? "bg-primary/10 text-primary";
              return (
                <tr key={p.id}>
                  <td className="text-muted-foreground text-sm">{p.date.slice(0, 10)}</td>
                  <td className="font-medium text-foreground">{p.facture.client.nom}</td>
                  <td className="font-bold text-emerald-600">{fmt(Number(p.montant))} MAD</td>
                  <td>
                    <div className="flex items-center gap-1.5">
                      <span className={`w-6 h-6 rounded-md flex items-center justify-center ${rowColor}`}>
                        <RowIcon size={12} />
                      </span>
                      <span className="text-sm">{modeLabel(p.mode)}</span>
                    </div>
                  </td>
                  <td>
                    <button onClick={() => navigate("/finance/facturation")} className="flex items-center gap-1 text-sm text-primary hover:underline">
                      <FileText size={12} /> {p.facture.numero}
                    </button>
                  </td>
                  <td className="text-sm text-muted-foreground max-w-[150px] truncate">{p.notes || "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Slide-over formulaire */}
      {showForm && (
        <div className="fixed inset-0 bg-black/40 z-40 transition-opacity" onClick={closeForm} />
      )}

      <div className={`fixed top-0 right-0 h-full w-full max-w-lg bg-background border-l shadow-2xl z-50 flex flex-col transition-transform duration-300 ease-in-out ${showForm ? "translate-x-0" : "translate-x-full"}`}>
        <div className="flex items-center justify-between px-6 py-4 border-b">
          <div className="flex items-center gap-3">
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${formIconColor}`}>
              <FormIcon size={18} />
            </div>
            <div>
              <h2 className="font-semibold text-foreground">Enregistrer un paiement</h2>
              <p className="text-xs text-muted-foreground">Liez le paiement à une facture</p>
            </div>
          </div>
          <button onClick={closeForm} className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {/* Montant */}
          <div className={`rounded-xl p-5 flex items-center gap-4 border ${formIconColor.includes("blue") ? "bg-blue-500/5 border-blue-200" : "bg-primary/5 border-primary/20"}`}>
            <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${formIconColor}`}>
              <FormIcon size={22} />
            </div>
            <div className="flex-1">
              <Label htmlFor="montant" className="text-xs text-muted-foreground">Montant encaissé (MAD) *</Label>
              <Input
                id="montant"
                type="number" min="0.01" step="0.01"
                value={montant || ""}
                onChange={e => setMontant(Number(e.target.value))}
                required
                className="text-2xl font-bold h-12 border-none bg-transparent focus-visible:ring-0 px-0 text-foreground placeholder:text-muted-foreground/40"
                placeholder="0.00"
              />
            </div>
          </div>

          <Separator />

          {/* Facture liée */}
          <div className="space-y-1.5">
            <Label>Facture liée *</Label>
            <Select value={factureId} onValueChange={setFactureId} required>
              <SelectTrigger>
                <SelectValue placeholder="Sélectionner une facture…" />
              </SelectTrigger>
              <SelectContent>
                {factures.map(f => (
                  <SelectItem key={f.id} value={f.id}>
                    <div className="flex items-center gap-2">
                      <FileText size={13} className="text-muted-foreground" />
                      {f.numero} — {f.client.nom}
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Date */}
          <div className="space-y-1.5">
            <Label htmlFor="date">Date *</Label>
            <Input id="date" type="date" value={date} onChange={e => setDate(e.target.value)} required />
          </div>

          {/* Mode de paiement */}
          <div className="space-y-1.5">
            <Label>Mode de paiement *</Label>
            <div className="grid grid-cols-3 gap-2">
              {METHODES.map(m => {
                const MIcon = METHODE_ICON[m] ?? Banknote;
                const mColor = METHODE_COLOR[m] ?? "bg-primary/10 text-primary";
                const isActive = mode === m;
                return (
                  <button key={m} type="button" onClick={() => setMode(m)}
                    className={`flex flex-col items-center gap-1.5 p-2.5 rounded-xl border text-xs font-medium transition-all ${
                      isActive ? "border-primary bg-primary/5 text-primary" : "border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground"
                    }`}
                  >
                    <span className={`w-7 h-7 rounded-lg flex items-center justify-center ${isActive ? mColor : "bg-muted"}`}>
                      <MIcon size={14} />
                    </span>
                    <span className="leading-tight text-center">{m}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Référence */}
          <div className="space-y-1.5">
            <Label htmlFor="reference">Référence</Label>
            <Input id="reference" placeholder="ex: VIR-2026-001" value={reference} onChange={e => setReference(e.target.value)} />
          </div>

          {/* Notes */}
          <div className="space-y-1.5">
            <Label htmlFor="notes">Notes</Label>
            <Input id="notes" placeholder="ex: Acompte 30%, solde final…" value={notes} onChange={e => setNotes(e.target.value)} />
          </div>
        </form>

        <div className="px-6 py-4 border-t flex items-center gap-3">
          <Button type="button" variant="outline" className="flex-1" onClick={closeForm}>
            <ArrowLeft size={14} className="mr-1.5" /> Annuler
          </Button>
          <Button type="button" className="flex-1 gap-1.5" onClick={handleSubmit as any} disabled={createMut.isPending}>
            <CheckCircle size={14} /> Enregistrer
          </Button>
        </div>
      </div>
    </div>
  );
}
