import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer,
} from "recharts";
import {
  TrendingUp, TrendingDown, Minus, Target, DollarSign,
  Users, Wrench, FolderOpen, Package, Clock, ChevronRight,
} from "lucide-react";
import { apiGet } from "@/lib/api";

// ─── Types ────────────────────────────────────────────────────────────────────

type Periode = "3m" | "6m" | "12m";
type Module  = "Tous" | "Finance" | "CRM" | "Services" | "Projets" | "Stock" | "Équipe";

interface KpiResponse {
  finance: {
    ca:       { valeur: number; evolution: number };
    depenses: { valeur: number; evolution: number };
    marge:    { valeur: number; evolution: number; pct: number };
  };
  crm: {
    clientsActifs:  number;
    devisEnvoyes:   number;
    devisAcceptes:  number;
    tauxConversion: number;
  };
  services: {
    interventionsTotal: number;
    dureeMoyenne:       number;
    tauxResolution:     number;
    ticketsOuverts:     number;
  };
  projets: {
    actifs:          number;
    enRetard:        number;
    avancementMoyen: number;
    budgetTotal:     number;
    rentabilite:     number;
  };
  stock: {
    articles:          number;
    alertes:           number;
    mouvementsRecents: number;
  };
  equipe: {
    actifs:  number;
    total:   number;
    heures:  number;
  };
}

interface ChartPoint { mois: string; ca: number; depenses: number; marge: number }

// ─── Helpers ──────────────────────────────────────────────────────────────────

function fmt(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000)     return `${(n / 1_000).toFixed(0)}K`;
  return String(Math.round(n));
}

function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse bg-muted rounded ${className}`} />;
}

function KpiSkeleton() { return <Skeleton className="h-24 rounded-xl" />; }

// ─── KPI card ─────────────────────────────────────────────────────────────────

function KPI({
  label, value, sub, pct: deltaPct, up, onClick, mini,
}: {
  label: string; value: string; sub?: string;
  pct?: number; up?: boolean | null; onClick?: () => void;
  mini?: { data: { v: number }[]; color: string };
}) {
  return (
    <div
      className={`bg-white rounded-xl border border-border p-4 ${onClick ? "cursor-pointer hover:shadow-sm" : ""}`}
      onClick={onClick}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <p className="text-xs text-muted-foreground truncate">{label}</p>
          <p className="text-2xl font-bold mt-1 truncate">{value}</p>
          {sub && <p className="text-xs text-muted-foreground mt-0.5">{sub}</p>}
          {deltaPct !== undefined && (
            <div className={`flex items-center gap-0.5 text-xs mt-1 ${
              up === true ? "text-green-600" : up === false ? "text-red-500" : "text-muted-foreground"
            }`}>
              {up === true  ? <TrendingUp  className="h-3 w-3" /> :
               up === false ? <TrendingDown className="h-3 w-3" /> :
               <Minus className="h-3 w-3" />}
              {deltaPct > 0 ? "+" : ""}{deltaPct}% vs période préc.
            </div>
          )}
        </div>
        {mini && (
          <ResponsiveContainer width={60} height={40}>
            <LineChart data={mini.data} margin={{ top: 2, right: 2, bottom: 2, left: 2 }}>
              <Line type="monotone" dataKey="v" stroke={mini.color} strokeWidth={1.5} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}

// ─── Section ──────────────────────────────────────────────────────────────────

function Section({ title, icon, color, children, onNav, navLabel }: {
  title: string; icon: React.ReactNode; color: string; children: React.ReactNode;
  onNav?: () => void; navLabel?: string;
}) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className={`flex items-center gap-2 px-3 py-1.5 rounded-lg ${color}`}>
          {icon}<span className="text-sm font-semibold">{title}</span>
        </div>
        {onNav && (
          <button className="text-xs text-primary flex items-center gap-0.5 hover:underline" onClick={onNav}>
            {navLabel}<ChevronRight className="h-3 w-3" />
          </button>
        )}
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">{children}</div>
    </div>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────

export default function KPIPage() {
  const navigate = useNavigate();
  const [periode, setPeriode] = useState<Periode>("6m");
  const [module,  setModule]  = useState<Module>("Tous");

  const MODULES:  Module[]                        = ["Tous", "Finance", "CRM", "Services", "Projets", "Stock", "Équipe"];
  const PERIODES: { v: Periode; label: string }[] = [
    { v: "3m", label: "3 mois" }, { v: "6m", label: "6 mois" }, { v: "12m", label: "12 mois" },
  ];

  const months = periode === "3m" ? 3 : periode === "6m" ? 6 : 12;

  const { data: kpis, isLoading: loadingKpis } = useQuery<KpiResponse>({
    queryKey: ["dashboard", "kpis", months],
    queryFn:  () => apiGet(`/api/dashboard/kpis?period=${months}`),
    staleTime: 60_000,
  });

  const { data: chartData, isLoading: loadingChart } = useQuery<ChartPoint[]>({
    queryKey: ["dashboard", "chart", months],
    queryFn:  () => apiGet(`/api/dashboard/chart?months=${months}`),
    staleTime: 60_000,
  });

  const show = (m: Module) => module === "Tous" || module === m;

  const caSparkline   = (chartData ?? []).map(d => ({ v: d.ca }));
  const margSparkline = (chartData ?? []).map(d => ({ v: d.marge }));

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2">
            <Target className="h-5 w-5 text-primary" /> Indicateurs clés (KPI)
          </h1>
          <p className="text-sm text-muted-foreground">Données temps réel · Tous les modules</p>
        </div>
        <div className="flex gap-2">
          <div className="flex gap-1 bg-muted rounded-lg p-1">
            {PERIODES.map(p => (
              <button key={p.v} onClick={() => setPeriode(p.v)}
                className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                  periode === p.v ? "bg-white shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"
                }`}>
                {p.label}
              </button>
            ))}
          </div>
          <select className="h-9 border border-border rounded-md px-3 text-sm bg-white"
            value={module} onChange={e => setModule(e.target.value as Module)}>
            {MODULES.map(m => <option key={m}>{m}</option>)}
          </select>
        </div>
      </div>

      {/* ── Finance ── */}
      {show("Finance") && (
        <Section title="Finance" icon={<DollarSign className="h-4 w-4" />}
          color="bg-green-50 text-green-700"
          onNav={() => navigate("/finance/comptabilite")} navLabel="Comptabilité">
          {loadingKpis || loadingChart
            ? <>{Array.from({ length: 4 }).map((_, i) => <KpiSkeleton key={i} />)}</>
            : <>
                <KPI label="Chiffre d'affaires" value={`${fmt(kpis?.finance.ca.valeur ?? 0)} MAD`}
                  sub={`sur ${months} mois`} pct={kpis?.finance.ca.evolution}
                  up={(kpis?.finance.ca.evolution ?? 0) >= 0}
                  mini={{ data: caSparkline, color: "#14b8a6" }} />
                <KPI label="Dépenses totales" value={`${fmt(kpis?.finance.depenses.valeur ?? 0)} MAD`}
                  sub={`sur ${months} mois`} pct={kpis?.finance.depenses.evolution}
                  up={(kpis?.finance.depenses.evolution ?? 0) <= 0}
                  mini={{ data: (chartData ?? []).map(d => ({ v: d.depenses })), color: "#f59e0b" }} />
                <KPI label="Marge brute" value={`${fmt(kpis?.finance.marge.valeur ?? 0)} MAD`}
                  sub={`${kpis?.finance.marge.pct ?? 0}% du CA`}
                  pct={kpis?.finance.marge.evolution} up={(kpis?.finance.marge.evolution ?? 0) >= 0}
                  mini={{ data: margSparkline, color: "#6366f1" }} />
                <KPI label="Cash disponible" value="—" sub="Voir trésorerie" />
              </>
          }
        </Section>
      )}

      {/* ── CRM ── */}
      {show("CRM") && (
        <Section title="CRM & Ventes" icon={<Users className="h-4 w-4" />}
          color="bg-blue-50 text-blue-700"
          onNav={() => navigate("/vente/crm")} navLabel="CRM">
          {loadingKpis
            ? <>{Array.from({ length: 4 }).map((_, i) => <KpiSkeleton key={i} />)}</>
            : <>
                <KPI label="Clients actifs" value={String(kpis?.crm.clientsActifs ?? 0)} sub="portefeuille" />
                <KPI label="Devis envoyés"  value={String(kpis?.crm.devisEnvoyes  ?? 0)} sub={`sur ${months} mois`} />
                <KPI label="Devis acceptés" value={String(kpis?.crm.devisAcceptes ?? 0)}
                  sub={`taux ${kpis?.crm.tauxConversion ?? 0}%`} />
                <KPI label="Taux conversion" value={`${kpis?.crm.tauxConversion ?? 0}%`}
                  up={(kpis?.crm.tauxConversion ?? 0) >= 50} />
              </>
          }
        </Section>
      )}

      {/* ── Services ── */}
      {show("Services") && (
        <Section title="Services & SAV" icon={<Wrench className="h-4 w-4" />}
          color="bg-amber-50 text-amber-700"
          onNav={() => navigate("/interventions")} navLabel="Interventions">
          {loadingKpis
            ? <>{Array.from({ length: 4 }).map((_, i) => <KpiSkeleton key={i} />)}</>
            : <>
                <KPI label="Interventions total" value={String(kpis?.services.interventionsTotal ?? 0)} />
                <KPI label="Durée moyenne" value={`${kpis?.services.dureeMoyenne ?? 0}h`} sub="par intervention" />
                <KPI label="Taux résolution" value={`${kpis?.services.tauxResolution ?? 0}%`}
                  pct={(kpis?.services.tauxResolution ?? 0) - 70}
                  up={(kpis?.services.tauxResolution ?? 0) >= 70} />
                <KPI label="Tickets SAV ouverts" value={String(kpis?.services.ticketsOuverts ?? 0)}
                  up={(kpis?.services.ticketsOuverts ?? 0) === 0} />
              </>
          }
        </Section>
      )}

      {/* ── Projets ── */}
      {show("Projets") && (
        <Section title="Projets" icon={<FolderOpen className="h-4 w-4" />}
          color="bg-purple-50 text-purple-700"
          onNav={() => navigate("/projets")} navLabel="Projets">
          {loadingKpis
            ? <>{Array.from({ length: 4 }).map((_, i) => <KpiSkeleton key={i} />)}</>
            : <>
                <KPI label="Projets actifs" value={String(kpis?.projets.actifs ?? 0)}
                  sub={`${kpis?.projets.enRetard ?? 0} en retard`}
                  up={(kpis?.projets.enRetard ?? 0) === 0} />
                <KPI label="Avancement moyen" value={`${kpis?.projets.avancementMoyen ?? 0}%`} sub="projets en cours" />
                <KPI label="Budget total actifs" value={`${fmt(kpis?.projets.budgetTotal ?? 0)} MAD`} />
                <KPI label="Rentabilité moy." value={`${kpis?.projets.rentabilite ?? 0}%`}
                  sub="projets terminés"
                  pct={(kpis?.projets.rentabilite ?? 0) - 20}
                  up={(kpis?.projets.rentabilite ?? 0) >= 20} />
              </>
          }
        </Section>
      )}

      {/* ── Stock ── */}
      {show("Stock") && (
        <Section title="Stock & Produits" icon={<Package className="h-4 w-4" />}
          color="bg-orange-50 text-orange-700"
          onNav={() => navigate("/stock/produits")} navLabel="Stock">
          {loadingKpis
            ? <>{Array.from({ length: 4 }).map((_, i) => <KpiSkeleton key={i} />)}</>
            : <>
                <KPI label="Articles en catalogue" value={String(kpis?.stock.articles ?? 0)} />
                <KPI label="Articles en alerte" value={String(kpis?.stock.alertes ?? 0)}
                  sub="stock sous seuil min" up={(kpis?.stock.alertes ?? 0) === 0} />
                <KPI label="Valeur stock" value="—" sub="Données en temps réel" />
                <KPI label="Mouvements récents" value={String(kpis?.stock.mouvementsRecents ?? 0)} sub="7 derniers jours" />
              </>
          }
        </Section>
      )}

      {/* ── Équipe ── */}
      {show("Équipe") && (
        <Section title="Équipe & RH" icon={<Clock className="h-4 w-4" />}
          color="bg-rose-50 text-rose-700"
          onNav={() => navigate("/equipe/employes")} navLabel="Employés">
          {loadingKpis
            ? <>{Array.from({ length: 4 }).map((_, i) => <KpiSkeleton key={i} />)}</>
            : <>
                <KPI label="Employés actifs" value={String(kpis?.equipe.actifs ?? 0)}
                  sub={`/${kpis?.equipe.total ?? 0} au total`} />
                <KPI label="Heures saisies" value={`${kpis?.equipe.heures ?? 0}h`} sub="feuilles de temps" />
                <KPI label="Coût MO" value="—" sub="Voir feuille de temps" />
                <KPI label="Masse salariale" value="—" sub="Données RH" />
              </>
          }
        </Section>
      )}

      {/* Trend chart */}
      {show("Finance") && (
        <div className="bg-white rounded-xl border border-border p-5">
          <h3 className="font-semibold mb-4">Évolution CA / Dépenses / Marge — {months} mois</h3>
          {loadingChart
            ? <Skeleton className="h-[200px]" />
            : (
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={chartData ?? []} margin={{ top: 5, right: 20, left: 10, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="mois" tick={{ fontSize: 11 }} />
                  <YAxis tickFormatter={v => `${(v / 1000).toFixed(0)}K`} tick={{ fontSize: 11 }} width={45} />
                  <Tooltip formatter={(v: number, name: string) => [`${v.toLocaleString("fr-MA")} MAD`, name]} />
                  <Bar dataKey="ca"       name="CA"       fill="#14b8a6" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="depenses" name="Dépenses" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="marge"    name="Marge"    fill="#6366f1" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )
          }
        </div>
      )}
    </div>
  );
}
