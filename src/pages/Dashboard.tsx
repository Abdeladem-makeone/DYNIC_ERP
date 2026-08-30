import { useNavigate } from "react-router-dom";
import { useQuery }    from "@tanstack/react-query";
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
} from "recharts";
import {
  TrendingUp, ArrowUpRight, ArrowDownRight, Minus,
  CreditCard, Wrench, FolderOpen, Package, Users, AlertTriangle, Loader2,
} from "lucide-react";
import { apiGet } from "@/lib/api";

// ─── Types ────────────────────────────────────────────────────────────────────

interface KpiData {
  finance:  { ca: { valeur: number; evolution: number }; depenses: { valeur: number }; marge: { valeur: number; pct: number } };
  crm:      { clientsActifs: number };
  projets:  { actifs: number; enRetard: number };
  services: { interventionsTotal: number };
  stock:    { alertes: number; articles: number };
  equipe:   { actifs: number };
  finances: { facturesEnRetard: number };
}

interface ChartPoint { mois: string; ca: number; depenses: number; marge: number }

interface ActivityData {
  recentFactures: { id: string; numero: string; total: number; statut: string; echeance: string; client: { nom: string } }[];
  recentClients:  { id: string; nom: string; ville: string; type: string; createdAt: string }[];
  intParType:     { type: string; count: number }[];
}

// ─── Couleurs pie ─────────────────────────────────────────────────────────────

const PIE_COLORS = ["#14b8a6", "#6366f1", "#f59e0b", "#ef4444", "#8b5cf6", "#10b981"];

const STATUT_COLORS: Record<string, string> = {
  PAYEE:               "bg-green-100 text-green-700",
  PARTIELLEMENT_PAYEE: "bg-amber-100 text-amber-700",
  EN_RETARD:           "bg-red-100 text-red-600",
  ENVOYEE:             "bg-blue-100 text-blue-700",
  EN_ATTENTE:          "bg-orange-100 text-orange-700",
  BROUILLON:           "bg-gray-100 text-gray-600",
};

const STATUT_LABELS: Record<string, string> = {
  PAYEE: "Payée", PARTIELLEMENT_PAYEE: "Part.", EN_RETARD: "Retard",
  ENVOYEE: "Envoyée", EN_ATTENTE: "En attente", BROUILLON: "Brouillon",
};

// ─── KPI card ─────────────────────────────────────────────────────────────────

function KpiCard({
  title, value, sub, change, up, icon, color = "primary", onClick,
}: {
  title: string; value: string; sub?: string; change?: string;
  up?: boolean; icon: React.ReactNode; color?: string; onClick?: () => void;
}) {
  return (
    <div
      className={`bg-white rounded-xl border border-border p-4 flex gap-3 items-start ${onClick ? "cursor-pointer hover:shadow-md transition-shadow" : ""}`}
      onClick={onClick}
    >
      <div className={`p-2.5 rounded-lg mt-0.5 ${
        color === "primary" ? "bg-primary/10 text-primary" :
        color === "green"   ? "bg-green-100 text-green-600" :
        color === "amber"   ? "bg-amber-100 text-amber-600" :
        color === "red"     ? "bg-red-100 text-red-500" :
        "bg-purple-100 text-purple-600"
      }`}>{icon}</div>
      <div className="flex-1 min-w-0">
        <p className="text-xs text-muted-foreground">{title}</p>
        <p className="text-xl font-bold truncate">{value}</p>
        {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
        {change && (
          <div className={`flex items-center gap-1 text-xs mt-0.5 ${up === true ? "text-green-600" : up === false ? "text-red-500" : "text-muted-foreground"}`}>
            {up === true  ? <ArrowUpRight className="h-3 w-3" /> :
             up === false ? <ArrowDownRight className="h-3 w-3" /> :
             <Minus className="h-3 w-3" />}
            {change}
          </div>
        )}
      </div>
    </div>
  );
}

function ChartTooltip({ active, payload, label }: { active?: boolean; payload?: { value: number; name: string; color: string }[]; label?: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white border border-border rounded-lg shadow-lg p-3 text-xs">
      <p className="font-semibold mb-1">{label}</p>
      {payload.map((p, i) => (
        <p key={i} style={{ color: p.color }}>{p.name}: {p.value.toLocaleString("fr-MA")} MAD</p>
      ))}
    </div>
  );
}

function PieTooltip({ active, payload }: { active?: boolean; payload?: { name: string; value: number }[] }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white border border-border rounded-lg shadow p-2 text-xs">
      <p className="font-medium">{payload[0].name}</p>
      <p className="text-muted-foreground">{payload[0].value} interventions</p>
    </div>
  );
}

function fmt(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000)     return `${(n / 1_000).toFixed(0)}K`;
  return String(Math.round(n));
}

// ─── Skeleton loader ──────────────────────────────────────────────────────────

function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse bg-muted rounded ${className}`} />;
}

// ─── Dashboard ────────────────────────────────────────────────────────────────

export default function Dashboard() {
  const navigate = useNavigate();

  const { data: kpis, isLoading: loadingKpis } = useQuery<KpiData>({
    queryKey: ["dashboard", "kpis"],
    queryFn:  () => apiGet("/api/dashboard/kpis"),
    staleTime: 60_000,
  });

  const { data: chartData, isLoading: loadingChart } = useQuery<ChartPoint[]>({
    queryKey: ["dashboard", "chart"],
    queryFn:  () => apiGet("/api/dashboard/chart?months=6"),
    staleTime: 60_000,
  });

  const { data: activity, isLoading: loadingActivity } = useQuery<ActivityData>({
    queryKey: ["dashboard", "activity"],
    queryFn:  () => apiGet("/api/dashboard/activity"),
    staleTime: 60_000,
  });

  const caEvol       = kpis?.finance.ca.evolution ?? 0;
  const projRetard   = kpis?.projets.enRetard ?? 0;
  const stockAlertes = kpis?.stock.alertes ?? 0;

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-xl font-bold">Tableau de bord</h1>
        <p className="text-sm text-muted-foreground">
          DYNIC Sarl — Vue d'ensemble au {new Date().toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })}
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
        {loadingKpis ? (
          Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-xl" />
          ))
        ) : (
          <>
            <KpiCard
              title="CA en cours"
              value={`${fmt(kpis?.finance.ca.valeur ?? 0)} MAD`}
              sub="Période sélectionnée"
              change={`${caEvol > 0 ? "+" : ""}${caEvol}% vs période préc.`}
              up={caEvol > 0}
              icon={<TrendingUp className="h-4 w-4" />}
              color="primary"
              onClick={() => navigate("/kpi")}
            />
            <KpiCard
              title="Marge brute"
              value={`${fmt(kpis?.finance.marge.valeur ?? 0)} MAD`}
              sub={`${kpis?.finance.marge.pct ?? 0}% du CA`}
              icon={<CreditCard className="h-4 w-4" />}
              color="green"
              onClick={() => navigate("/finance/comptabilite")}
            />
            <KpiCard
              title="Interventions"
              value={String(kpis?.services.interventionsTotal ?? 0)}
              sub="Total"
              icon={<Wrench className="h-4 w-4" />}
              color="amber"
              onClick={() => navigate("/interventions")}
            />
            <KpiCard
              title="Projets actifs"
              value={String(kpis?.projets.actifs ?? 0)}
              sub={projRetard > 0 ? `${projRetard} en retard ⚠` : "À jour"}
              up={projRetard === 0}
              icon={<FolderOpen className="h-4 w-4" />}
              onClick={() => navigate("/projets")}
            />
            <KpiCard
              title="Stock alerte"
              value={String(stockAlertes)}
              sub={`${kpis?.stock.articles ?? 0} articles`}
              change={stockAlertes > 0 ? "Réapprovisionnement" : "Stock OK"}
              up={stockAlertes === 0}
              icon={<Package className="h-4 w-4" />}
              color={stockAlertes > 0 ? "red" : "green"}
              onClick={() => navigate("/stock/produits")}
            />
            <KpiCard
              title="Équipe"
              value={String(kpis?.equipe.actifs ?? 0)}
              sub="employés actifs"
              icon={<Users className="h-4 w-4" />}
              color="purple"
              onClick={() => navigate("/equipe/employes")}
            />
          </>
        )}
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-3 gap-4">
        {/* CA vs Dépenses */}
        <div className="col-span-2 bg-white rounded-xl border border-border p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-semibold">Chiffre d'affaires vs Dépenses</h2>
              <p className="text-xs text-muted-foreground">6 derniers mois · MAD</p>
            </div>
            <button className="text-xs text-primary hover:underline" onClick={() => navigate("/kpi")}>Voir KPIs →</button>
          </div>
          {loadingChart ? (
            <Skeleton className="h-[220px]" />
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <AreaChart data={chartData ?? []} margin={{ top: 5, right: 10, left: 10, bottom: 5 }}>
                <defs>
                  <linearGradient id="gradCA" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#14b8a6" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#14b8a6" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="gradDep" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#f59e0b" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="mois" tick={{ fontSize: 11 }} />
                <YAxis tickFormatter={v => `${(v / 1000).toFixed(0)}K`} tick={{ fontSize: 11 }} width={45} />
                <Tooltip content={<ChartTooltip />} />
                <Legend iconSize={10} wrapperStyle={{ fontSize: 11 }} />
                <Area type="monotone" dataKey="ca"       name="CA"       stroke="#14b8a6" fill="url(#gradCA)"  strokeWidth={2} />
                <Area type="monotone" dataKey="depenses" name="Dépenses" stroke="#f59e0b" fill="url(#gradDep)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Interventions par type — Pie */}
        <div className="bg-white rounded-xl border border-border p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-semibold">Interventions</h2>
              <p className="text-xs text-muted-foreground">Par type · cumul</p>
            </div>
            <button className="text-xs text-primary hover:underline" onClick={() => navigate("/interventions")}>Voir tout →</button>
          </div>
          {loadingActivity ? (
            <Skeleton className="h-[160px]" />
          ) : !activity?.intParType.length ? (
            <div className="h-[160px] flex items-center justify-center text-xs text-muted-foreground">Aucune intervention</div>
          ) : (
            <>
              <ResponsiveContainer width="100%" height={160}>
                <PieChart>
                  <Pie data={activity.intParType} dataKey="count" nameKey="type" cx="50%" cy="50%"
                    outerRadius={65} paddingAngle={3}>
                    {activity.intParType.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                  </Pie>
                  <Tooltip content={<PieTooltip />} />
                </PieChart>
              </ResponsiveContainer>
              <div className="space-y-1.5 mt-2">
                {activity.intParType.map((t, i) => (
                  <div key={t.type} className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-1.5">
                      <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: PIE_COLORS[i % PIE_COLORS.length] }} />
                      <span>{t.type}</span>
                    </div>
                    <span className="font-medium">{t.count}</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Activité récente */}
      <div className="grid grid-cols-3 gap-4">
        {/* Dernières factures */}
        <div className="bg-white rounded-xl border border-border p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-semibold">Dernières factures</h2>
            <button className="text-xs text-primary hover:underline" onClick={() => navigate("/finance/facturation")}>Voir tout →</button>
          </div>
          {loadingActivity ? (
            <div className="space-y-2">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-10" />)}</div>
          ) : !activity?.recentFactures.length ? (
            <p className="text-xs text-muted-foreground p-2">Aucune facture</p>
          ) : (
            <div className="space-y-2">
              {activity.recentFactures.map(f => (
                <div key={f.id}
                  className="flex items-center justify-between p-2 rounded-lg hover:bg-muted/30 cursor-pointer"
                  onClick={() => navigate("/finance/facturation")}
                >
                  <div>
                    <p className="text-xs font-medium">{f.numero}</p>
                    <p className="text-xs text-muted-foreground">{f.client.nom}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-semibold">{Number(f.total).toLocaleString("fr-MA")} MAD</p>
                    <span className={`text-xs px-1.5 py-0.5 rounded-full ${STATUT_COLORS[f.statut] ?? "bg-gray-100 text-gray-600"}`}>
                      {STATUT_LABELS[f.statut] ?? f.statut}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Alertes + Nouveaux clients */}
        <div className="col-span-2 grid grid-cols-2 gap-4">
          {/* Alertes */}
          <div className="bg-white rounded-xl border border-border p-4">
            <h2 className="font-semibold mb-3 flex items-center gap-1.5">
              <AlertTriangle className="h-4 w-4 text-amber-500" /> Alertes
            </h2>
            <div className="space-y-2 text-xs">
              {loadingKpis ? (
                <div className="space-y-2">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-8" />)}</div>
              ) : (
                <>
                  {stockAlertes > 0 && (
                    <div className="flex items-center gap-2 p-2 bg-red-50 rounded-lg cursor-pointer" onClick={() => navigate("/stock/produits")}>
                      <span className="text-red-600 font-medium">{stockAlertes} articles</span>
                      <span className="text-muted-foreground">stock critique</span>
                    </div>
                  )}
                  {projRetard > 0 && (
                    <div className="flex items-center gap-2 p-2 bg-amber-50 rounded-lg cursor-pointer" onClick={() => navigate("/projets")}>
                      <span className="text-amber-700 font-medium">{projRetard} projet(s)</span>
                      <span className="text-muted-foreground">en retard</span>
                    </div>
                  )}
                  {(kpis?.finances?.facturesEnRetard ?? 0) > 0 && (
                    <div className="flex items-center gap-2 p-2 bg-orange-50 rounded-lg cursor-pointer" onClick={() => navigate("/finance/facturation")}>
                      <span className="text-orange-600 font-medium">{kpis?.finances?.facturesEnRetard} facture(s)</span>
                      <span className="text-muted-foreground">en retard</span>
                    </div>
                  )}
                  {stockAlertes === 0 && projRetard === 0 && (kpis?.finances?.facturesEnRetard ?? 0) === 0 && (
                    <p className="text-muted-foreground p-2">Aucune alerte critique</p>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Nouveaux clients */}
          <div className="bg-white rounded-xl border border-border p-4">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-semibold">Nouveaux clients</h2>
              <button className="text-xs text-primary hover:underline" onClick={() => navigate("/vente/crm")}>CRM →</button>
            </div>
            {loadingActivity ? (
              <div className="space-y-2">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-8" />)}</div>
            ) : !activity?.recentClients.length ? (
              <p className="text-xs text-muted-foreground">Aucun client récent</p>
            ) : (
              <div className="space-y-2">
                {activity.recentClients.map(c => (
                  <div key={c.id} className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-xs">
                        {c.nom[0]}
                      </div>
                      <div>
                        <p className="font-medium">{c.nom}</p>
                        <p className="text-muted-foreground">{c.ville}</p>
                      </div>
                    </div>
                    <span className="text-muted-foreground">
                      {new Date(c.createdAt).toLocaleDateString("fr-MA", { day: "2-digit", month: "2-digit" })}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
