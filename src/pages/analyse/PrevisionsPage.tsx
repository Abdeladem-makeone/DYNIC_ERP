import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  LineChart, Line, BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  ReferenceLine,
} from "recharts";
import { TrendingUp, TrendingDown, Minus, AlertTriangle, CheckCircle, Zap } from "lucide-react";
import { apiGet } from "@/lib/api";

// ─── Types ────────────────────────────────────────────────────────────────────

type Scenario = "optimiste" | "realiste" | "critique";

type Projet = {
  id: string;
  ref: string;
  nom: string;
  statut: string;
  budget: number;
  avancement: number;
  dateFin?: string | null;
  client?: { id: string; nom: string } | null;
};

// ─── Static forecast data ─────────────────────────────────────────────────────

interface MoisData {
  mois: string; ca: number; depenses: number; marge: number;
}

const MONTHLY_DATA: MoisData[] = [
  { mois: "Avr 25", ca: 280000, depenses: 195000, marge: 85000 },
  { mois: "Mai 25", ca: 320000, depenses: 210000, marge: 110000 },
  { mois: "Jun 25", ca: 290000, depenses: 198000, marge: 92000 },
  { mois: "Jul 25", ca: 185000, depenses: 162000, marge: 23000 },
  { mois: "Aoû 25", ca: 215000, depenses: 175000, marge: 40000 },
  { mois: "Sep 25", ca: 345000, depenses: 225000, marge: 120000 },
  { mois: "Oct 25", ca: 420000, depenses: 262000, marge: 158000 },
  { mois: "Nov 25", ca: 385000, depenses: 248000, marge: 137000 },
  { mois: "Déc 25", ca: 458000, depenses: 285000, marge: 173000 },
  { mois: "Jan 26", ca: 525000, depenses: 312000, marge: 213000 },
  { mois: "Fév 26", ca: 492000, depenses: 298000, marge: 194000 },
  { mois: "Mar 26", ca: 582000, depenses: 342000, marge: 240000 },
];

interface PrevisionMois {
  mois: string; optimiste: number; realiste: number; critique: number; depPrev: number;
}

const PREVISIONS: PrevisionMois[] = [
  { mois: "Avr 26", optimiste: 670000, realiste: 623000, critique: 553000, depPrev: 372000 },
  { mois: "Mai 26", optimiste: 770000, realiste: 667000, critique: 525000, depPrev: 395000 },
  { mois: "Jun 26", optimiste: 885000, realiste: 713000, critique: 499000, depPrev: 418000 },
  { mois: "Jul 26", optimiste: 620000, realiste: 570000, critique: 399000, depPrev: 340000 },
  { mois: "Aoû 26", optimiste: 713000, realiste: 610000, critique: 379000, depPrev: 362000 },
  { mois: "Sep 26", optimiste: 820000, realiste: 652000, critique: 360000, depPrev: 388000 },
];

const CHARGE_PREV = [
  { mois: "Avr 26", interventions: 22, projets: 5, heuresMO: 680 },
  { mois: "Mai 26", interventions: 25, projets: 6, heuresMO: 760 },
  { mois: "Jun 26", interventions: 28, projets: 7, heuresMO: 840 },
  { mois: "Jul 26", interventions: 18, projets: 5, heuresMO: 560 },
  { mois: "Aoû 26", interventions: 20, projets: 5, heuresMO: 600 },
  { mois: "Sep 26", interventions: 26, projets: 8, heuresMO: 780 },
];

const fmt = (n: number) =>
  n >= 1000000 ? `${(n / 1000000).toFixed(2)} M`
  : n >= 1000  ? `${(n / 1000).toFixed(0)} K`
  : String(n);

// ─── Constants ────────────────────────────────────────────────────────────────

const SCENARIO_CFG: Record<Scenario, { label: string; color: string; bg: string; icon: React.ReactNode; description: string }> = {
  optimiste: {
    label: "Optimiste", color: "#10b981", bg: "bg-green-50 border-green-200 text-green-800",
    icon: <TrendingUp className="h-4 w-4" />,
    description: "Croissance soutenue +15%/mois — Nouveaux clients, projets LED et expansion",
  },
  realiste: {
    label: "Réaliste", color: "#6366f1", bg: "bg-purple-50 border-purple-200 text-purple-800",
    icon: <Minus className="h-4 w-4" />,
    description: "Croissance modérée +7%/mois — Basé sur les tendances 2025",
  },
  critique: {
    label: "Critique", color: "#ef4444", bg: "bg-red-50 border-red-200 text-red-800",
    icon: <TrendingDown className="h-4 w-4" />,
    description: "Ralentissement −5% — Concurrence, impayés, saisonnalité défavorable",
  },
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

function ChartTooltip({ active, payload, label }: { active?: boolean; payload?: { value: number; name: string; color: string; dataKey: string }[]; label?: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white border border-border rounded-lg shadow-lg p-3 text-xs">
      <p className="font-semibold mb-1.5">{label}</p>
      {payload.map((p, i) => (
        <p key={i} style={{ color: p.color }}>
          {SCENARIO_CFG[p.dataKey as Scenario]?.label ?? p.name}: {p.value.toLocaleString("fr-MA")} MAD
        </p>
      ))}
    </div>
  );
}

function ScenarioCard({ s, active, onClick }: { s: Scenario; active: boolean; onClick: () => void }) {
  const cfg = SCENARIO_CFG[s];
  const totalCA = PREVISIONS.reduce((sum, m) => sum + m[s], 0);
  const avgMensuel = Math.round(totalCA / PREVISIONS.length);
  return (
    <button onClick={onClick}
      className={`w-full text-left p-4 rounded-xl border-2 transition-all ${active ? cfg.bg + " shadow-md" : "bg-white border-border hover:border-gray-300"}`}>
      <div className="flex items-center gap-2 mb-2">
        <span style={{ color: cfg.color }}>{cfg.icon}</span>
        <span className="font-semibold">{cfg.label}</span>
        {active && <span className="ml-auto text-xs px-2 py-0.5 rounded-full" style={{ background: cfg.color + "20", color: cfg.color }}>Actif</span>}
      </div>
      <p className="text-xs text-muted-foreground mb-3">{cfg.description}</p>
      <div className="grid grid-cols-2 gap-2">
        <div><p className="text-xs text-muted-foreground">CA 6 mois</p><p className="font-bold" style={{ color: cfg.color }}>{fmt(totalCA)} MAD</p></div>
        <div><p className="text-xs text-muted-foreground">Moy./mois</p><p className="font-bold">{fmt(avgMensuel)} MAD</p></div>
      </div>
    </button>
  );
}

function AlertBox({ type, text }: { type: "warning" | "success" | "info"; text: string }) {
  const cfg = {
    warning: { bg: "bg-amber-50 border-amber-200 text-amber-800", icon: <AlertTriangle className="h-4 w-4 flex-shrink-0" /> },
    success: { bg: "bg-green-50 border-green-200 text-green-800",  icon: <CheckCircle className="h-4 w-4 flex-shrink-0" /> },
    info:    { bg: "bg-blue-50 border-blue-200 text-blue-800",    icon: <Zap className="h-4 w-4 flex-shrink-0" /> },
  }[type];
  return (
    <div className={`flex items-start gap-2 p-3 rounded-lg border text-xs ${cfg.bg}`}>
      {cfg.icon}<p>{text}</p>
    </div>
  );
}

const STATUT_LABELS: Record<string, string> = {
  EN_COURS: "En cours", EN_ATTENTE: "En attente", EN_RETARD: "En retard",
  TERMINE: "Terminé", SUSPENDU: "Suspendu", ANNULE: "Annulé",
};

// ─── Main page ────────────────────────────────────────────────────────────────

export default function PrevisionsPage() {
  const [activeScenario, setActiveScenario] = useState<Scenario>("realiste");

  const { data: projetsData } = useQuery<{ items: Projet[] }>({
    queryKey: ["projets-previsions"],
    queryFn: () => apiGet("/api/projets?limit=100"),
  });

  const projsActifs = (projetsData?.items ?? []).filter(
    p => p.statut === "EN_COURS" || p.statut === "EN_ATTENTE" || p.statut === "EN_RETARD"
  );

  const HIST_LAST4 = MONTHLY_DATA.slice(-4).map(m => ({
    mois: m.mois, historique: m.ca,
    optimiste: null as number | null, realiste: null as number | null, critique: null as number | null,
  }));
  const PREV_CHART = PREVISIONS.map(m => ({
    mois: m.mois, historique: null as number | null,
    optimiste: m.optimiste, realiste: m.realiste, critique: m.critique,
  }));
  const fullChart = [...HIST_LAST4, ...PREV_CHART];

  const scCA    = PREVISIONS.reduce((s, m) => s + m[activeScenario], 0);
  const scDep   = PREVISIONS.reduce((s, m) => s + m.depPrev, 0);
  const scMarge = scCA - scDep;
  const scMargePct = Math.round((scMarge / scCA) * 100);

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-xl font-bold flex items-center gap-2">
          <TrendingUp className="h-5 w-5 text-primary" />Prévisions
        </h1>
        <p className="text-sm text-muted-foreground">Projection 6 mois — Avr à Sep 2026 · 3 scénarios</p>
      </div>

      <div className="grid grid-cols-3 gap-4">
        {(["optimiste", "realiste", "critique"] as Scenario[]).map(s => (
          <ScenarioCard key={s} s={s} active={activeScenario === s} onClick={() => setActiveScenario(s)} />
        ))}
      </div>

      <div className="grid grid-cols-4 gap-3">
        {[
          { label: "CA prévisionnel (6 mois)", value: `${fmt(scCA)} MAD`,    color: SCENARIO_CFG[activeScenario].color },
          { label: "Dépenses prévues",          value: `${fmt(scDep)} MAD`,   color: "#f59e0b" },
          { label: "Marge prévisionnelle",       value: `${fmt(scMarge)} MAD`, color: "#6366f1" },
          { label: "Taux de marge prévu",        value: `${scMargePct}%`,      color: "#10b981" },
        ].map((k, i) => (
          <div key={i} className="bg-white rounded-xl border border-border p-4">
            <p className="text-xs text-muted-foreground">{k.label}</p>
            <p className="text-2xl font-bold mt-1" style={{ color: k.color }}>{k.value}</p>
          </div>
        ))}
      </div>

      <div className="bg-white rounded-xl border border-border p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="font-semibold">CA historique + Prévisions</h2>
            <p className="text-xs text-muted-foreground">4 mois réels + 6 mois projetés · MAD</p>
          </div>
          <div className="flex items-center gap-3 text-xs">
            <span className="flex items-center gap-1"><span className="w-3 h-0.5 bg-gray-400 inline-block" />Historique</span>
            <span style={{ color: "#10b981" }}>— Optimiste</span>
            <span style={{ color: "#6366f1" }}>— Réaliste</span>
            <span style={{ color: "#ef4444" }}>— Critique</span>
          </div>
        </div>
        <ResponsiveContainer width="100%" height={260}>
          <LineChart data={fullChart} margin={{ top: 5, right: 20, left: 10, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
            <XAxis dataKey="mois" tick={{ fontSize: 11 }} />
            <YAxis tickFormatter={v => `${(v / 1000).toFixed(0)}K`} tick={{ fontSize: 11 }} width={48} />
            <Tooltip content={<ChartTooltip />} />
            <ReferenceLine x="Mar 26" stroke="#94a3b8" strokeDasharray="4 2" label={{ value: "Aujourd'hui", position: "top", fontSize: 10, fill: "#94a3b8" }} />
            <Line type="monotone" dataKey="historique" name="Historique" stroke="#94a3b8" strokeWidth={2.5} dot={{ r: 3 }} connectNulls={false} />
            <Line type="monotone" dataKey="optimiste"  stroke="#10b981" strokeWidth={2} dot={false} strokeDasharray={activeScenario === "optimiste" ? "0" : "4 2"} strokeOpacity={activeScenario === "optimiste" ? 1 : 0.4} connectNulls={false} />
            <Line type="monotone" dataKey="realiste"   stroke="#6366f1" strokeWidth={2} dot={false} strokeDasharray={activeScenario === "realiste"  ? "0" : "4 2"} strokeOpacity={activeScenario === "realiste"  ? 1 : 0.4} connectNulls={false} />
            <Line type="monotone" dataKey="critique"   stroke="#ef4444" strokeWidth={2} dot={false} strokeDasharray={activeScenario === "critique"  ? "0" : "4 2"} strokeOpacity={activeScenario === "critique"  ? 1 : 0.4} connectNulls={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="bg-white rounded-xl border border-border p-5">
          <h2 className="font-semibold mb-4">Charge de travail prévue</h2>
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={CHARGE_PREV} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="mois" tick={{ fontSize: 10 }} />
              <YAxis tick={{ fontSize: 10 }} />
              <Tooltip />
              <Bar dataKey="interventions" name="Interventions" fill="#f59e0b" radius={[4, 4, 0, 0]} />
              <Bar dataKey="projets"       name="Projets actifs" fill="#6366f1" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
          <div className="flex justify-around mt-2 text-xs text-muted-foreground">
            <span>Total heures MO prévues : <strong>{CHARGE_PREV.reduce((s, m) => s + m.heuresMO, 0)}</strong>h</span>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-border p-5">
          <h2 className="font-semibold mb-4">Comparaison mensuelle — 3 scénarios</h2>
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-border">
                <th className="text-left p-2 text-muted-foreground">Mois</th>
                <th className="text-right p-2 font-medium" style={{ color: "#10b981" }}>Optimiste</th>
                <th className="text-right p-2 font-medium" style={{ color: "#6366f1" }}>Réaliste</th>
                <th className="text-right p-2 font-medium" style={{ color: "#ef4444" }}>Critique</th>
              </tr>
            </thead>
            <tbody>
              {PREVISIONS.map(m => (
                <tr key={m.mois} className="border-b border-border last:border-0">
                  <td className="p-2 font-medium">{m.mois}</td>
                  <td className="p-2 text-right" style={{ color: "#10b981" }}>{fmt(m.optimiste)}</td>
                  <td className="p-2 text-right" style={{ color: "#6366f1" }}>{fmt(m.realiste)}</td>
                  <td className="p-2 text-right" style={{ color: "#ef4444" }}>{fmt(m.critique)}</td>
                </tr>
              ))}
              <tr className="bg-muted/20 font-semibold">
                <td className="p-2">Total</td>
                <td className="p-2 text-right" style={{ color: "#10b981" }}>{fmt(PREVISIONS.reduce((s, m) => s + m.optimiste, 0))}</td>
                <td className="p-2 text-right" style={{ color: "#6366f1" }}>{fmt(PREVISIONS.reduce((s, m) => s + m.realiste, 0))}</td>
                <td className="p-2 text-right" style={{ color: "#ef4444" }}>{fmt(PREVISIONS.reduce((s, m) => s + m.critique, 0))}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-border p-5">
        <h2 className="font-semibold mb-4">Alertes & Recommandations</h2>
        <div className="grid grid-cols-2 gap-3">
          <AlertBox type="warning" text="Juillet–Août : correction saisonnière de −30% attendue. Prévoir des offres promotionnelles et anticiper les projets internes." />
          <AlertBox type="success" text="Le scénario réaliste génère 3.82M MAD sur 6 mois, soit +31% vs le même semestre 2025. La tendance est favorable." />
          <AlertBox type="info"    text="Les projets actifs peuvent générer des factures supplémentaires significatives d'ici juin 2026." />
          <AlertBox type="warning" text="Surveiller les factures en retard pour ne pas impacter la trésorerie prévisionnelle." />
          {activeScenario === "critique" && (
            <AlertBox type="warning" text="Scénario critique : réduire les dépenses variables (sous-traitance, déplacements) de 15% pour maintenir une marge positive." />
          )}
          {activeScenario === "optimiste" && (
            <AlertBox type="success" text="Scénario optimiste : anticiper le recrutement d'un technicien supplémentaire pour absorber la charge terrain prévue." />
          )}
        </div>
      </div>

      {projsActifs.length > 0 && (
        <div className="bg-white rounded-xl border border-border p-5">
          <h2 className="font-semibold mb-4">Projets actifs — Impact sur la prévision</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/20">
                  <th className="text-left p-3 text-xs font-medium text-muted-foreground">Projet</th>
                  <th className="text-left p-3 text-xs font-medium text-muted-foreground">Client</th>
                  <th className="text-left p-3 text-xs font-medium text-muted-foreground">Statut</th>
                  <th className="text-right p-3 text-xs font-medium text-muted-foreground">Budget</th>
                  <th className="text-right p-3 text-xs font-medium text-muted-foreground">Avancement</th>
                  <th className="text-left p-3 text-xs font-medium text-muted-foreground">Livraison prévue</th>
                </tr>
              </thead>
              <tbody>
                {projsActifs.map(p => (
                  <tr key={p.id} className="border-b border-border last:border-0">
                    <td className="p-3 font-medium">{p.nom.slice(0, 35)}</td>
                    <td className="p-3 text-muted-foreground">{p.client?.nom ?? "—"}</td>
                    <td className="p-3">
                      <span className={`px-2 py-0.5 rounded-full text-xs ${
                        p.statut === "EN_RETARD" ? "bg-red-100 text-red-700" :
                        p.statut === "EN_COURS"  ? "bg-blue-100 text-blue-700" :
                        "bg-gray-100 text-gray-600"
                      }`}>{STATUT_LABELS[p.statut] ?? p.statut}</span>
                    </td>
                    <td className="p-3 text-right font-medium">{p.budget.toLocaleString("fr-MA")} MAD</td>
                    <td className="p-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <div className="w-16 bg-gray-200 rounded-full h-1.5">
                          <div className="bg-primary h-1.5 rounded-full" style={{ width: `${p.avancement}%` }} />
                        </div>
                        <span className="text-xs font-medium w-8">{p.avancement}%</span>
                      </div>
                    </td>
                    <td className="p-3 text-muted-foreground text-xs">
                      {p.dateFin ? new Date(p.dateFin).toLocaleDateString("fr-FR") : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
