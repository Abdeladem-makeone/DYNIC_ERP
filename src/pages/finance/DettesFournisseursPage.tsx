import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { apiGet, apiFetch } from "@/lib/api";
import { ContentHead, FilterBar } from "@/components/commercial";
import type { Chip } from "@/components/commercial";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { StatCard } from "@/components/StatCard";
import { PageLoader } from "@/components/PageLoader";
import { ErrorState } from "@/components/ErrorState";
import { EmptyState } from "@/components/EmptyState";
import { useConfirm } from "@/components/ConfirmDialog";
import { toast } from "@/components/ui/sonner";
import {
  Plus, Banknote, Link2, ShieldAlert, Trash2, Wallet, Clock, FileWarning, ListChecks,
} from "lucide-react";

// ─── Types ───────────────────────────────────────────────────────────────────

interface LigneFF { id: string; designation: string; quantite: number; prixUnitaire: number; tva: number; remise: number; total: number; }
interface PaiementFF { id: string; montant: number; mode: string; date: string; reference?: string | null; }
interface FactureFrn {
  id: string; numero: string; refFournisseur: string | null; fournisseur: string;
  fournisseurId: string | null; achatId: string | null; date: string; echeance: string | null;
  statut: "A_PAYER" | "PARTIELLEMENT_PAYEE" | "PAYEE" | "LITIGE" | "ANNULEE";
  sousTotal: number; montantTva: number; total: number; montantPaye: number;
  ecartMontant: number; matchStatut: "NON_RAPPROCHE" | "OK" | "ECART"; notes: string | null;
  achat: { id: string; numero: string; total: number; statut: string } | null;
  lignes: LigneFF[]; paiements: PaiementFF[];
}
interface AchatRef { id: string; numero: string; total: number; statut: string; fournisseur: string; }

const mad = (n: number) => Number(n ?? 0).toLocaleString("fr-MA", { minimumFractionDigits: 2 });
const todayISO = () => new Date().toISOString().slice(0, 10);

const STATUT_META: Record<string, { label: string; cls: string }> = {
  A_PAYER:             { label: "À payer",   cls: "bg-info/10 text-info" },
  PARTIELLEMENT_PAYEE: { label: "Partiel",   cls: "bg-warning/15 text-warning" },
  PAYEE:               { label: "Payée",     cls: "bg-success/15 text-success" },
  LITIGE:              { label: "Litige",    cls: "bg-destructive/10 text-destructive" },
  ANNULEE:             { label: "Annulée",   cls: "bg-muted text-muted-foreground" },
};
const MATCH_META: Record<string, { label: string; cls: string }> = {
  OK:            { label: "3-way OK",   cls: "bg-success/15 text-success" },
  ECART:         { label: "Écart",      cls: "bg-destructive/10 text-destructive" },
  NON_RAPPROCHE: { label: "Non rappr.", cls: "bg-muted text-muted-foreground" },
};
const CHIPS: Chip[] = [
  { value: "tous", label: "Toutes" },
  ...["A_PAYER", "PARTIELLEMENT_PAYEE", "LITIGE", "PAYEE", "ANNULEE"].map((v) => ({ value: v, label: STATUT_META[v].label })),
];

const Badge = ({ meta }: { meta: { label: string; cls: string } }) => (
  <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium ${meta.cls}`}>{meta.label}</span>
);

// ═════════════════════════════════════════════════════════════════════════════

export default function DettesFournisseursPage() {
  const qc = useQueryClient();
  const confirm = useConfirm();
  const [search, setSearch] = useState("");
  const [statut, setStatut] = useState("tous");
  const [showForm, setShowForm] = useState(false);
  const [payTarget, setPayTarget] = useState<FactureFrn | null>(null);
  const [matchTarget, setMatchTarget] = useState<FactureFrn | null>(null);

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["factures-frn"] });
    qc.invalidateQueries({ queryKey: ["factures-frn-stats"] });
    qc.invalidateQueries({ queryKey: ["factures-frn-echeancier"] });
  };

  const { data: res, isLoading, error, refetch } = useQuery<{ data: FactureFrn[] }>({
    queryKey: ["factures-frn", search, statut],
    queryFn: () => {
      const p = new URLSearchParams({ limit: "100" });
      if (search.trim()) p.set("search", search.trim());
      if (statut !== "tous") p.set("statut", statut);
      return apiGet(`/api/factures-fournisseurs?${p}`);
    },
  });
  const { data: stats } = useQuery<{ totalDu: number; echu: number; nbOuvertes: number; enLitige: number }>({
    queryKey: ["factures-frn-stats"],
    queryFn: () => apiGet("/api/factures-fournisseurs/stats"),
  });

  const rows = res?.data ?? [];

  const annuler = async (f: FactureFrn) => {
    if (!(await confirm({ title: `Annuler ${f.numero} ?`, description: "L'écriture comptable sera extournée.", confirmText: "Annuler la facture", destructive: true }))) return;
    const r = await apiFetch(`/api/factures-fournisseurs/${f.id}`, { method: "PUT", body: JSON.stringify({ statut: "ANNULEE" }) });
    if (!r.ok) { toast.error((await r.json().catch(() => ({}))).error ?? "Échec"); return; }
    toast.success("Facture annulée"); invalidate();
  };
  const supprimer = async (f: FactureFrn) => {
    if (!(await confirm({ title: `Supprimer ${f.numero} ?`, confirmText: "Supprimer", destructive: true }))) return;
    const r = await apiFetch(`/api/factures-fournisseurs/${f.id}`, { method: "DELETE" });
    if (!r.ok) { toast.error((await r.json().catch(() => ({}))).error ?? "Échec"); return; }
    toast.success("Supprimée"); invalidate();
  };
  const resoudre = async (f: FactureFrn, accepter: boolean) => {
    const r = await apiFetch(`/api/factures-fournisseurs/${f.id}/resoudre-litige`, { method: "POST", body: JSON.stringify({ accepter }) });
    if (!r.ok) { toast.error((await r.json().catch(() => ({}))).error ?? "Échec"); return; }
    toast.success(accepter ? "Litige accepté — facture à payer" : "Facture rejetée"); invalidate();
  };

  return (
    <div className="space-y-5">
      <ContentHead title="Dettes fournisseurs" subtitle="Factures fournisseurs · rapprochement 3-way · échéancier">
        <Button size="sm" className="gap-1.5" onClick={() => setShowForm(true)}>
          <Plus size={13} /> Nouvelle facture fournisseur
        </Button>
      </ContentHead>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Total dû" value={`${((stats?.totalDu ?? 0) / 1000).toFixed(0)} K`} icon={<Wallet size={20} />} />
        <StatCard title="Échu" value={`${((stats?.echu ?? 0) / 1000).toFixed(0)} K`} icon={<Clock size={20} />}
          changeType={(stats?.echu ?? 0) > 0 ? "down" : "up"} change={(stats?.echu ?? 0) > 0 ? "Retard de paiement" : "À jour"} />
        <StatCard title="Factures ouvertes" value={`${stats?.nbOuvertes ?? 0}`} icon={<ListChecks size={20} />} />
        <StatCard title="En litige" value={`${stats?.enLitige ?? 0}`} icon={<FileWarning size={20} />}
          changeType={(stats?.enLitige ?? 0) > 0 ? "down" : "up"} />
      </div>

      <Tabs defaultValue="liste">
        <TabsList>
          <TabsTrigger value="liste">Factures</TabsTrigger>
          <TabsTrigger value="echeancier">Échéancier</TabsTrigger>
        </TabsList>

        <TabsContent value="liste" className="mt-4">
          {isLoading ? <PageLoader rows={6} columns={7} />
          : error ? <ErrorState message={(error as Error).message} onRetry={refetch} />
          : rows.length === 0 && search === "" && statut === "tous" ? (
            <EmptyState module="factures" title="Aucune facture fournisseur"
              description="Enregistrez une facture reçue d'un fournisseur, rapprochée d'un bon de commande." />
          ) : (
            <div className="rounded-lg border bg-card shadow-card overflow-hidden">
              <FilterBar search={search} onSearch={setSearch} placeholder="N°, réf. fournisseur…"
                chips={CHIPS} active={statut} onChip={setStatut} />
              <div className="overflow-x-auto">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Réf.</th><th>Fournisseur</th><th>BC</th><th>Échéance</th>
                      <th className="text-right">Total</th><th className="text-right">Payé</th>
                      <th>3-way</th><th>Statut</th><th className="text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.length === 0 && (
                      <tr><td colSpan={9} className="text-center text-muted-foreground py-8">Aucune facture pour ces critères.</td></tr>
                    )}
                    {rows.map((f) => {
                      const reste = f.total - f.montantPaye;
                      return (
                        <tr key={f.id}>
                          <td className="font-mono font-semibold">{f.numero}
                            {f.refFournisseur && <span className="block text-xs text-muted-foreground">{f.refFournisseur}</span>}
                          </td>
                          <td>{f.fournisseur}</td>
                          <td className="font-mono text-xs text-muted-foreground">
                            {f.achat?.numero ?? "—"}
                            {f.matchStatut === "ECART" && <span className="block text-[10px] text-destructive">écart {mad(f.ecartMontant)}</span>}
                          </td>
                          <td className="text-sm text-muted-foreground">{f.echeance?.slice(0, 10) ?? "—"}</td>
                          <td className="text-right font-mono tabular-nums font-semibold">{mad(f.total)}</td>
                          <td className="text-right font-mono tabular-nums text-muted-foreground">{mad(f.montantPaye)}</td>
                          <td><Badge meta={MATCH_META[f.matchStatut]} /></td>
                          <td><Badge meta={STATUT_META[f.statut]} /></td>
                          <td>
                            <div className="flex items-center justify-end gap-1">
                              {f.statut === "LITIGE" && (
                                <>
                                  <button onClick={() => resoudre(f, true)} title="Accepter le litige (à payer)"
                                    className="p-1.5 rounded hover:bg-success/10 text-muted-foreground hover:text-success"><ShieldAlert size={14} /></button>
                                  <button onClick={() => resoudre(f, false)} title="Rejeter la facture"
                                    className="p-1.5 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive"><FileWarning size={14} /></button>
                                </>
                              )}
                              {(f.statut === "A_PAYER" || f.statut === "PARTIELLEMENT_PAYEE") && reste > 0.01 && (
                                <button onClick={() => setPayTarget(f)} title="Enregistrer un règlement"
                                  className="p-1.5 rounded hover:bg-accent text-primary"><Banknote size={14} /></button>
                              )}
                              {f.statut !== "ANNULEE" && f.statut !== "PAYEE" && (
                                <button onClick={() => setMatchTarget(f)} title="Rapprocher un BC"
                                  className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-primary"><Link2 size={14} /></button>
                              )}
                              {f.paiements.length === 0 && f.statut !== "ANNULEE" && (
                                <button onClick={() => annuler(f)} title="Annuler"
                                  className="p-1.5 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive"><Trash2 size={14} /></button>
                              )}
                              {f.paiements.length === 0 && (
                                <button onClick={() => supprimer(f)} title="Supprimer"
                                  className="p-1.5 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive"><Trash2 size={14} /></button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </TabsContent>

        <TabsContent value="echeancier" className="mt-4">
          <Echeancier />
        </TabsContent>
      </Tabs>

      {showForm && <FormDialog onClose={() => setShowForm(false)} onDone={() => { setShowForm(false); invalidate(); }} />}
      {payTarget && <PaiementDialog facture={payTarget} onClose={() => setPayTarget(null)} onDone={() => { setPayTarget(null); invalidate(); }} />}
      {matchTarget && <RapprochementDialog facture={matchTarget} onClose={() => setMatchTarget(null)} onDone={() => { setMatchTarget(null); invalidate(); }} />}
    </div>
  );
}

// ─── Échéancier ──────────────────────────────────────────────────────────────

const BUCKETS: { key: string; label: string }[] = [
  { key: "enRetard", label: "En retard" },
  { key: "j0_30", label: "0–30 j" },
  { key: "j31_60", label: "31–60 j" },
  { key: "j61_90", label: "61–90 j" },
  { key: "au_dela", label: "+90 j" },
];

function Echeancier() {
  const { data, isLoading, error, refetch } = useQuery<{ buckets: Record<string, number>; lignes: { id: string; numero: string; fournisseur: string; echeance: string; reste: number; statut: string; jours: number }[] }>({
    queryKey: ["factures-frn-echeancier"],
    queryFn: () => apiGet("/api/factures-fournisseurs/echeancier"),
  });
  if (isLoading) return <PageLoader rows={5} columns={4} />;
  if (error) return <ErrorState message={(error as Error).message} onRetry={refetch} />;
  if (!data) return null;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {BUCKETS.map((b) => (
          <div key={b.key} className="rounded-lg border bg-card p-3 shadow-card">
            <p className="text-xs text-muted-foreground">{b.label}</p>
            <p className={`text-base font-bold font-mono ${b.key === "enRetard" && (data.buckets[b.key] ?? 0) > 0 ? "text-destructive" : ""}`}>
              {mad(data.buckets[b.key] ?? 0)}
            </p>
          </div>
        ))}
      </div>
      <div className="rounded-lg border bg-card shadow-card overflow-x-auto">
        <table className="data-table">
          <thead><tr><th>Réf.</th><th>Fournisseur</th><th>Échéance</th><th className="text-right">Reste dû</th><th>Statut</th></tr></thead>
          <tbody>
            {data.lignes.length === 0 && <tr><td colSpan={5} className="text-center text-muted-foreground py-8">Aucune dette ouverte.</td></tr>}
            {data.lignes.map((l) => (
              <tr key={l.id}>
                <td className="font-mono">{l.numero}</td>
                <td>{l.fournisseur}</td>
                <td className={`text-sm ${l.jours < 0 ? "text-destructive" : "text-muted-foreground"}`}>
                  {l.echeance.slice(0, 10)}{l.jours < 0 ? ` (${-l.jours} j de retard)` : ""}
                </td>
                <td className="text-right font-mono tabular-nums font-semibold">{mad(l.reste)}</td>
                <td><Badge meta={STATUT_META[l.statut]} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ─── Formulaire création ─────────────────────────────────────────────────────

type Draft = { designation: string; quantite: number; prixUnitaire: number; tva: number };
const emptyLine = (): Draft => ({ designation: "", quantite: 1, prixUnitaire: 0, tva: 20 });

function FormDialog({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const [fournisseur, setFournisseur] = useState("");
  const [refFournisseur, setRefFournisseur] = useState("");
  const [achatId, setAchatId] = useState<string>("");
  const [date, setDate] = useState(todayISO());
  const [echeance, setEcheance] = useState("");
  const [notes, setNotes] = useState("");
  const [lignes, setLignes] = useState<Draft[]>([emptyLine()]);
  const [busy, setBusy] = useState(false);

  const { data: achatsRes } = useQuery<{ items: AchatRef[] }>({
    queryKey: ["achats-ref"],
    queryFn: () => apiGet("/api/achats?limit=100&statut=tous"),
  });
  const achats = achatsRes?.items ?? [];

  const totalHT = useMemo(() => lignes.reduce((s, l) => s + l.quantite * l.prixUnitaire, 0), [lignes]);
  const totalTVA = useMemo(() => lignes.reduce((s, l) => s + l.quantite * l.prixUnitaire * (l.tva / 100), 0), [lignes]);

  const setLine = (i: number, patch: Partial<Draft>) =>
    setLignes((ls) => ls.map((l, k) => (k === i ? { ...l, ...patch } : l)));

  const prefillFromAchat = (id: string) => {
    setAchatId(id);
    const a = achats.find((x) => x.id === id);
    if (a && !fournisseur) setFournisseur(a.fournisseur);
  };

  const submit = async () => {
    if (!fournisseur.trim()) { toast.error("Fournisseur requis"); return; }
    const clean = lignes.filter((l) => l.designation.trim() && l.quantite > 0 && l.prixUnitaire > 0);
    if (!clean.length) { toast.error("Ajoutez au moins une ligne valide"); return; }
    setBusy(true);
    const r = await apiFetch("/api/factures-fournisseurs", {
      method: "POST",
      body: JSON.stringify({
        fournisseur, refFournisseur: refFournisseur || undefined,
        achatId: achatId || undefined, date, echeance: echeance || undefined,
        notes: notes || undefined,
        lignes: clean.map((l) => ({ designation: l.designation, quantite: l.quantite, prixUnitaire: l.prixUnitaire, tva: l.tva })),
      }),
    });
    setBusy(false);
    const body = await r.json().catch(() => ({}));
    if (!r.ok) { toast.error(body.error ?? "Échec de l'enregistrement"); return; }
    toast.success(body.statut === "LITIGE" ? `${body.numero} créée en litige (écart ${mad(body.ecartMontant)})` : `${body.numero} enregistrée`);
    onDone();
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[92vh] overflow-y-auto">
        <DialogHeader><DialogTitle>Nouvelle facture fournisseur</DialogTitle></DialogHeader>
        <div className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Bon de commande (rapprochement 3-way)</Label>
              <Select value={achatId || "aucun"} onValueChange={(v) => prefillFromAchat(v === "aucun" ? "" : v)}>
                <SelectTrigger><SelectValue placeholder="Aucun" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="aucun">Aucun</SelectItem>
                  {achats.map((a) => (
                    <SelectItem key={a.id} value={a.id}>{a.numero} — {a.fournisseur} ({mad(a.total)})</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Fournisseur *</Label>
              <Input value={fournisseur} onChange={(e) => setFournisseur(e.target.value)} placeholder="Nom du fournisseur" />
            </div>
            <div className="space-y-1.5">
              <Label>Réf. facture fournisseur</Label>
              <Input value={refFournisseur} onChange={(e) => setRefFournisseur(e.target.value)} placeholder="N° sur la facture reçue" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1.5"><Label>Date</Label><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></div>
              <div className="space-y-1.5"><Label>Échéance</Label><Input type="date" value={echeance} onChange={(e) => setEcheance(e.target.value)} /></div>
            </div>
          </div>

          <div className="rounded-lg border overflow-hidden">
            <table className="data-table">
              <thead><tr><th>Désignation</th><th className="w-20">Qté</th><th className="w-28">PU HT</th><th className="w-20">TVA %</th><th className="w-10" /></tr></thead>
              <tbody>
                {lignes.map((l, i) => (
                  <tr key={i}>
                    <td><Input value={l.designation} onChange={(e) => setLine(i, { designation: e.target.value })} placeholder="Article / prestation" /></td>
                    <td><Input type="number" value={l.quantite} onChange={(e) => setLine(i, { quantite: Number(e.target.value) })} /></td>
                    <td><Input type="number" value={l.prixUnitaire} onChange={(e) => setLine(i, { prixUnitaire: Number(e.target.value) })} /></td>
                    <td><Input type="number" value={l.tva} onChange={(e) => setLine(i, { tva: Number(e.target.value) })} /></td>
                    <td>
                      {lignes.length > 1 && (
                        <button onClick={() => setLignes((ls) => ls.filter((_, k) => k !== i))} className="text-muted-foreground hover:text-destructive"><Trash2 size={14} /></button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="p-2 border-t">
              <Button variant="outline" size="sm" onClick={() => setLignes((ls) => [...ls, emptyLine()])}>+ Ligne</Button>
            </div>
          </div>

          <div className="flex justify-end gap-6 text-sm">
            <span className="text-muted-foreground">HT <strong className="text-foreground font-mono">{mad(totalHT)}</strong></span>
            <span className="text-muted-foreground">TVA <strong className="text-foreground font-mono">{mad(totalTVA)}</strong></span>
            <span className="text-muted-foreground">TTC <strong className="text-foreground font-mono">{mad(totalHT + totalTVA)}</strong></span>
          </div>

          <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} placeholder="Notes…" />

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose}>Annuler</Button>
            <Button onClick={submit} disabled={busy}>Enregistrer</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ─── Dialog paiement ─────────────────────────────────────────────────────────

function PaiementDialog({ facture, onClose, onDone }: { facture: FactureFrn; onClose: () => void; onDone: () => void }) {
  const reste = facture.total - facture.montantPaye;
  const [montant, setMontant] = useState(reste);
  const [mode, setMode] = useState("VIREMENT");
  const [date, setDate] = useState(todayISO());
  const [reference, setReference] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (montant <= 0) return;
    setBusy(true);
    const r = await apiFetch(`/api/factures-fournisseurs/${facture.id}/paiements`, {
      method: "POST", body: JSON.stringify({ montant, mode, date, reference: reference || undefined }),
    });
    setBusy(false);
    if (!r.ok) { toast.error((await r.json().catch(() => ({}))).error ?? "Échec"); return; }
    toast.success("Règlement enregistré"); onDone();
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-sm">
        <DialogHeader><DialogTitle>Régler {facture.numero}</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">Restant dû : <strong className="font-mono">{mad(reste)} MAD</strong></p>
          <div className="space-y-1.5"><Label>Montant</Label><Input type="number" value={montant} onChange={(e) => setMontant(Number(e.target.value))} /></div>
          <div className="space-y-1.5">
            <Label>Mode</Label>
            <Select value={mode} onValueChange={setMode}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {["VIREMENT", "CHEQUE", "CASH", "CARTE", "MOBILE"].map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5"><Label>Date</Label><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></div>
          <div className="space-y-1.5"><Label>Référence</Label><Input value={reference} onChange={(e) => setReference(e.target.value)} placeholder="N° virement / chèque" /></div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose}>Annuler</Button>
            <Button onClick={submit} disabled={busy || montant <= 0}>Enregistrer</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ─── Dialog rapprochement ────────────────────────────────────────────────────

function RapprochementDialog({ facture, onClose, onDone }: { facture: FactureFrn; onClose: () => void; onDone: () => void }) {
  const [achatId, setAchatId] = useState(facture.achatId ?? "");
  const [busy, setBusy] = useState(false);
  const { data } = useQuery<{ items: AchatRef[] }>({
    queryKey: ["achats-ref"],
    queryFn: () => apiGet("/api/achats?limit=100&statut=tous"),
  });
  const achats = data?.items ?? [];
  const sel = achats.find((a) => a.id === achatId);
  const ecart = sel ? facture.total - sel.total : 0;

  const submit = async () => {
    if (!achatId) return;
    setBusy(true);
    const r = await apiFetch(`/api/factures-fournisseurs/${facture.id}/rapprocher`, { method: "POST", body: JSON.stringify({ achatId }) });
    setBusy(false);
    const body = await r.json().catch(() => ({}));
    if (!r.ok) { toast.error(body.error ?? "Échec"); return; }
    toast.success(body.matchStatut === "OK" ? "Rapproché — 3-way OK" : `Rapproché avec écart (${mad(body.ecartMontant)})`);
    onDone();
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>Rapprocher {facture.numero}</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label>Bon de commande</Label>
            <Select value={achatId || "none"} onValueChange={(v) => setAchatId(v === "none" ? "" : v)}>
              <SelectTrigger><SelectValue placeholder="Choisir un BC" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">—</SelectItem>
                {achats.map((a) => <SelectItem key={a.id} value={a.id}>{a.numero} — {mad(a.total)} ({a.statut})</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          {sel && (
            <p className={`text-sm ${Math.abs(ecart) > Math.max(10, sel.total * 0.005) ? "text-destructive" : "text-success"}`}>
              Facture {mad(facture.total)} − BC {mad(sel.total)} = écart <strong>{mad(ecart)}</strong>
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose}>Annuler</Button>
            <Button onClick={submit} disabled={busy || !achatId}>Rapprocher</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
