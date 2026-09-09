import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { apiGet, apiFetch } from "@/lib/api";
import { ContentHead } from "@/components/commercial";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { PageLoader } from "@/components/PageLoader";
import { ErrorState } from "@/components/ErrorState";
import { useConfirm } from "@/components/ConfirmDialog";
import { toast } from "@/components/ui/sonner";
import { Plus, Check, X, Ban, CalendarDays } from "lucide-react";

const mad = (n: number) => Number(n ?? 0).toLocaleString("fr-MA", { minimumFractionDigits: 2 });
const todayISO = () => new Date().toISOString().slice(0, 10);
const monthISO = () => new Date().toISOString().slice(0, 7);

interface EmployeRef { id: string; nom: string; prenom: string; }
interface Conge {
  id: string; type: string; statut: "DEMANDE" | "APPROUVE" | "REFUSE" | "ANNULE";
  dateDebut: string; dateFin: string; nbJours: number; motif: string | null;
  commentaireDecision: string | null; employe: EmployeRef;
}
interface Solde { employeId: string; employe: string; annee: number; acquis: number; pris: number; restant: number; }
interface PaieRow {
  employeId: string; employe: string; joursTravailles: number; joursConge: number; joursAbsent: number;
  nbHeuresSup: number; montantHeuresSup: number; salaireBase: number; brut: number; cnss: number; amo: number; ir: number; netEstime: number;
}

const CONGE_TYPE = ["CONGE_PAYE", "MALADIE", "SANS_SOLDE", "RECUPERATION", "AUTRE"];
const STATUT_CLS: Record<string, string> = {
  DEMANDE: "bg-info/10 text-info", APPROUVE: "bg-success/15 text-success",
  REFUSE: "bg-destructive/10 text-destructive", ANNULE: "bg-muted text-muted-foreground",
};

// ═════════════════════════════════════════════════════════════════════════════

export default function RHPage() {
  const { data: empRes } = useQuery<{ items: EmployeRef[] }>({
    queryKey: ["employes-ref"],
    queryFn: () => apiGet("/api/employes?limit=200"),
  });
  const employes = empRes?.items ?? [];

  return (
    <div className="space-y-5">
      <ContentHead title="Ressources humaines" subtitle="Congés · soldes · contrats · ébauche de paie" />
      <Tabs defaultValue="conges">
        <TabsList>
          <TabsTrigger value="conges">Congés</TabsTrigger>
          <TabsTrigger value="soldes">Soldes</TabsTrigger>
          <TabsTrigger value="contrats">Contrats</TabsTrigger>
          <TabsTrigger value="paie">Paie</TabsTrigger>
        </TabsList>
        <TabsContent value="conges" className="mt-4"><CongesTab employes={employes} /></TabsContent>
        <TabsContent value="soldes" className="mt-4"><SoldesTab /></TabsContent>
        <TabsContent value="contrats" className="mt-4"><ContratsTab employes={employes} /></TabsContent>
        <TabsContent value="paie" className="mt-4"><PaieTab /></TabsContent>
      </Tabs>
    </div>
  );
}

// ─── Congés ──────────────────────────────────────────────────────────────────

function CongesTab({ employes }: { employes: EmployeRef[] }) {
  const qc = useQueryClient();
  const confirm = useConfirm();
  const [statut, setStatut] = useState("");
  const [showForm, setShowForm] = useState(false);

  const { data, isLoading, error, refetch } = useQuery<Conge[]>({
    queryKey: ["rh-conges", statut],
    queryFn: () => apiGet(`/api/rh/conges${statut ? `?statut=${statut}` : ""}`),
  });
  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["rh-conges"] });
    qc.invalidateQueries({ queryKey: ["rh-soldes"] });
  };

  const decider = async (c: Conge, decision: "APPROUVE" | "REFUSE") => {
    const r = await apiFetch(`/api/rh/conges/${c.id}/decision`, { method: "POST", body: JSON.stringify({ decision }) });
    if (!r.ok) { toast.error((await r.json().catch(() => ({}))).error ?? "Échec"); return; }
    toast.success(decision === "APPROUVE" ? "Congé approuvé" : "Congé refusé"); invalidate();
  };
  const annuler = async (c: Conge) => {
    if (!(await confirm({ title: `Annuler le congé de ${c.employe.prenom} ${c.employe.nom} ?`, destructive: true, confirmText: "Annuler" }))) return;
    const r = await apiFetch(`/api/rh/conges/${c.id}/annuler`, { method: "POST", body: "{}" });
    if (!r.ok) { toast.error((await r.json().catch(() => ({}))).error ?? "Échec"); return; }
    toast.success("Congé annulé"); invalidate();
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex gap-1">
          {["", "DEMANDE", "APPROUVE", "REFUSE", "ANNULE"].map((s) => (
            <button key={s} onClick={() => setStatut(s)}
              className={`px-3 py-1.5 rounded-md text-sm border ${statut === s ? "bg-primary text-primary-foreground border-primary" : "bg-card hover:bg-muted"}`}>
              {s === "" ? "Tous" : s.charAt(0) + s.slice(1).toLowerCase()}
            </button>
          ))}
        </div>
        <Button size="sm" className="gap-1.5" onClick={() => setShowForm(true)}><Plus size={13} /> Demande de congé</Button>
      </div>

      {isLoading ? <PageLoader rows={5} columns={5} />
      : error ? <ErrorState message={(error as Error).message} onRetry={refetch} />
      : (
        <div className="rounded-lg border bg-card shadow-card overflow-x-auto">
          <table className="data-table">
            <thead><tr><th>Employé</th><th>Type</th><th>Période</th><th className="text-right">Jours</th><th>Statut</th><th className="text-right">Actions</th></tr></thead>
            <tbody>
              {(data ?? []).length === 0 && <tr><td colSpan={6} className="text-center text-muted-foreground py-8">Aucune demande.</td></tr>}
              {(data ?? []).map((c) => (
                <tr key={c.id}>
                  <td>{c.employe.prenom} {c.employe.nom}</td>
                  <td className="text-sm">{c.type.replace(/_/g, " ").toLowerCase()}</td>
                  <td className="text-sm text-muted-foreground">{c.dateDebut.slice(0, 10)} → {c.dateFin.slice(0, 10)}
                    {c.motif && <span className="block text-xs">{c.motif}</span>}</td>
                  <td className="text-right font-mono tabular-nums">{c.nbJours}</td>
                  <td><span className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-medium ${STATUT_CLS[c.statut]}`}>{c.statut.toLowerCase()}</span></td>
                  <td>
                    <div className="flex items-center justify-end gap-1">
                      {c.statut === "DEMANDE" && (
                        <>
                          <button onClick={() => decider(c, "APPROUVE")} title="Approuver" className="p-1.5 rounded hover:bg-success/10 text-muted-foreground hover:text-success"><Check size={14} /></button>
                          <button onClick={() => decider(c, "REFUSE")} title="Refuser" className="p-1.5 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive"><X size={14} /></button>
                        </>
                      )}
                      {(c.statut === "DEMANDE" || c.statut === "APPROUVE") && (
                        <button onClick={() => annuler(c)} title="Annuler" className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-destructive"><Ban size={14} /></button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showForm && <CongeForm employes={employes} onClose={() => setShowForm(false)} onDone={() => { setShowForm(false); invalidate(); }} />}
    </div>
  );
}

function CongeForm({ employes, onClose, onDone }: { employes: EmployeRef[]; onClose: () => void; onDone: () => void }) {
  const [employeId, setEmployeId] = useState("");
  const [type, setType] = useState("CONGE_PAYE");
  const [dateDebut, setDateDebut] = useState(todayISO());
  const [dateFin, setDateFin] = useState(todayISO());
  const [motif, setMotif] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!employeId) { toast.error("Sélectionnez un employé"); return; }
    setBusy(true);
    const r = await apiFetch("/api/rh/conges", { method: "POST", body: JSON.stringify({ employeId, type, dateDebut, dateFin, motif: motif || undefined }) });
    setBusy(false);
    const body = await r.json().catch(() => ({}));
    if (!r.ok) { toast.error(body.error ?? "Échec"); return; }
    toast.success(`Demande créée (${body.nbJours} j ouvrés)`); onDone();
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>Demande de congé</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label>Employé</Label>
            <Select value={employeId} onValueChange={setEmployeId}>
              <SelectTrigger><SelectValue placeholder="Choisir…" /></SelectTrigger>
              <SelectContent>{employes.map((e) => <SelectItem key={e.id} value={e.id}>{e.prenom} {e.nom}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Type</Label>
            <Select value={type} onValueChange={setType}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{CONGE_TYPE.map((t) => <SelectItem key={t} value={t}>{t.replace(/_/g, " ").toLowerCase()}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1.5"><Label>Du</Label><Input type="date" value={dateDebut} onChange={(e) => setDateDebut(e.target.value)} /></div>
            <div className="space-y-1.5"><Label>Au</Label><Input type="date" value={dateFin} onChange={(e) => setDateFin(e.target.value)} /></div>
          </div>
          <div className="space-y-1.5"><Label>Motif</Label><Textarea rows={2} value={motif} onChange={(e) => setMotif(e.target.value)} /></div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose}>Annuler</Button>
            <Button onClick={submit} disabled={busy}>Créer</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ─── Soldes ──────────────────────────────────────────────────────────────────

function SoldesTab() {
  const qc = useQueryClient();
  const [annee, setAnnee] = useState(new Date().getFullYear());
  const { data, isLoading, error, refetch } = useQuery<Solde[]>({
    queryKey: ["rh-soldes", annee],
    queryFn: () => apiGet(`/api/rh/soldes?annee=${annee}`),
  });

  const setAcquis = async (s: Solde, acquis: number) => {
    const r = await apiFetch(`/api/rh/soldes/${s.employeId}`, { method: "PUT", body: JSON.stringify({ annee, acquis }) });
    if (!r.ok) { toast.error("Échec"); return; }
    toast.success("Solde mis à jour"); qc.invalidateQueries({ queryKey: ["rh-soldes"] });
  };

  if (isLoading) return <PageLoader rows={5} columns={4} />;
  if (error) return <ErrorState message={(error as Error).message} onRetry={refetch} />;

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Label className="text-xs">Année</Label>
        <Input type="number" value={annee} onChange={(e) => setAnnee(Number(e.target.value))} className="w-28" />
      </div>
      <div className="rounded-lg border bg-card shadow-card overflow-x-auto">
        <table className="data-table">
          <thead><tr><th>Employé</th><th className="text-right">Acquis</th><th className="text-right">Pris</th><th className="text-right">Restant</th></tr></thead>
          <tbody>
            {(data ?? []).map((s) => (
              <tr key={s.employeId}>
                <td>{s.employe}</td>
                <td className="text-right">
                  <Input type="number" defaultValue={s.acquis} className="w-24 h-8 text-right ml-auto"
                    onBlur={(e) => { const v = Number(e.target.value); if (v !== s.acquis) setAcquis(s, v); }} />
                </td>
                <td className="text-right font-mono tabular-nums">{s.pris}</td>
                <td className={`text-right font-mono tabular-nums font-semibold ${s.restant < 0 ? "text-destructive" : ""}`}>{s.restant}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ─── Contrats ────────────────────────────────────────────────────────────────

function ContratsTab({ employes }: { employes: EmployeRef[] }) {
  const qc = useQueryClient();
  const confirm = useConfirm();
  const [showForm, setShowForm] = useState(false);
  const { data, isLoading, error, refetch } = useQuery<{ id: string; type: string; dateDebut: string; dateFin: string | null; salaireMensuel: number | null; poste: string | null; tempsPartielPct: number; actif: boolean; employe: EmployeRef }[]>({
    queryKey: ["rh-contrats"],
    queryFn: () => apiGet("/api/rh/contrats"),
  });

  const remove = async (id: string) => {
    if (!(await confirm({ title: "Supprimer ce contrat ?", destructive: true, confirmText: "Supprimer" }))) return;
    const r = await apiFetch(`/api/rh/contrats/${id}`, { method: "DELETE" });
    if (!r.ok) { toast.error("Échec"); return; }
    toast.success("Contrat supprimé"); qc.invalidateQueries({ queryKey: ["rh-contrats"] });
  };

  if (isLoading) return <PageLoader rows={5} columns={5} />;
  if (error) return <ErrorState message={(error as Error).message} onRetry={refetch} />;

  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <Button size="sm" className="gap-1.5" onClick={() => setShowForm(true)}><Plus size={13} /> Nouveau contrat</Button>
      </div>
      <div className="rounded-lg border bg-card shadow-card overflow-x-auto">
        <table className="data-table">
          <thead><tr><th>Employé</th><th>Type</th><th>Période</th><th className="text-right">Salaire mensuel</th><th className="text-right">Temps</th><th /></tr></thead>
          <tbody>
            {(data ?? []).length === 0 && <tr><td colSpan={6} className="text-center text-muted-foreground py-8">Aucun contrat.</td></tr>}
            {(data ?? []).map((c) => (
              <tr key={c.id}>
                <td>{c.employe.prenom} {c.employe.nom}</td>
                <td>{c.type}</td>
                <td className="text-sm text-muted-foreground">{c.dateDebut.slice(0, 10)}{c.dateFin ? ` → ${c.dateFin.slice(0, 10)}` : " → indéterminée"}</td>
                <td className="text-right font-mono tabular-nums">{c.salaireMensuel != null ? mad(c.salaireMensuel) : "—"}</td>
                <td className="text-right">{c.tempsPartielPct}%</td>
                <td className="text-right"><button onClick={() => remove(c.id)} className="text-muted-foreground hover:text-destructive p-1"><Ban size={14} /></button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {showForm && <ContratForm employes={employes} onClose={() => setShowForm(false)} onDone={() => { setShowForm(false); qc.invalidateQueries({ queryKey: ["rh-contrats"] }); }} />}
    </div>
  );
}

function ContratForm({ employes, onClose, onDone }: { employes: EmployeRef[]; onClose: () => void; onDone: () => void }) {
  const [f, setF] = useState({ employeId: "", type: "CDI", dateDebut: todayISO(), dateFin: "", salaireMensuel: "", poste: "", tempsPartielPct: "100" });
  const [busy, setBusy] = useState(false);
  const set = (k: string, v: string) => setF((p) => ({ ...p, [k]: v }));

  const submit = async () => {
    if (!f.employeId) { toast.error("Employé requis"); return; }
    setBusy(true);
    const r = await apiFetch("/api/rh/contrats", {
      method: "POST",
      body: JSON.stringify({
        employeId: f.employeId, type: f.type, dateDebut: f.dateDebut,
        dateFin: f.dateFin || undefined,
        salaireMensuel: f.salaireMensuel ? Number(f.salaireMensuel) : undefined,
        poste: f.poste || undefined,
        tempsPartielPct: Number(f.tempsPartielPct) || 100,
      }),
    });
    setBusy(false);
    if (!r.ok) { toast.error((await r.json().catch(() => ({}))).error ?? "Échec"); return; }
    toast.success("Contrat créé"); onDone();
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>Nouveau contrat</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label>Employé</Label>
            <Select value={f.employeId} onValueChange={(v) => set("employeId", v)}>
              <SelectTrigger><SelectValue placeholder="Choisir…" /></SelectTrigger>
              <SelectContent>{employes.map((e) => <SelectItem key={e.id} value={e.id}>{e.prenom} {e.nom}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1.5">
              <Label>Type</Label>
              <Select value={f.type} onValueChange={(v) => set("type", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{["CDI", "CDD", "STAGE", "INTERIM", "FREELANCE"].map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5"><Label>Temps (%)</Label><Input type="number" value={f.tempsPartielPct} onChange={(e) => set("tempsPartielPct", e.target.value)} /></div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1.5"><Label>Début</Label><Input type="date" value={f.dateDebut} onChange={(e) => set("dateDebut", e.target.value)} /></div>
            <div className="space-y-1.5"><Label>Fin</Label><Input type="date" value={f.dateFin} onChange={(e) => set("dateFin", e.target.value)} /></div>
          </div>
          <div className="space-y-1.5"><Label>Salaire mensuel</Label><Input type="number" value={f.salaireMensuel} onChange={(e) => set("salaireMensuel", e.target.value)} placeholder="MAD" /></div>
          <div className="space-y-1.5"><Label>Poste</Label><Input value={f.poste} onChange={(e) => set("poste", e.target.value)} /></div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose}>Annuler</Button>
            <Button onClick={submit} disabled={busy}>Créer</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ─── Paie ────────────────────────────────────────────────────────────────────

function PaieTab() {
  const [mois, setMois] = useState(monthISO());
  const { data, isLoading, error, refetch } = useQuery<{ mois: string; avertissement: string; rows: PaieRow[]; totaux: Record<string, number> }>({
    queryKey: ["rh-paie", mois],
    queryFn: () => apiGet(`/api/rh/paie?mois=${mois}`),
  });

  const exportCsv = () => {
    if (!data) return;
    const head = ["Employé", "J. travaillés", "J. congé", "J. absent", "H. sup", "Montant H.sup", "Base", "Brut", "CNSS", "AMO", "IR", "Net estimé"];
    const rows = data.rows.map((r) => [r.employe, r.joursTravailles, r.joursConge, r.joursAbsent, r.nbHeuresSup, r.montantHeuresSup, r.salaireBase, r.brut, r.cnss, r.amo, r.ir, r.netEstime]);
    const csv = [head, ...rows].map((r) => r.map((v) => `"${v}"`).join(";")).join("\r\n");
    const url = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8;" }));
    const a = document.createElement("a"); a.href = url; a.download = `paie_${data.mois}.csv`; a.click(); URL.revokeObjectURL(url);
  };

  if (isLoading) return <PageLoader rows={6} columns={6} />;
  if (error) return <ErrorState message={(error as Error).message} onRetry={refetch} />;
  if (!data) return null;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex items-end gap-2">
          <div className="space-y-1"><Label className="text-xs">Mois</Label><Input type="month" value={mois} onChange={(e) => setMois(e.target.value)} className="w-40" /></div>
        </div>
        <Button variant="outline" size="sm" className="gap-1.5" onClick={exportCsv}><CalendarDays size={14} /> Export CSV</Button>
      </div>
      <p className="text-xs text-warning bg-warning/10 border border-warning/30 rounded-md px-3 py-2">{data.avertissement}</p>
      <div className="rounded-lg border bg-card shadow-card overflow-x-auto">
        <table className="data-table">
          <thead>
            <tr>
              <th>Employé</th><th className="text-right">Jours (T/C/A)</th><th className="text-right">H. sup</th>
              <th className="text-right">Base</th><th className="text-right">Brut</th>
              <th className="text-right">CNSS</th><th className="text-right">AMO</th><th className="text-right">IR</th>
              <th className="text-right">Net estimé</th>
            </tr>
          </thead>
          <tbody>
            {data.rows.map((r) => (
              <tr key={r.employeId}>
                <td>{r.employe}</td>
                <td className="text-right text-sm tabular-nums">{r.joursTravailles}/{r.joursConge}/{r.joursAbsent}</td>
                <td className="text-right font-mono tabular-nums">{r.nbHeuresSup ? `${r.nbHeuresSup} (${mad(r.montantHeuresSup)})` : "—"}</td>
                <td className="text-right font-mono tabular-nums">{mad(r.salaireBase)}</td>
                <td className="text-right font-mono tabular-nums font-semibold">{mad(r.brut)}</td>
                <td className="text-right font-mono tabular-nums text-muted-foreground">{mad(r.cnss)}</td>
                <td className="text-right font-mono tabular-nums text-muted-foreground">{mad(r.amo)}</td>
                <td className="text-right font-mono tabular-nums text-muted-foreground">{mad(r.ir)}</td>
                <td className="text-right font-mono tabular-nums font-semibold text-success">{mad(r.netEstime)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="font-semibold border-t-2">
              <td colSpan={4}>Totaux</td>
              <td className="text-right font-mono tabular-nums">{mad(data.totaux.brut)}</td>
              <td className="text-right font-mono tabular-nums">{mad(data.totaux.cnss)}</td>
              <td className="text-right font-mono tabular-nums">{mad(data.totaux.amo)}</td>
              <td className="text-right font-mono tabular-nums">{mad(data.totaux.ir)}</td>
              <td className="text-right font-mono tabular-nums">{mad(data.totaux.netEstime)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
