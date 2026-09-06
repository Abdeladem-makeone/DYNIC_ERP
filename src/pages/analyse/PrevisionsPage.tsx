import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ComposedChart, Area, Bar, Line,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine, Legend,
} from "recharts";
import { TrendingUp, TrendingDown, Wallet, AlertTriangle, CalendarClock } from "lucide-react";
import { apiGet } from "@/lib/api";
import { PageLoader } from "@/components/PageLoader";
import { ErrorState } from "@/components/ErrorState";
import { StatCard } from "@/components/StatCard";
import { ContentHead } from "@/components/commercial";

interface Horizon { jours: number; encaissements: number; decaissements: number; soldeProjete: number; }
interface SeriePoint { semaine: string; encaissements: number; decaissements: number; soldeProjete: number; }
interface Flux { date: string; echu: boolean; sens: "in" | "out"; montant: number; libelle: string; reference: string | null; }
interface Previsionnel {
  genereLe: string;
  jours: number;
  soldeActuel: number;
  horizons: Horizon[];
  pointBas: { date: string; solde: number };
  alerte: boolean;
  serie: SeriePoint[];
  flux: Flux[];
}

const mad = (n: number) => `${Math.round(n).toLocaleString("fr-MA")} MAD`;
const madK = (n: number) => `${(n / 1000).toFixed(0)} K`;
const jourFr = (iso: string) => new Date(iso).toLocaleDateString("fr-FR", { day: "2-digit", month: "short" });

const HORIZONS = [30, 60, 90, 180];

export default function PrevisionsPage() {
  const [jours, setJours] = useState(90);

  const { data, isLoading, error, refetch } = useQuery<Previsionnel>({
    queryKey: ["tresorerie-previsionnel", jours],
    queryFn: () => apiGet(`/api/tresorerie/previsionnel?jours=${jours}`),
  });

  if (isLoading) return <PageLoader rows={6} columns={3} />;
  if (error) return <ErrorState message={(error as Error).message} onRetry={refetch} />;
  if (!data) return null;

  const h = (n: number) => data.horizons.find((x) => x.jours === n);

  return (
    <div className="space-y-5">
      <ContentHead
        title="Trésorerie prévisionnelle"
        subtitle={`Projection sur ${data.jours} jours · générée le ${new Date(data.genereLe).toLocaleString("fr-FR")}`}
      >
        <div className="flex gap-1">
          {HORIZONS.map((n) => (
            <button
              key={n}
              onClick={() => setJours(n)}
              className={`px-3 py-1.5 rounded-md text-sm border transition-colors ${
                jours === n ? "bg-primary text-primary-foreground border-primary" : "bg-card hover:bg-muted"
              }`}
            >
              {n} j
            </button>
          ))}
        </div>
      </ContentHead>

      {data.alerte && (
        <div role="alert" className="flex items-start gap-3 rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          <AlertTriangle size={16} className="mt-0.5 shrink-0" />
          <div>
            <p className="font-medium">Trésorerie projetée négative</p>
            <p>
              Le solde passe à <strong>{mad(data.pointBas.solde)}</strong> autour du{" "}
              {new Date(data.pointBas.date).toLocaleDateString("fr-FR")}. Anticipez une relance client ou un décalage de décaissement.
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Solde actuel" value={madK(data.soldeActuel)} icon={<Wallet size={20} />} />
        {[30, 60, 90].map((n) => {
          const hz = h(n);
          if (!hz) return null;
          const net = hz.encaissements - hz.decaissements;
          return (
            <StatCard
              key={n}
              title={`Projeté +${n} j`}
              value={madK(hz.soldeProjete)}
              change={`${net >= 0 ? "+" : ""}${madK(net)} net`}
              changeType={hz.soldeProjete >= 0 ? "up" : "down"}
              icon={hz.soldeProjete >= 0 ? <TrendingUp size={20} /> : <TrendingDown size={20} />}
            />
          );
        })}
      </div>

      <div className="rounded-lg border bg-card p-4 shadow-card">
        <h3 className="text-sm font-semibold mb-3">Solde projeté & flux hebdomadaires</h3>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={data.serie} margin={{ top: 5, right: 8, bottom: 0, left: 8 }}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-border" vertical={false} />
              <XAxis dataKey="semaine" tickFormatter={jourFr} fontSize={11} />
              <YAxis tickFormatter={(v) => `${(v / 1000).toFixed(0)}K`} fontSize={11} width={44} />
              <Tooltip
                formatter={(v: number, name: string) => [mad(v), name]}
                labelFormatter={(l) => `Semaine du ${new Date(l).toLocaleDateString("fr-FR")}`}
              />
              <Legend />
              <ReferenceLine y={0} stroke="#e23b2c" strokeDasharray="4 4" />
              <Bar dataKey="encaissements" name="Encaissements" fill="#18a78a" barSize={10} radius={[2, 2, 0, 0]} />
              <Bar dataKey="decaissements" name="Décaissements" fill="#e2a03b" barSize={10} radius={[2, 2, 0, 0]} />
              <Area type="monotone" dataKey="soldeProjete" name="Solde projeté" stroke="#1f5fb4" fill="#1f5fb4" fillOpacity={0.12} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="rounded-lg border bg-card shadow-card overflow-hidden">
        <div className="px-4 py-3 border-b flex items-center gap-2">
          <CalendarClock size={15} className="text-muted-foreground" />
          <h3 className="text-sm font-semibold">Échéances attendues</h3>
          <span className="text-xs text-muted-foreground">({data.flux.length})</span>
        </div>
        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>Date</th><th>Libellé</th><th>Réf.</th>
                <th className="text-right">Montant</th>
              </tr>
            </thead>
            <tbody>
              {data.flux.length === 0 && (
                <tr><td colSpan={4} className="text-center text-muted-foreground py-8">Aucune échéance sur la période.</td></tr>
              )}
              {data.flux.map((f, i) => (
                <tr key={i}>
                  <td className="text-muted-foreground text-sm whitespace-nowrap">
                    {jourFr(f.date)}
                    {f.echu && <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded bg-destructive/10 text-destructive">échu</span>}
                  </td>
                  <td>{f.libelle}</td>
                  <td className="font-mono text-xs text-muted-foreground">{f.reference ?? "—"}</td>
                  <td className={`text-right font-mono tabular-nums font-semibold ${f.sens === "in" ? "text-success" : "text-warning"}`}>
                    {f.sens === "in" ? "+" : "−"} {mad(f.montant)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
