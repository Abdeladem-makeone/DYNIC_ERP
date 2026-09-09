import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
  Legend, ResponsiveContainer,
} from "recharts";
import { TrendingUp, Wallet, ArrowDownCircle, ArrowUpCircle, Download, Filter, X } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { PageLoader } from "@/components/PageLoader";
import { ErrorState } from "@/components/ErrorState";
import { apiGet } from "@/lib/api";
import { toast } from "@/components/ui/sonner";

// ─── Types ────────────────────────────────────────────────────────────────────

interface CashflowMois {
  mois: string;  // "2026-03"
  recettes: number;
  depenses: number;
  net: number;
}

interface Solde {
  recettes: number;
  charges: number;
  solde: number;
}

interface Transaction {
  id: string;
  type: "recette" | "depense";
  montant: number;
  date: string;
  description: string;
  reference?: string;
  categorie?: string;
  mode?: string;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

const fmt  = (n: number) => n.toLocaleString("fr-MA", { maximumFractionDigits: 0 }) + " MAD";
const fmtK = (n: number) => (n >= 1_000_000 ? `${(n / 1_000_000).toFixed(2)}M` : n >= 1000 ? `${(n / 1000).toFixed(0)}K` : String(n)) + " MAD";

function moisLabel(m: string) {
  const [year, month] = m.split("-");
  const names = ["", "Jan", "Fév", "Mar", "Avr", "Mai", "Jun", "Jul", "Aoû", "Sep", "Oct", "Nov", "Déc"];
  return `${names[parseInt(month)]} ${year.slice(2)}`;
}

// ─── Tooltip ─────────────────────────────────────────────────────────────────

function CustomTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-card border rounded-lg shadow-lg p-3 text-sm">
      <p className="font-semibold text-foreground mb-1.5">{label}</p>
      {payload.map((p: any) => (
        <div key={p.name} className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full" style={{ backgroundColor: p.color }} />
          <span className="text-muted-foreground">
            {p.name === "recettes" ? "Entrées" : p.name === "depenses" ? "Sorties" : "Net"} :
          </span>
          <span className="font-medium">{fmtK(p.value)}</span>
        </div>
      ))}
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function TresoreriePage() {
  const qc = useQueryClient();
  const [periode, setPeriode] = useState("6");
  const [filterType, setFilterType] = useState("tous");
  const [debut, setDebut] = useState("");
  const [fin, setFin] = useState("");

  const moisCount = parseInt(periode);

  const cfParams = new URLSearchParams();
  if (debut && fin) { cfParams.set("debut", debut); cfParams.set("fin", fin); }
  else { cfParams.set("mois", String(moisCount)); }

  const txParams = new URLSearchParams({ limit: "50" });
  if (filterType !== "tous") txParams.set("type", filterType);
  if (debut) txParams.set("debut", debut);
  if (fin)   txParams.set("fin", fin);

  const { data: cashflow = [], isLoading: cfLoading, isError: cfError } = useQuery({
    queryKey: ["tresorerie-cashflow", moisCount, debut, fin],
    queryFn: () => apiGet<CashflowMois[]>(`/api/tresorerie/cashflow?${cfParams}`),
  });

  const { data: solde, isLoading: soldeLoading, isError: soldeError } = useQuery({
    queryKey: ["tresorerie-solde"],
    queryFn: () => apiGet<Solde>("/api/tresorerie/solde"),
  });

  const { data: transactions = [], isLoading: txLoading } = useQuery({
    queryKey: ["tresorerie-transactions", filterType, debut, fin],
    queryFn: () => apiGet<Transaction[]>(`/api/tresorerie/transactions?${txParams}`),
  });

  const isLoading = cfLoading || soldeLoading;
  const isError   = cfError || soldeError;

  const chartData = cashflow.map(m => ({ ...m, mois: moisLabel(m.mois) }));

  const totalEntrees = transactions.filter(t => t.type === "recette").reduce((s, t) => s + Math.abs(t.montant), 0);
  const totalSorties = transactions.filter(t => t.type === "depense").reduce((s, t) => s + Math.abs(t.montant), 0);
  const soldeNet     = totalEntrees - totalSorties;

  const filteredTx = transactions;

  const clearDates = () => { setDebut(""); setFin(""); };

  const retry = () => {
    qc.invalidateQueries({ queryKey: ["tresorerie-cashflow"] });
    qc.invalidateQueries({ queryKey: ["tresorerie-solde"] });
    qc.invalidateQueries({ queryKey: ["tresorerie-transactions"] });
  };

  if (isLoading) return <PageLoader rows={4} columns={4} />;
  if (isError)   return <ErrorState onRetry={retry} />;

  return (
    <div className="space-y-5">

      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-bold text-foreground">Trésorerie</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Suivi en temps réel de vos flux financiers</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1.5">
            <Input type="date" value={debut} onChange={e => setDebut(e.target.value)} className="h-8 w-36 text-xs" placeholder="Du" />
            <span className="text-xs text-muted-foreground">→</span>
            <Input type="date" value={fin}   onChange={e => setFin(e.target.value)}   className="h-8 w-36 text-xs" placeholder="Au" />
            {(debut || fin) && (
              <button onClick={clearDates} className="text-muted-foreground hover:text-foreground">
                <X size={13} />
              </button>
            )}
          </div>
          {!(debut && fin) && (
            <Select value={periode} onValueChange={setPeriode}>
              <SelectTrigger className="h-8 w-28 text-sm"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="3">3 mois</SelectItem>
                <SelectItem value="6">6 mois</SelectItem>
                <SelectItem value="12">12 mois</SelectItem>
              </SelectContent>
            </Select>
          )}
          <Button size="sm" variant="outline" className="gap-1.5 h-8" onClick={() => toast.info("Export non disponible")}>
            <Download size={13} /> Exporter
          </Button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-card border rounded-xl p-4 col-span-2 sm:col-span-1">
          <div className="flex items-center gap-2 mb-2">
            <Wallet size={16} className="text-primary" />
            <span className="text-xs text-muted-foreground font-medium">Solde net total</span>
          </div>
          <p className="text-2xl font-black text-foreground">{fmtK(solde?.solde ?? 0)}</p>
          <p className="text-xs text-muted-foreground mt-0.5">Recettes − charges</p>
        </div>
        <div className="bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-100 dark:border-emerald-800 rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <ArrowUpCircle size={16} className="text-emerald-600" />
            <span className="text-xs text-emerald-700 font-medium">Total recettes</span>
          </div>
          <p className="text-xl font-bold text-emerald-700">{fmtK(solde?.recettes ?? 0)}</p>
        </div>
        <div className="bg-red-50 dark:bg-red-900/20 border border-red-100 dark:border-red-800 rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <ArrowDownCircle size={16} className="text-red-500" />
            <span className="text-xs text-red-600 font-medium">Total charges</span>
          </div>
          <p className="text-xl font-bold text-red-600">{fmtK(solde?.charges ?? 0)}</p>
        </div>
        <div className={`border rounded-xl p-4 ${soldeNet >= 0 ? "bg-blue-50 dark:bg-blue-900/20 border-blue-100" : "bg-orange-50 border-orange-100"}`}>
          <div className="flex items-center gap-2 mb-2">
            <TrendingUp size={16} className={soldeNet >= 0 ? "text-blue-600" : "text-orange-500"} />
            <span className={`text-xs font-medium ${soldeNet >= 0 ? "text-blue-700" : "text-orange-600"}`}>Flux net (récent)</span>
          </div>
          <p className={`text-xl font-bold ${soldeNet >= 0 ? "text-blue-700" : "text-orange-600"}`}>
            {soldeNet >= 0 ? "+" : ""}{fmtK(soldeNet)}
          </p>
        </div>
      </div>

      {/* Graphique */}
      <div className="bg-card border rounded-xl p-5">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-sm font-semibold text-foreground">Évolution de la trésorerie</h2>
          <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded">{periode} derniers mois</span>
        </div>
        {chartData.length === 0 ? (
          <div className="h-[260px] flex items-center justify-center text-sm text-muted-foreground">
            Aucune donnée pour la période sélectionnée
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={260}>
            <AreaChart data={chartData} margin={{ top: 5, right: 10, left: 10, bottom: 5 }}>
              <defs>
                <linearGradient id="gradEntrees" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%"  stopColor="#10b981" stopOpacity={0.15} />
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="gradSorties" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%"  stopColor="#ef4444" stopOpacity={0.15} />
                  <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="gradNet" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%"  stopColor="#3b82f6" stopOpacity={0.2} />
                  <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
              <XAxis dataKey="mois" tick={{ fontSize: 11 }} />
              <YAxis tickFormatter={v => fmtK(v).replace(" MAD", "")} tick={{ fontSize: 10 }} width={55} />
              <Tooltip content={<CustomTooltip />} />
              <Legend formatter={(v: string) => v === "recettes" ? "Entrées" : v === "depenses" ? "Sorties" : "Net"} />
              <Area type="monotone" dataKey="recettes" stroke="#10b981" strokeWidth={2} fill="url(#gradEntrees)" />
              <Area type="monotone" dataKey="depenses" stroke="#ef4444" strokeWidth={2} fill="url(#gradSorties)" strokeDasharray="4 2" />
              <Area type="monotone" dataKey="net"      stroke="#3b82f6" strokeWidth={2.5} fill="url(#gradNet)" />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Flux récents */}
      <div className="bg-card border rounded-xl">
        <div className="flex items-center justify-between px-5 py-4 border-b">
          <h2 className="text-sm font-semibold text-foreground">Flux récents</h2>
          <div className="flex items-center gap-2">
            <Filter size={13} className="text-muted-foreground" />
            <Select value={filterType} onValueChange={v => setFilterType(v)}>
              <SelectTrigger className="h-7 w-28 text-xs border-none"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="tous">Tous</SelectItem>
                <SelectItem value="recette">Entrées</SelectItem>
                <SelectItem value="depense">Sorties</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {txLoading ? (
          <div className="p-6 text-center text-sm text-muted-foreground">Chargement…</div>
        ) : filteredTx.length === 0 ? (
          <div className="p-8 text-center text-sm text-muted-foreground">Aucune transaction</div>
        ) : (
          <div className="divide-y">
            {filteredTx.map(tx => (
              <div key={tx.id} className="flex items-center gap-3 px-5 py-3">
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${tx.type === "recette" ? "bg-emerald-50 text-emerald-600" : "bg-red-50 text-red-500"}`}>
                  {tx.type === "recette" ? <ArrowUpCircle size={15} /> : <ArrowDownCircle size={15} />}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-foreground truncate">{tx.description}</p>
                  <p className="text-xs text-muted-foreground">
                    {new Date(tx.date).toLocaleDateString("fr-MA")}
                    {tx.reference ? ` · ${tx.reference}` : ""}
                    {tx.categorie ? ` · ${tx.categorie}` : ""}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className={`text-sm font-bold ${tx.type === "recette" ? "text-emerald-600" : "text-red-500"}`}>
                    {tx.type === "recette" ? "+" : "-"}{fmt(Math.abs(tx.montant))}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="px-5 py-3 border-t bg-muted/30 rounded-b-xl">
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">Flux net ({filteredTx.length} opérations)</span>
            <span className={`font-bold ${soldeNet >= 0 ? "text-emerald-600" : "text-red-500"}`}>
              {soldeNet >= 0 ? "+" : ""}{fmt(soldeNet)}
            </span>
          </div>
        </div>
      </div>

    </div>
  );
}
