import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft, Plus, Download, TrendingUp, TrendingDown, Wallet, ArrowUpDown,
  BookOpen, LayoutList, BarChart3, Search, X, Trash2, Receipt, Layers, Tag,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "@/components/ui/sonner";
import { apiGet, apiPost, apiPatch, apiDelete } from "@/lib/api";

// ─── Types ────────────────────────────────────────────────────────────────────

interface Ecriture {
  id: string;
  date: string;
  journal: string;
  ref: string;
  libelle: string;
  debit: string | null;
  credit: string | null;
  compte: string;
  lettrage: string | null;
}

interface ComptePC {
  id: string;
  code: string;
  nom: string;
  type: string;
  classe: string;
  pays: string;
  isSystem: boolean;
}

interface TvaData {
  collectee: number;
  deductible: number;
  nette: number;
  aVerser: number;
  creditReporte: number;
  periode: string;
}

interface GrandLivreLigne extends Ecriture {
  solde: number;
}

interface BalanceLigne {
  compte: string;
  nom: string;
  classe: string;
  type: string;
  totalDebit: number;
  totalCredit: number;
  soldeDebiteur: number;
  soldeCrediteur: number;
}

// ─── Constantes ───────────────────────────────────────────────────────────────

const JOURNAUX = ["VT", "AC", "BQ", "CA", "OD"];
const JOURNAL_LABELS: Record<string, string> = {
  VT: "Ventes", AC: "Achats", BQ: "Banque", CA: "Caisse", OD: "Opérations diverses",
};

const CLASSE_LABELS: Record<string, string> = {
  "1": "Classe 1 — Financement permanent",
  "2": "Classe 2 — Actif immobilisé",
  "3": "Classe 3 — Actif circulant",
  "4": "Classe 4 — Passif circulant",
  "5": "Classe 5 — Trésorerie",
  "6": "Classe 6 — Charges",
  "7": "Classe 7 — Produits",
};

const TYPE_COLORS: Record<string, string> = {
  actif:       "bg-blue-100 text-blue-700",
  passif:      "bg-orange-100 text-orange-700",
  charge:      "bg-red-100 text-red-700",
  produit:     "bg-emerald-100 text-emerald-700",
  tresorerie:  "bg-teal-100 text-teal-700",
  capitaux:    "bg-purple-100 text-purple-700",
};

const MOIS_LABELS = [
  "Janvier","Février","Mars","Avril","Mai","Juin",
  "Juillet","Août","Septembre","Octobre","Novembre","Décembre",
];

const fmt = (n: number) => n.toLocaleString("fr-MA", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const THIS_YEAR  = new Date().getFullYear();
const THIS_MONTH = new Date().getMonth() + 1;
const YEARS      = [THIS_YEAR - 1, THIS_YEAR, THIS_YEAR + 1];

const emptyForm = () => ({
  date:    new Date().toISOString().slice(0, 10),
  journal: "OD",
  libelle: "",
  compte:  "",
  debit:   "",
  credit:  "",
});

type Tab       = "plan" | "journal" | "tva" | "grand-livre" | "etats";
type EtatsTab  = "balance" | "bilan" | "cpc";

// ─── Composant principal ──────────────────────────────────────────────────────

export default function ComptabilitePage() {
  const qc = useQueryClient();

  // Navigation
  const [tab,  setTab]  = useState<Tab>("journal");
  const [view, setView] = useState<"list" | "form">("list");

  // Journal
  const [form,          setForm]          = useState(emptyForm());
  const [search,        setSearch]        = useState("");
  const [filterJournal, setFilterJournal] = useState("tous");

  // TVA
  const [tvaAnnee, setTvaAnnee] = useState(THIS_YEAR);
  const [tvaMois,  setTvaMois]  = useState(THIS_MONTH);

  // Grand-livre
  const [glInput,  setGlInput]  = useState("");
  const [glCompte, setGlCompte] = useState("");
  const [glAnnee,  setGlAnnee]  = useState(THIS_YEAR);

  // États financiers
  const [etatsAnnee,  setEtatsAnnee]  = useState(THIS_YEAR);
  const [etatsSubTab, setEtatsSubTab] = useState<EtatsTab>("balance");

  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));
  const goList = () => { setView("list"); setForm(emptyForm()); };

  // ── Queries ──────────────────────────────────────────────────────────────

  const ecrituresParams = new URLSearchParams({ limit: "100" });
  if (search)                     ecrituresParams.set("search",  search);
  if (filterJournal !== "tous")   ecrituresParams.set("journal", filterJournal);

  const { data: ecrituresData, isLoading: ecrituresLoading } = useQuery({
    queryKey: ["ecritures", search, filterJournal],
    queryFn:  () => apiGet<{ items: Ecriture[]; total: number }>(`/api/ecritures?${ecrituresParams}`),
  });

  const { data: planData, isLoading: planLoading } = useQuery({
    queryKey: ["plan-comptable"],
    queryFn:  () => apiGet<ComptePC[]>("/api/plan-comptable"),
    enabled:  tab === "plan",
  });

  const { data: tvaData, isLoading: tvaLoading } = useQuery({
    queryKey: ["tva", tvaAnnee, tvaMois],
    queryFn:  () => apiGet<TvaData>(`/api/ecritures/tva?annee=${tvaAnnee}&mois=${tvaMois}`),
    enabled:  tab === "tva",
  });

  const { data: glData, isLoading: glLoading } = useQuery({
    queryKey: ["grand-livre", glCompte, glAnnee],
    queryFn:  () => apiGet<{ compte: string; lignes: GrandLivreLigne[]; solde: number }>(
      `/api/ecritures/grand-livre/${glCompte}?annee=${glAnnee}`
    ),
    enabled: tab === "grand-livre" && !!glCompte,
  });

  const { data: balanceData, isLoading: balanceLoading } = useQuery({
    queryKey: ["balance", etatsAnnee],
    queryFn:  () => apiGet<BalanceLigne[]>(`/api/ecritures/balance?annee=${etatsAnnee}`),
    enabled:  tab === "etats",
  });

  // ── Mutations ─────────────────────────────────────────────────────────────

  const createMut = useMutation({
    mutationFn: (data: Record<string, unknown>) => apiPost<Ecriture>("/api/ecritures", data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["ecritures"] }); toast.success("Écriture enregistrée"); goList(); },
    onError:   () => toast.error("Erreur lors de l'enregistrement"),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => apiDelete(`/api/ecritures/${id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["ecritures"] }); toast.success("Écriture supprimée"); },
    onError:   () => toast.error("Erreur lors de la suppression"),
  });

  const lettageMut = useMutation({
    mutationFn: ({ id, lettrage }: { id: string; lettrage: string | null }) =>
      apiPatch<Ecriture>(`/api/ecritures/${id}/lettrage`, { lettrage }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["grand-livre"] }); },
    onError:   () => toast.error("Erreur lettrage"),
  });

  // ── Computed ──────────────────────────────────────────────────────────────

  const ecritures    = ecrituresData?.items ?? [];
  const totalDebits  = ecritures.reduce((s, e) => s + (e.debit  != null ? Number(e.debit)  : 0), 0);
  const totalCredits = ecritures.reduce((s, e) => s + (e.credit != null ? Number(e.credit) : 0), 0);

  const planByClasse = useMemo(() => {
    if (!planData) return {} as Record<string, ComptePC[]>;
    return planData.reduce<Record<string, ComptePC[]>>((acc, c) => {
      (acc[c.classe] = acc[c.classe] ?? []).push(c);
      return acc;
    }, {});
  }, [planData]);

  const balance         = balanceData ?? [];
  const bilanActifImmo  = balance.filter(b => b.classe === "2").reduce((s, b) => s + b.soldeDebiteur,  0);
  const bilanActifCirc  = balance.filter(b => b.classe === "3").reduce((s, b) => s + b.soldeDebiteur,  0);
  const bilanTreso      = balance.filter(b => b.classe === "5").reduce((s, b) => s + b.soldeDebiteur,  0);
  const bilanCapitaux   = balance.filter(b => b.classe === "1").reduce((s, b) => s + b.soldeCrediteur, 0);
  const bilanDettes     = balance.filter(b => b.classe === "4").reduce((s, b) => s + b.soldeCrediteur, 0);
  const cpcProduits     = balance.filter(b => b.classe === "7").reduce((s, b) => s + b.soldeCrediteur, 0);
  const cpcCharges      = balance.filter(b => b.classe === "6").reduce((s, b) => s + b.soldeDebiteur,  0);
  const resultatNet     = cpcProduits - cpcCharges;

  // Prochain lettrage disponible dans le grand-livre courant
  const usedLetters = new Set((glData?.lignes ?? []).filter(l => l.lettrage).map(l => l.lettrage!));
  const nextLetter  = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").find(l => !usedLetters.has(l)) ?? "Z";

  // ── Formulaire écriture OD ────────────────────────────────────────────────

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.libelle || !form.compte) return;
    const d = form.debit  ? Number(form.debit)  : 0;
    const c = form.credit ? Number(form.credit) : 0;
    if (d > 0 && c > 0) { toast.error("Une ligne ne peut pas avoir débit et crédit simultanément"); return; }
    createMut.mutate({
      date:    form.date,
      journal: form.journal,
      libelle: form.libelle,
      compte:  form.compte,
      debit:   d > 0 ? d : null,
      credit:  c > 0 ? c : null,
    });
  };

  // ─────────────────────────────────────────────────────────────────────────
  // VUE FORMULAIRE
  // ─────────────────────────────────────────────────────────────────────────

  if (view === "form") {
    return (
      <div>
        <div className="module-header">
          <div className="flex items-center gap-3">
            <button onClick={goList} className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors">
              <ArrowLeft size={16} /> Retour
            </button>
            <h1 className="module-title">Nouvelle écriture — Journal OD</h1>
          </div>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="bg-card rounded-xl border p-6 space-y-4 max-w-2xl">
            <p className="text-sm text-muted-foreground bg-muted/50 rounded-lg p-3">
              Les journaux Ventes, Achats, Banque et Caisse sont alimentés automatiquement par les documents validés. Ce formulaire est réservé aux opérations diverses : régularisations, amortissements, provisions, écritures de clôture.
            </p>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="date">Date *</Label>
                <Input id="date" type="date" value={form.date} onChange={e => set("date", e.target.value)} required />
              </div>
              <div className="space-y-1.5">
                <Label>Journal</Label>
                <Select value={form.journal} onValueChange={v => set("journal", v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {JOURNAUX.map(j => <SelectItem key={j} value={j}>{j} — {JOURNAL_LABELS[j]}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="libelle">Libellé *</Label>
              <Input id="libelle" value={form.libelle} onChange={e => set("libelle", e.target.value)} required placeholder="Description de l'opération" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="compte">Compte CGNC *</Label>
              <Input id="compte" value={form.compte} onChange={e => set("compte", e.target.value)} required placeholder="ex: 6191 ou 6191 - DEA immobilisations" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="debit">Débit (MAD)</Label>
                <Input id="debit" type="number" min="0" step="0.01" value={form.debit} onChange={e => set("debit", e.target.value)} placeholder="0.00" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="credit">Crédit (MAD)</Label>
                <Input id="credit" type="number" min="0" step="0.01" value={form.credit} onChange={e => set("credit", e.target.value)} placeholder="0.00" />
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

  // ─────────────────────────────────────────────────────────────────────────
  // VUE PRINCIPALE
  // ─────────────────────────────────────────────────────────────────────────

  return (
    <div>
      {/* Header */}
      <div className="module-header">
        <h1 className="module-title">Comptabilité</h1>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" className="gap-1.5 h-8" onClick={() => toast.success("Export en cours…")}>
            <Download size={13} /> Exporter
          </Button>
          {tab === "journal" && (
            <Button size="sm" className="gap-1.5 h-8" onClick={() => setView("form")}>
              <Plus size={14} /> Écriture OD
            </Button>
          )}
        </div>
      </div>

      {/* KPIs globaux (basés sur les écritures filtrées du journal) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
        <div className="bg-card border rounded-xl p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 flex items-center justify-center"><TrendingUp size={18} className="text-emerald-600" /></div>
          <div>
            <p className="text-xs text-muted-foreground">Total débits</p>
            <p className="text-lg font-bold text-foreground">{fmt(totalDebits)} MAD</p>
          </div>
        </div>
        <div className="bg-card border rounded-xl p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-red-500/10 flex items-center justify-center"><TrendingDown size={18} className="text-red-500" /></div>
          <div>
            <p className="text-xs text-muted-foreground">Total crédits</p>
            <p className="text-lg font-bold text-foreground">{fmt(totalCredits)} MAD</p>
          </div>
        </div>
        <div className="bg-card border rounded-xl p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-500/10 flex items-center justify-center"><Wallet size={18} className="text-blue-600" /></div>
          <div>
            <p className="text-xs text-muted-foreground">Écritures</p>
            <p className="text-lg font-bold text-foreground">{ecrituresData?.total ?? 0}</p>
          </div>
        </div>
        <div className="bg-card border rounded-xl p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-purple-500/10 flex items-center justify-center"><ArrowUpDown size={18} className="text-purple-600" /></div>
          <div>
            <p className="text-xs text-muted-foreground">Balance</p>
            <p className={`text-lg font-bold ${Math.abs(totalDebits - totalCredits) < 0.01 ? "text-emerald-600" : "text-amber-600"}`}>
              {Math.abs(totalDebits - totalCredits) < 0.01 ? "Équilibrée" : fmt(Math.abs(totalDebits - totalCredits))}
            </p>
          </div>
        </div>
      </div>

      {/* Navigation onglets */}
      <div className="flex gap-1 mb-5 bg-muted/50 p-1 rounded-lg w-fit overflow-x-auto">
        {([
          ["plan",         BookOpen,   "Plan comptable"],
          ["journal",      LayoutList, "Journal"],
          ["tva",          Receipt,    "TVA"],
          ["grand-livre",  Layers,     "Grand-livre"],
          ["etats",        BarChart3,  "États financiers"],
        ] as const).map(([id, Icon, label]) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-colors whitespace-nowrap ${
              tab === id ? "bg-card shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Icon size={14} /> {label}
          </button>
        ))}
      </div>

      {/* ═══════════════════════════════════════════════════════════════════
          ONGLET — PLAN COMPTABLE
      ════════════════════════════════════════════════════════════════════ */}
      {tab === "plan" && (
        <div className="space-y-4">
          {planLoading ? (
            <div className="bg-card rounded-xl border p-8 text-center text-muted-foreground text-sm">Chargement…</div>
          ) : !planData || planData.length === 0 ? (
            <div className="bg-card rounded-xl border p-8 text-center text-muted-foreground text-sm">
              Plan comptable non initialisé. Accédez aux <strong>Paramètres → Entreprise</strong> pour le configurer.
            </div>
          ) : (
            ["1","2","3","4","5","6","7"].map(classe => {
              const comptes = planByClasse[classe];
              if (!comptes || comptes.length === 0) return null;
              return (
                <div key={classe} className="bg-card rounded-xl border overflow-hidden">
                  <div className="px-4 py-3 bg-muted/30 border-b flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-semibold text-foreground">{CLASSE_LABELS[classe]}</h3>
                      <p className="text-xs text-muted-foreground mt-0.5">{comptes.length} compte{comptes.length > 1 ? "s" : ""}</p>
                    </div>
                  </div>
                  <table className="data-table">
                    <thead>
                      <tr><th>Code</th><th>Libellé</th><th>Type</th><th>Origine</th></tr>
                    </thead>
                    <tbody>
                      {comptes.map(c => (
                        <tr key={c.id}>
                          <td className="font-mono font-semibold text-foreground">{c.code}</td>
                          <td className="font-medium text-foreground">{c.nom}</td>
                          <td>
                            <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${TYPE_COLORS[c.type] ?? "bg-muted text-muted-foreground"}`}>
                              {c.type}
                            </span>
                          </td>
                          <td>
                            <span className={`text-xs ${c.isSystem ? "text-muted-foreground" : "text-blue-600"}`}>
                              {c.isSystem ? "CGNC" : "Personnalisé"}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════
          ONGLET — JOURNAL
      ════════════════════════════════════════════════════════════════════ */}
      {tab === "journal" && (
        <>
          <div className="flex items-center gap-2 mb-4 flex-wrap">
            <div className="relative flex-1 min-w-[180px] max-w-xs">
              <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input placeholder="Réf., libellé…" value={search} onChange={e => setSearch(e.target.value)} className="pl-8 h-8 text-sm" />
            </div>
            <Select value={filterJournal} onValueChange={setFilterJournal}>
              <SelectTrigger className="h-8 w-48 text-sm"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="tous">Tous les journaux</SelectItem>
                {JOURNAUX.map(j => <SelectItem key={j} value={j}>{j} — {JOURNAL_LABELS[j]}</SelectItem>)}
              </SelectContent>
            </Select>
            {(search || filterJournal !== "tous") && (
              <button onClick={() => { setSearch(""); setFilterJournal("tous"); }} className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1">
                <X size={12} /> Réinitialiser
              </button>
            )}
            <span className="text-xs text-muted-foreground ml-auto">
              {ecrituresData?.total ?? 0} écriture{(ecrituresData?.total ?? 0) !== 1 ? "s" : ""}
            </span>
          </div>

          {ecrituresLoading ? (
            <div className="bg-card rounded-xl border p-8 text-center text-muted-foreground text-sm">Chargement…</div>
          ) : ecritures.length === 0 ? (
            <div className="bg-card rounded-xl border p-8 text-center text-muted-foreground text-sm">
              Aucune écriture. Les journaux Ventes, Achats, Banque et Caisse sont alimentés automatiquement par les documents validés. Créez des écritures manuelles via le bouton « Écriture OD ».
            </div>
          ) : (
            <div className="bg-card rounded-xl border">
              <table className="data-table">
                <thead>
                  <tr><th>Date</th><th>Journal</th><th>Réf.</th><th>Libellé</th><th className="text-right">Débit</th><th className="text-right">Crédit</th><th>Compte</th><th></th></tr>
                </thead>
                <tbody>
                  {ecritures.map(e => (
                    <tr key={e.id}>
                      <td className="text-muted-foreground text-sm whitespace-nowrap">{new Date(e.date).toLocaleDateString("fr-MA")}</td>
                      <td><span className="badge-primary text-xs">{e.journal}</span></td>
                      <td className="font-mono font-medium text-foreground text-sm">{e.ref}</td>
                      <td className="max-w-[220px] truncate text-sm">{e.libelle}</td>
                      <td className={`text-right ${e.debit != null ? "font-medium text-emerald-600" : "text-muted-foreground"}`}>
                        {e.debit != null ? fmt(Number(e.debit)) : "—"}
                      </td>
                      <td className={`text-right ${e.credit != null ? "font-medium text-red-500" : "text-muted-foreground"}`}>
                        {e.credit != null ? fmt(Number(e.credit)) : "—"}
                      </td>
                      <td className="text-xs text-muted-foreground font-mono">{e.compte}</td>
                      <td>
                        <button onClick={() => deleteMut.mutate(e.id)} className="text-muted-foreground hover:text-red-500 transition-colors" title="Supprimer">
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {/* ═══════════════════════════════════════════════════════════════════
          ONGLET — TVA
      ════════════════════════════════════════════════════════════════════ */}
      {tab === "tva" && (
        <div className="space-y-5">
          {/* Sélecteurs période */}
          <div className="flex items-center gap-3 flex-wrap">
            <div className="flex items-center gap-2">
              <Label className="text-sm whitespace-nowrap">Exercice</Label>
              <Select value={String(tvaAnnee)} onValueChange={v => setTvaAnnee(Number(v))}>
                <SelectTrigger className="h-8 w-28 text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>{YEARS.map(y => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="flex items-center gap-2">
              <Label className="text-sm whitespace-nowrap">Mois</Label>
              <Select value={String(tvaMois)} onValueChange={v => setTvaMois(Number(v))}>
                <SelectTrigger className="h-8 w-40 text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {MOIS_LABELS.map((m, i) => <SelectItem key={i + 1} value={String(i + 1)}>{m}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>

          {tvaLoading ? (
            <div className="bg-card rounded-xl border p-8 text-center text-muted-foreground text-sm">Calcul en cours…</div>
          ) : tvaData ? (
            <>
              {/* KPIs TVA */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-card border rounded-xl p-4">
                  <p className="text-xs text-muted-foreground mb-1">TVA collectée (4455)</p>
                  <p className="text-xl font-bold text-foreground">{fmt(tvaData.collectee)}</p>
                  <p className="text-xs text-muted-foreground">MAD</p>
                </div>
                <div className="bg-card border rounded-xl p-4">
                  <p className="text-xs text-muted-foreground mb-1">TVA déductible (4456)</p>
                  <p className="text-xl font-bold text-foreground">{fmt(tvaData.deductible)}</p>
                  <p className="text-xs text-muted-foreground">MAD</p>
                </div>
                <div className={`border rounded-xl p-4 ${tvaData.aVerser > 0 ? "bg-amber-50 dark:bg-amber-950/20" : "bg-card"}`}>
                  <p className="text-xs text-muted-foreground mb-1">TVA nette à verser</p>
                  <p className={`text-xl font-bold ${tvaData.aVerser > 0 ? "text-amber-600" : "text-foreground"}`}>{fmt(tvaData.aVerser)}</p>
                  <p className="text-xs text-muted-foreground">MAD · avant le 20/{MOIS_LABELS[tvaMois % 12].slice(0, 3)}</p>
                </div>
                <div className={`border rounded-xl p-4 ${tvaData.creditReporte > 0 ? "bg-emerald-50 dark:bg-emerald-950/20" : "bg-card"}`}>
                  <p className="text-xs text-muted-foreground mb-1">Crédit reporté</p>
                  <p className={`text-xl font-bold ${tvaData.creditReporte > 0 ? "text-emerald-600" : "text-foreground"}`}>{fmt(tvaData.creditReporte)}</p>
                  <p className="text-xs text-muted-foreground">MAD · à reporter</p>
                </div>
              </div>

              {/* Détail calcul */}
              <div className="bg-card border rounded-xl p-5">
                <p className="text-sm font-semibold text-foreground mb-3">Détail du calcul — {MOIS_LABELS[tvaMois - 1]} {tvaAnnee}</p>
                <div className="space-y-1 text-sm max-w-md">
                  <div className="flex justify-between py-1.5 border-b">
                    <span className="text-muted-foreground">TVA facturée collectée</span>
                    <span className="font-medium">{fmt(tvaData.collectee)} MAD</span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b">
                    <span className="text-muted-foreground">— TVA sur achats déductible</span>
                    <span className="font-medium text-red-500">− {fmt(tvaData.deductible)} MAD</span>
                  </div>
                  <div className="flex justify-between py-1.5 font-semibold pt-2">
                    <span>{tvaData.nette >= 0 ? "= TVA à reverser à la DGI" : "= Crédit de TVA à reporter"}</span>
                    <span className={tvaData.nette >= 0 ? "text-amber-600" : "text-emerald-600"}>
                      {fmt(Math.abs(tvaData.nette))} MAD
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <Button variant="outline" size="sm" className="gap-1.5" onClick={() => toast.success("Déclaration TVA générée")}>
                  <Download size={13} /> Déclaration DGI (PDF)
                </Button>
              </div>
            </>
          ) : (
            <div className="bg-card rounded-xl border p-8 text-center text-muted-foreground text-sm">
              Aucune donnée TVA pour {MOIS_LABELS[tvaMois - 1]} {tvaAnnee}.
            </div>
          )}
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════
          ONGLET — GRAND-LIVRE
      ════════════════════════════════════════════════════════════════════ */}
      {tab === "grand-livre" && (
        <div className="space-y-4">
          {/* Barre de recherche */}
          <div className="flex items-center gap-3 flex-wrap">
            <div className="flex items-center gap-2 flex-1 min-w-0 max-w-sm">
              <Label className="text-sm whitespace-nowrap">Compte</Label>
              <Input
                placeholder="ex: 3421"
                value={glInput}
                onChange={e => setGlInput(e.target.value)}
                onKeyDown={e => e.key === "Enter" && setGlCompte(glInput.trim())}
                className="h-8 text-sm font-mono"
              />
              <Button size="sm" className="h-8 gap-1" onClick={() => setGlCompte(glInput.trim())}>
                <Search size={13} /> Chercher
              </Button>
            </div>
            <div className="flex items-center gap-2">
              <Label className="text-sm whitespace-nowrap">Exercice</Label>
              <Select value={String(glAnnee)} onValueChange={v => setGlAnnee(Number(v))}>
                <SelectTrigger className="h-8 w-28 text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>{YEARS.map(y => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            {glData && glCompte && (
              <div className="ml-auto text-sm text-muted-foreground">
                Solde :{" "}
                <span className={`font-semibold ${(glData.solde ?? 0) >= 0 ? "text-emerald-600" : "text-red-500"}`}>
                  {fmt(Math.abs(glData.solde ?? 0))} MAD {(glData.solde ?? 0) >= 0 ? "Débiteur" : "Créditeur"}
                </span>
              </div>
            )}
          </div>

          {!glCompte ? (
            <div className="bg-card rounded-xl border p-8 text-center text-muted-foreground text-sm">
              Saisissez un code de compte (ex : 3421) pour afficher son historique et son solde cumulé.
            </div>
          ) : glLoading ? (
            <div className="bg-card rounded-xl border p-8 text-center text-muted-foreground text-sm">Chargement…</div>
          ) : !glData || glData.lignes.length === 0 ? (
            <div className="bg-card rounded-xl border p-8 text-center text-muted-foreground text-sm">
              Aucune écriture pour le compte <span className="font-mono font-semibold">{glCompte}</span> en {glAnnee}.
            </div>
          ) : (
            <div className="bg-card rounded-xl border">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Date</th><th>Réf.</th><th>Jnl</th><th>Libellé</th>
                    <th className="text-right">Débit</th><th className="text-right">Crédit</th>
                    <th className="text-right">Solde cumulé</th>
                    <th title="Lettrage"><Tag size={12} /></th>
                  </tr>
                </thead>
                <tbody>
                  {glData.lignes.map(l => (
                    <tr key={l.id} className={l.lettrage ? "opacity-60" : ""}>
                      <td className="text-muted-foreground text-sm whitespace-nowrap">{new Date(l.date).toLocaleDateString("fr-MA")}</td>
                      <td className="font-mono text-sm">{l.ref}</td>
                      <td><span className="badge-primary text-xs">{l.journal}</span></td>
                      <td className="max-w-[200px] truncate text-sm">{l.libelle}</td>
                      <td className={`text-right ${l.debit != null ? "font-medium text-emerald-600" : "text-muted-foreground"}`}>
                        {l.debit != null ? fmt(Number(l.debit)) : "—"}
                      </td>
                      <td className={`text-right ${l.credit != null ? "font-medium text-red-500" : "text-muted-foreground"}`}>
                        {l.credit != null ? fmt(Number(l.credit)) : "—"}
                      </td>
                      <td className={`text-right font-semibold ${l.solde >= 0 ? "text-emerald-600" : "text-red-500"}`}>
                        {fmt(Math.abs(l.solde))}
                      </td>
                      <td>
                        <button
                          onClick={() => lettageMut.mutate({ id: l.id, lettrage: l.lettrage ? null : nextLetter })}
                          title={l.lettrage ? "Supprimer le lettrage" : "Lettrer"}
                          className={`text-xs font-mono px-1.5 py-0.5 rounded border transition-colors ${
                            l.lettrage
                              ? "bg-blue-100 text-blue-700 border-blue-200 hover:bg-red-100 hover:text-red-700 hover:border-red-200"
                              : "text-muted-foreground border-transparent hover:border-muted hover:text-blue-600"
                          }`}
                        >
                          {l.lettrage ?? "—"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════
          ONGLET — ÉTATS FINANCIERS
      ════════════════════════════════════════════════════════════════════ */}
      {tab === "etats" && (
        <div className="space-y-4">
          {/* Barre sous-onglets + sélecteur exercice */}
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div className="flex gap-1 bg-muted/50 p-1 rounded-lg">
              {(["balance", "bilan", "cpc"] as const).map(s => (
                <button
                  key={s}
                  onClick={() => setEtatsSubTab(s)}
                  className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
                    etatsSubTab === s ? "bg-card shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {s === "balance" ? "Balance générale" : s === "bilan" ? "Bilan" : "CPC"}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <Label className="text-sm">Exercice</Label>
              <Select value={String(etatsAnnee)} onValueChange={v => setEtatsAnnee(Number(v))}>
                <SelectTrigger className="h-8 w-28 text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>{YEARS.map(y => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>

          {balanceLoading ? (
            <div className="bg-card rounded-xl border p-8 text-center text-muted-foreground text-sm">Calcul en cours…</div>
          ) : balance.length === 0 ? (
            <div className="bg-card rounded-xl border p-8 text-center text-muted-foreground text-sm">
              Aucune écriture pour l'exercice {etatsAnnee}.
            </div>
          ) : (
            <>
              {/* ── Balance générale ── */}
              {etatsSubTab === "balance" && (
                <div className="bg-card rounded-xl border">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Compte</th><th>Libellé</th><th>Cl.</th>
                        <th className="text-right">Total débit</th><th className="text-right">Total crédit</th>
                        <th className="text-right">Solde débiteur</th><th className="text-right">Solde créditeur</th>
                      </tr>
                    </thead>
                    <tbody>
                      {balance.map(b => (
                        <tr key={b.compte}>
                          <td className="font-mono font-semibold text-foreground">{b.compte}</td>
                          <td className="text-sm">{b.nom}</td>
                          <td className="text-xs text-muted-foreground">{b.classe}</td>
                          <td className="text-right text-sm">{fmt(b.totalDebit)}</td>
                          <td className="text-right text-sm">{fmt(b.totalCredit)}</td>
                          <td className={`text-right font-medium ${b.soldeDebiteur > 0 ? "text-emerald-600" : "text-muted-foreground"}`}>
                            {b.soldeDebiteur > 0 ? fmt(b.soldeDebiteur) : "—"}
                          </td>
                          <td className={`text-right font-medium ${b.soldeCrediteur > 0 ? "text-red-500" : "text-muted-foreground"}`}>
                            {b.soldeCrediteur > 0 ? fmt(b.soldeCrediteur) : "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot className="font-semibold text-sm">
                      <tr>
                        <td colSpan={3} className="text-foreground">Totaux</td>
                        <td className="text-right">{fmt(balance.reduce((s, b) => s + b.totalDebit, 0))}</td>
                        <td className="text-right">{fmt(balance.reduce((s, b) => s + b.totalCredit, 0))}</td>
                        <td className="text-right text-emerald-600">{fmt(balance.reduce((s, b) => s + b.soldeDebiteur, 0))}</td>
                        <td className="text-right text-red-500">{fmt(balance.reduce((s, b) => s + b.soldeCrediteur, 0))}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}

              {/* ── Bilan ── */}
              {etatsSubTab === "bilan" && (() => {
                const totalActif  = bilanActifImmo + bilanActifCirc + bilanTreso;
                const totalPassif = bilanCapitaux + bilanDettes + resultatNet;
                const diff        = Math.abs(totalActif - totalPassif);
                return (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                      {/* Actif */}
                      <div className="bg-card border rounded-xl overflow-hidden">
                        <div className="px-4 py-3 bg-blue-50 dark:bg-blue-950/30 border-b">
                          <h3 className="font-semibold text-blue-700 dark:text-blue-400">ACTIF</h3>
                        </div>
                        <table className="data-table">
                          <tbody>
                            <tr><td>Actif immobilisé (Cl. 2)</td><td className="text-right font-semibold">{fmt(bilanActifImmo)}</td></tr>
                            <tr><td>Actif circulant (Cl. 3)</td><td className="text-right font-semibold">{fmt(bilanActifCirc)}</td></tr>
                            <tr><td>Trésorerie (Cl. 5)</td><td className="text-right font-semibold">{fmt(bilanTreso)}</td></tr>
                            <tr className="font-bold bg-muted/30 border-t-2">
                              <td>Total Actif</td>
                              <td className="text-right text-blue-700">{fmt(totalActif)} MAD</td>
                            </tr>
                          </tbody>
                        </table>
                      </div>
                      {/* Passif */}
                      <div className="bg-card border rounded-xl overflow-hidden">
                        <div className="px-4 py-3 bg-orange-50 dark:bg-orange-950/30 border-b">
                          <h3 className="font-semibold text-orange-700 dark:text-orange-400">PASSIF</h3>
                        </div>
                        <table className="data-table">
                          <tbody>
                            <tr><td>Financement permanent (Cl. 1)</td><td className="text-right font-semibold">{fmt(bilanCapitaux)}</td></tr>
                            <tr><td>Passif circulant (Cl. 4)</td><td className="text-right font-semibold">{fmt(bilanDettes)}</td></tr>
                            <tr>
                              <td>Résultat net {etatsAnnee}</td>
                              <td className={`text-right font-semibold ${resultatNet >= 0 ? "text-emerald-600" : "text-red-500"}`}>{fmt(resultatNet)}</td>
                            </tr>
                            <tr className="font-bold bg-muted/30 border-t-2">
                              <td>Total Passif</td>
                              <td className="text-right text-orange-700">{fmt(totalPassif)} MAD</td>
                            </tr>
                          </tbody>
                        </table>
                      </div>
                    </div>
                    {/* Vérification équilibre */}
                    <div className={`flex items-center gap-2 p-3 rounded-xl text-sm font-medium ${
                      diff < 1 ? "bg-emerald-50 dark:bg-emerald-950/20 text-emerald-700" : "bg-amber-50 dark:bg-amber-950/20 text-amber-700"
                    }`}>
                      {diff < 1
                        ? "✓ Bilan équilibré : Actif = Passif"
                        : `⚠ Déséquilibre de ${fmt(diff)} MAD — vérifiez vos écritures`}
                    </div>
                  </div>
                );
              })()}

              {/* ── CPC ── */}
              {etatsSubTab === "cpc" && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {/* Produits */}
                    <div className="bg-card border rounded-xl overflow-hidden">
                      <div className="px-4 py-3 bg-emerald-50 dark:bg-emerald-950/30 border-b">
                        <h3 className="font-semibold text-emerald-700">PRODUITS — Classe 7</h3>
                      </div>
                      <table className="data-table">
                        <tbody>
                          {balance.filter(b => b.classe === "7").map(b => (
                            <tr key={b.compte}>
                              <td className="font-mono text-xs text-muted-foreground w-16">{b.compte}</td>
                              <td className="text-sm">{b.nom}</td>
                              <td className="text-right font-medium text-emerald-600">{fmt(b.soldeCrediteur)}</td>
                            </tr>
                          ))}
                          {balance.filter(b => b.classe === "7").length === 0 && (
                            <tr><td colSpan={3} className="text-center text-muted-foreground text-sm py-4">Aucun produit</td></tr>
                          )}
                          <tr className="font-bold bg-muted/30 border-t-2">
                            <td colSpan={2}>Total Produits</td>
                            <td className="text-right text-emerald-700">{fmt(cpcProduits)} MAD</td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                    {/* Charges */}
                    <div className="bg-card border rounded-xl overflow-hidden">
                      <div className="px-4 py-3 bg-red-50 dark:bg-red-950/30 border-b">
                        <h3 className="font-semibold text-red-700">CHARGES — Classe 6</h3>
                      </div>
                      <table className="data-table">
                        <tbody>
                          {balance.filter(b => b.classe === "6").map(b => (
                            <tr key={b.compte}>
                              <td className="font-mono text-xs text-muted-foreground w-16">{b.compte}</td>
                              <td className="text-sm">{b.nom}</td>
                              <td className="text-right font-medium text-red-500">{fmt(b.soldeDebiteur)}</td>
                            </tr>
                          ))}
                          {balance.filter(b => b.classe === "6").length === 0 && (
                            <tr><td colSpan={3} className="text-center text-muted-foreground text-sm py-4">Aucune charge</td></tr>
                          )}
                          <tr className="font-bold bg-muted/30 border-t-2">
                            <td colSpan={2}>Total Charges</td>
                            <td className="text-right text-red-700">{fmt(cpcCharges)} MAD</td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </div>
                  {/* Résultat net */}
                  <div className={`p-5 rounded-xl border ${resultatNet >= 0 ? "bg-emerald-50 dark:bg-emerald-950/20 border-emerald-200" : "bg-red-50 dark:bg-red-950/20 border-red-200"}`}>
                    <div className="flex justify-between items-center">
                      <span className="font-bold text-lg">Résultat net — exercice {etatsAnnee}</span>
                      <span className={`text-2xl font-bold ${resultatNet >= 0 ? "text-emerald-700" : "text-red-700"}`}>
                        {resultatNet >= 0 ? "+" : ""}{fmt(resultatNet)} MAD
                      </span>
                    </div>
                    <p className="text-sm text-muted-foreground mt-1">
                      {resultatNet >= 0 ? "Bénéfice" : "Déficit"} = Produits ({fmt(cpcProduits)}) − Charges ({fmt(cpcCharges)})
                    </p>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
