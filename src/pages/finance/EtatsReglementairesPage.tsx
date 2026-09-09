import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiGet } from "@/lib/api";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { ContentHead } from "@/components/commercial";
import { PageLoader } from "@/components/PageLoader";
import { ErrorState } from "@/components/ErrorState";
import { Download } from "lucide-react";

// ─── Helpers ─────────────────────────────────────────────────────────────────

const mad = (n: number) => Number(n ?? 0).toLocaleString("fr-MA", { minimumFractionDigits: 2 });
const firstOfYear = () => `${new Date().getFullYear()}-01-01`;
const todayISO = () => new Date().toISOString().slice(0, 10);

function downloadCsv(filename: string, headers: string[], rows: (string | number)[][]) {
  const esc = (v: string | number) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const csv = [headers, ...rows].map((r) => r.map(esc).join(";")).join("\r\n");
  const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// ─── Types ───────────────────────────────────────────────────────────────────

interface JournalRow {
  date: string; type: string; numero: string; client: string; ice: string;
  sousTotal: number; montantTva: number; total: number; baseParTaux: Record<string, number>;
}
interface AgingRow {
  clientId: string; client: string; total: number;
  nonEchu: number; j0_30: number; j31_60: number; j61_90: number; j90plus: number;
}
interface CaRow { periode: string; ht: number; tva: number; ttc: number; nb: number; }
interface TvaLine { taux: number; base: number; taxe: number; }

// ═════════════════════════════════════════════════════════════════════════════

export default function EtatsReglementairesPage() {
  const [debut, setDebut] = useState(firstOfYear());
  const [fin, setFin] = useState(todayISO());
  const [caGroup, setCaGroup] = useState<"mois" | "client">("mois");
  const [tvaAnnee, setTvaAnnee] = useState(new Date().getFullYear());
  const [tvaMois, setTvaMois] = useState<string>("");

  return (
    <div className="space-y-5">
      <ContentHead title="États réglementaires" subtitle="Journal des ventes · balance âgée · CA · déclaration TVA" />

      <Tabs defaultValue="journal">
        <TabsList>
          <TabsTrigger value="journal">Journal des ventes</TabsTrigger>
          <TabsTrigger value="aging">Balance âgée clients</TabsTrigger>
          <TabsTrigger value="ca">CA par période</TabsTrigger>
          <TabsTrigger value="tva">Déclaration TVA</TabsTrigger>
        </TabsList>

        {/* ── Filtres période (journal / CA) ── */}
        <div className="flex flex-wrap items-end gap-3 mt-4">
          <div className="space-y-1">
            <Label className="text-xs">Du</Label>
            <Input type="date" value={debut} onChange={(e) => setDebut(e.target.value)} className="w-40" />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Au</Label>
            <Input type="date" value={fin} onChange={(e) => setFin(e.target.value)} className="w-40" />
          </div>
        </div>

        <TabsContent value="journal" className="mt-4">
          <JournalVentes debut={debut} fin={fin} />
        </TabsContent>
        <TabsContent value="aging" className="mt-4">
          <AgingClients />
        </TabsContent>
        <TabsContent value="ca" className="mt-4">
          <div className="flex gap-2 mb-3">
            {(["mois", "client"] as const).map((g) => (
              <button key={g} onClick={() => setCaGroup(g)}
                className={`px-3 py-1.5 rounded-md text-sm border ${caGroup === g ? "bg-primary text-primary-foreground border-primary" : "bg-card hover:bg-muted"}`}>
                Par {g}
              </button>
            ))}
          </div>
          <CaParPeriode debut={debut} fin={fin} group={caGroup} />
        </TabsContent>
        <TabsContent value="tva" className="mt-4">
          <div className="flex flex-wrap items-end gap-3 mb-3">
            <div className="space-y-1">
              <Label className="text-xs">Année</Label>
              <Input type="number" value={tvaAnnee} onChange={(e) => setTvaAnnee(Number(e.target.value))} className="w-28" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Mois (vide = année)</Label>
              <Input type="number" min={1} max={12} value={tvaMois} onChange={(e) => setTvaMois(e.target.value)} className="w-28" />
            </div>
          </div>
          <TvaDeclaration annee={tvaAnnee} mois={tvaMois} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

// ─── Journal des ventes ──────────────────────────────────────────────────────

function JournalVentes({ debut, fin }: { debut: string; fin: string }) {
  const { data, isLoading, error, refetch } = useQuery<{ taux: number[]; rows: JournalRow[]; totaux: { sousTotal: number; montantTva: number; total: number } }>({
    queryKey: ["rapport-journal", debut, fin],
    queryFn: () => apiGet(`/api/rapports/journal-ventes?debut=${debut}&fin=${fin}`),
  });
  if (isLoading) return <PageLoader rows={6} columns={5} />;
  if (error) return <ErrorState message={(error as Error).message} onRetry={refetch} />;
  if (!data) return null;

  const exportCsv = () =>
    downloadCsv(
      `journal-ventes_${debut}_${fin}.csv`,
      ["Date", "Type", "Numéro", "Client", "ICE", ...data.taux.map((t) => `Base ${t}%`), "Total HT", "TVA", "TTC"],
      data.rows.map((r) => [
        r.date.slice(0, 10), r.type, r.numero, r.client, r.ice,
        ...data.taux.map((t) => r.baseParTaux[t] ?? 0),
        r.sousTotal, r.montantTva, r.total,
      ]),
    );

  return (
    <Panel onExport={exportCsv} count={data.rows.length}>
      <table className="data-table">
        <thead>
          <tr>
            <th>Date</th><th>Type</th><th>N°</th><th>Client</th>
            {data.taux.map((t) => <th key={t} className="text-right">Base {t}%</th>)}
            <th className="text-right">HT</th><th className="text-right">TVA</th><th className="text-right">TTC</th>
          </tr>
        </thead>
        <tbody>
          {data.rows.map((r, i) => (
            <tr key={i}>
              <td className="whitespace-nowrap text-sm text-muted-foreground">{r.date.slice(0, 10)}</td>
              <td>{r.type === "AVOIR" ? <span className="text-destructive">Avoir</span> : "Facture"}</td>
              <td className="font-mono">{r.numero}</td>
              <td>{r.client}</td>
              {data.taux.map((t) => <td key={t} className="text-right font-mono tabular-nums">{mad(r.baseParTaux[t] ?? 0)}</td>)}
              <td className="text-right font-mono tabular-nums">{mad(r.sousTotal)}</td>
              <td className="text-right font-mono tabular-nums">{mad(r.montantTva)}</td>
              <td className="text-right font-mono tabular-nums font-semibold">{mad(r.total)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="font-semibold border-t-2">
            <td colSpan={4 + data.taux.length}>Totaux</td>
            <td className="text-right font-mono tabular-nums">{mad(data.totaux.sousTotal)}</td>
            <td className="text-right font-mono tabular-nums">{mad(data.totaux.montantTva)}</td>
            <td className="text-right font-mono tabular-nums">{mad(data.totaux.total)}</td>
          </tr>
        </tfoot>
      </table>
    </Panel>
  );
}

// ─── Balance âgée ────────────────────────────────────────────────────────────

const AGING_COLS: { key: keyof AgingRow; label: string }[] = [
  { key: "nonEchu", label: "Non échu" },
  { key: "j0_30", label: "0–30 j" },
  { key: "j31_60", label: "31–60 j" },
  { key: "j61_90", label: "61–90 j" },
  { key: "j90plus", label: "+90 j" },
];

function AgingClients() {
  const { data, isLoading, error, refetch } = useQuery<{ date: string; rows: AgingRow[]; totaux: Record<string, number> }>({
    queryKey: ["rapport-aging"],
    queryFn: () => apiGet("/api/rapports/aging-clients"),
  });
  if (isLoading) return <PageLoader rows={6} columns={6} />;
  if (error) return <ErrorState message={(error as Error).message} onRetry={refetch} />;
  if (!data) return null;

  const exportCsv = () =>
    downloadCsv(
      `balance-agee_${data.date}.csv`,
      ["Client", "Total dû", ...AGING_COLS.map((c) => c.label)],
      data.rows.map((r) => [r.client, r.total, ...AGING_COLS.map((c) => r[c.key] as number)]),
    );

  return (
    <Panel onExport={exportCsv} count={data.rows.length} note={`Arrêté au ${data.date}`}>
      <table className="data-table">
        <thead>
          <tr>
            <th>Client</th><th className="text-right">Total dû</th>
            {AGING_COLS.map((c) => <th key={c.key} className="text-right">{c.label}</th>)}
          </tr>
        </thead>
        <tbody>
          {data.rows.map((r) => (
            <tr key={r.clientId}>
              <td>{r.client}</td>
              <td className="text-right font-mono tabular-nums font-semibold">{mad(r.total)}</td>
              {AGING_COLS.map((c) => (
                <td key={c.key} className={`text-right font-mono tabular-nums ${c.key === "j90plus" && (r[c.key] as number) > 0 ? "text-destructive" : ""}`}>
                  {mad(r[c.key] as number)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="font-semibold border-t-2">
            <td>Totaux</td>
            <td className="text-right font-mono tabular-nums">{mad(data.totaux.total)}</td>
            {AGING_COLS.map((c) => <td key={c.key} className="text-right font-mono tabular-nums">{mad(data.totaux[c.key] ?? 0)}</td>)}
          </tr>
        </tfoot>
      </table>
    </Panel>
  );
}

// ─── CA par période ──────────────────────────────────────────────────────────

function CaParPeriode({ debut, fin, group }: { debut: string; fin: string; group: "mois" | "client" }) {
  const { data, isLoading, error, refetch } = useQuery<{ group: string; rows: CaRow[]; total: { ht: number; tva: number; ttc: number } }>({
    queryKey: ["rapport-ca", debut, fin, group],
    queryFn: () => apiGet(`/api/rapports/ca?debut=${debut}&fin=${fin}&group=${group}`),
  });
  if (isLoading) return <PageLoader rows={6} columns={4} />;
  if (error) return <ErrorState message={(error as Error).message} onRetry={refetch} />;
  if (!data) return null;

  const exportCsv = () =>
    downloadCsv(
      `ca_${group}_${debut}_${fin}.csv`,
      [group === "client" ? "Client" : "Mois", "HT", "TVA", "TTC", "Nb factures"],
      data.rows.map((r) => [r.periode, r.ht, r.tva, r.ttc, r.nb]),
    );

  return (
    <Panel onExport={exportCsv} count={data.rows.length}>
      <table className="data-table">
        <thead>
          <tr>
            <th>{group === "client" ? "Client" : "Mois"}</th>
            <th className="text-right">HT</th><th className="text-right">TVA</th>
            <th className="text-right">TTC</th><th className="text-right">Nb</th>
          </tr>
        </thead>
        <tbody>
          {data.rows.map((r) => (
            <tr key={r.periode}>
              <td>{r.periode}</td>
              <td className="text-right font-mono tabular-nums">{mad(r.ht)}</td>
              <td className="text-right font-mono tabular-nums">{mad(r.tva)}</td>
              <td className="text-right font-mono tabular-nums font-semibold">{mad(r.ttc)}</td>
              <td className="text-right tabular-nums">{r.nb}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="font-semibold border-t-2">
            <td>Total</td>
            <td className="text-right font-mono tabular-nums">{mad(data.total.ht)}</td>
            <td className="text-right font-mono tabular-nums">{mad(data.total.tva)}</td>
            <td className="text-right font-mono tabular-nums">{mad(data.total.ttc)}</td>
            <td />
          </tr>
        </tfoot>
      </table>
    </Panel>
  );
}

// ─── Déclaration TVA ─────────────────────────────────────────────────────────

function TvaDeclaration({ annee, mois }: { annee: number; mois: string }) {
  const qs = `annee=${annee}${mois ? `&mois=${mois}` : ""}`;
  const { data, isLoading, error, refetch } = useQuery<{
    periode: string; collectee: TvaLine[]; deductible: TvaLine[];
    totalCollectee: number; totalDeductible: number; net: number; aVerser: number; creditReporte: number;
  }>({
    queryKey: ["rapport-tva", annee, mois],
    queryFn: () => apiGet(`/api/rapports/tva?${qs}`),
  });
  if (isLoading) return <PageLoader rows={5} columns={3} />;
  if (error) return <ErrorState message={(error as Error).message} onRetry={refetch} />;
  if (!data) return null;

  const exportCsv = () =>
    downloadCsv(
      `declaration-tva_${data.periode}.csv`,
      ["Rubrique", "Taux", "Base HT", "Taxe"],
      [
        ...data.collectee.map((l) => ["TVA collectée", `${l.taux}%`, l.base, l.taxe] as (string | number)[]),
        ["TVA collectée — total", "", "", data.totalCollectee],
        ...data.deductible.map((l) => ["TVA déductible", `${l.taux}%`, l.base, l.taxe] as (string | number)[]),
        ["TVA déductible — total", "", "", data.totalDeductible],
        ["TVA nette", "", "", data.net],
        ["À verser", "", "", data.aVerser],
        ["Crédit reporté", "", "", data.creditReporte],
      ],
    );

  const Bloc = ({ titre, lignes, total }: { titre: string; lignes: TvaLine[]; total: number }) => (
    <div className="rounded-lg border bg-card shadow-card overflow-hidden">
      <div className="px-4 py-2.5 border-b text-sm font-semibold">{titre}</div>
      <table className="data-table">
        <thead><tr><th>Taux</th><th className="text-right">Base HT</th><th className="text-right">Taxe</th></tr></thead>
        <tbody>
          {lignes.length === 0 && <tr><td colSpan={3} className="text-center text-muted-foreground py-4">Aucune opération</td></tr>}
          {lignes.map((l) => (
            <tr key={l.taux}>
              <td>{l.taux} %</td>
              <td className="text-right font-mono tabular-nums">{mad(l.base)}</td>
              <td className="text-right font-mono tabular-nums">{mad(l.taxe)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot><tr className="font-semibold border-t-2"><td colSpan={2}>Total</td><td className="text-right font-mono tabular-nums">{mad(total)}</td></tr></tfoot>
      </table>
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">Période : <strong>{data.periode}</strong></p>
        <Button variant="outline" size="sm" className="gap-1.5" onClick={exportCsv}>
          <Download size={14} /> Export CSV
        </Button>
      </div>
      <div className="grid md:grid-cols-2 gap-4">
        <Bloc titre="TVA collectée (ventes − avoirs)" lignes={data.collectee} total={data.totalCollectee} />
        <Bloc titre="TVA déductible (achats)" lignes={data.deductible} total={data.totalDeductible} />
      </div>
      <div className="grid grid-cols-3 gap-4">
        <div className="rounded-lg border bg-card p-4 shadow-card">
          <p className="text-xs text-muted-foreground">TVA nette</p>
          <p className="text-lg font-bold font-mono">{mad(data.net)} MAD</p>
        </div>
        <div className="rounded-lg border border-warning/40 bg-warning/10 p-4">
          <p className="text-xs text-warning">À verser</p>
          <p className="text-lg font-bold font-mono text-warning">{mad(data.aVerser)} MAD</p>
        </div>
        <div className="rounded-lg border bg-card p-4 shadow-card">
          <p className="text-xs text-muted-foreground">Crédit reporté</p>
          <p className="text-lg font-bold font-mono">{mad(data.creditReporte)} MAD</p>
        </div>
      </div>
    </div>
  );
}

// ─── Cadre commun ────────────────────────────────────────────────────────────

function Panel({ children, onExport, count, note }: { children: React.ReactNode; onExport: () => void; count: number; note?: string }) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {count} ligne{count > 1 ? "s" : ""}{note ? ` · ${note}` : ""}
        </p>
        <Button variant="outline" size="sm" className="gap-1.5" onClick={onExport} disabled={count === 0}>
          <Download size={14} /> Export CSV
        </Button>
      </div>
      <div className="rounded-lg border bg-card shadow-card overflow-x-auto">{children}</div>
    </div>
  );
}
