import { useState, useEffect } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  Eye, Pencil, ArrowLeft, Receipt, Truck, XCircle,
  Download, ShoppingCart, CheckCircle, Clock, Package, Ban, Trash2, Check,
} from "lucide-react";
import { ClientSelector } from "@/components/forms/ClientSelector";
import {
  ContentHead, FilterBar, StatusBadge, TypePill,
  DocLinesEditor, DocTotalsPanel, DocumentA4,
} from "@/components/commercial";
import type { Chip } from "@/components/commercial";
import { Ligne, newLigne, calcDoc, fmt, ligneHT } from "@/data/catalogue";
import { PageLoader } from "@/components/PageLoader";
import { FichiersJointes } from "@/components/FichiersJointes";
import { EmptyState, EmptyRow } from "@/components/EmptyState";
import { ErrorState } from "@/components/ErrorState";
import { apiGet, apiPost, apiPut, apiDelete } from "@/lib/api";
import { useConfirm } from "@/components/ConfirmDialog";
import { toast } from "@/components/ui/sonner";

// ─── Types ────────────────────────────────────────────────────────────────────

interface CommandeAPI {
  id: string;
  numero: string;
  client: { id: string; nom: string; adresse?: string | null; ville?: string | null; ice?: string | null; if_fiscal?: string | null; telephone?: string | null };
  objet: string | null;
  date: string;
  livraison: string | null;
  statut: string;
  total: number;
  notes: string | null;
  lignes?: LigneAPI[];
  devis?: { numero: string } | null;
  factures?: { id: string; numero: string; statut?: string; total?: number }[];
  resteAFacturer?: string;
  montantFacture?: string;
  pourcentageFacture?: number;
}

interface LigneAPI {
  id: string;
  designation: string;
  description: string | null;
  quantite: number;
  unite: string;
  prixUnitaire: number;
  remise: number;
  tva: number;
  produitId?: string | null;
}

type View = "list" | "detail" | "form";

// ─── Mapping enums ─────────────────────────────────────────────────────────────

const DB_TO_STATUT: Record<string, string> = {
  EN_ATTENTE: "En attente", CONFIRMEE: "Confirmée", EN_COURS: "En cours", LIVREE: "Livrée", ANNULEE: "Annulée",
};
const STATUT_TO_DB: Record<string, string> = {
  "En attente": "EN_ATTENTE", "Confirmée": "CONFIRMEE", "En cours": "EN_COURS", "Livrée": "LIVREE", "Annulée": "ANNULEE",
};
const STATUTS_DISPLAY = ["En attente", "Confirmée", "En cours", "Livrée", "Annulée"];
const STATUS_CHIPS: Chip[] = [
  { value: "tous", label: "Tous" },
  ...Object.entries(DB_TO_STATUT).map(([value, label]) => ({ value, label })),
];

function statutLabel(s: string) { return DB_TO_STATUT[s] ?? s; }

const STATUT_FLOW = ["EN_ATTENTE", "CONFIRMEE", "EN_COURS", "LIVREE"] as const;
const FLOW_META: Record<string, { label: string; icon: React.ElementType }> = {
  EN_ATTENTE: { label: "En attente", icon: Clock },
  CONFIRMEE:  { label: "Confirmée",  icon: CheckCircle },
  EN_COURS:   { label: "En cours",   icon: Package },
  LIVREE:     { label: "Livrée",     icon: Truck },
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

const today   = () => new Date().toISOString().slice(0, 10);
const inDays  = (d: number) => new Date(Date.now() + d * 86400000).toISOString().slice(0, 10);
const isoDate = (d?: string) => d ? `${d}T00:00:00.000Z` : undefined;

function apiLigneToLigne(l: LigneAPI, i: number): Ligne {
  return {
    id: i + 1,
    typeItem: "Produit",
    produitId: l.produitId ?? null,
    ref: "",
    designation: l.designation,
    description: l.description ?? "",
    quantite: Number(l.quantite),
    unite: l.unite,
    prixUnitaire: Number(l.prixUnitaire),
    remise: Number(l.remise),
    tva: Number(l.tva),
  };
}

function ligneToApi(l: Ligne) {
  return {
    designation:  l.designation,
    description:  l.description,
    quantite:     l.quantite,
    unite:        l.unite,
    prixUnitaire: l.prixUnitaire,
    remise:       l.remise,
    tva:          l.tva,
    produitId:    l.produitId ?? null,
  };
}

function exportCSV(commandes: CommandeAPI[]) {
  const rows = [
    ["Numéro", "Client", "Objet", "Montant TTC", "Statut", "Date", "Livraison"],
    ...commandes.map(c => [
      c.numero, c.client.nom, c.objet ?? "", fmt(Number(c.total)),
      statutLabel(c.statut), c.date.slice(0, 10), c.livraison?.slice(0, 10) ?? "",
    ]),
  ];
  const csv = rows.map(r => r.map(v => `"${v}"`).join(";")).join("\n");
  const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = "commandes.csv"; a.click();
  URL.revokeObjectURL(url);
}

function LignesDetail({ lignes }: { lignes: Ligne[] }) {
  if (lignes.length === 0) return (
    <p className="text-sm text-muted-foreground text-center py-4 italic">Aucune ligne.</p>
  );
  return (
    <table className="data-table">
      <thead>
        <tr>
          <th>Désignation</th><th>Qté</th><th>P.U. HT</th><th>Remise</th><th>TVA</th>
          <th className="text-right">Total HT</th>
        </tr>
      </thead>
      <tbody>
        {lignes.map(l => (
          <tr key={l.id}>
            <td>
              <p className="font-medium text-foreground">{l.designation}</p>
              {l.description && <p className="text-xs text-muted-foreground">{l.description}</p>}
            </td>
            <td>{l.quantite} {l.unite}</td>
            <td className="font-mono tabular-nums">{fmt(l.prixUnitaire)}</td>
            <td>{l.remise > 0 ? `-${l.remise}%` : "—"}</td>
            <td>{l.tva}%</td>
            <td className="text-right font-mono tabular-nums font-medium">{fmt(ligneHT(l))}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function CommandesPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const confirm = useConfirm();
  const [searchParams, setSearchParams] = useSearchParams();
  const [view, setView] = useState<View>(() => searchParams.get("new") === "1" ? "form" : "list");
  const [detailId, setDetailId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [filterStatut, setFilterStatut] = useState("tous");

  // Dialog « Facturer » (LOG-9, M4)
  const [facturerCible, setFacturerCible] = useState<CommandeAPI | null>(null);
  const [facMode, setFacMode] = useState<"solde" | "pourcentage">("solde");
  const [facPct, setFacPct] = useState(30);

  // Form state
  const [clientNom, setClientNom] = useState("");
  const [clientId, setClientId] = useState("");
  const [objet, setObjet] = useState("");
  const [date, setDate] = useState(today());
  const [livraison, setLivraison] = useState(inDays(21));
  const [statut, setStatut] = useState("En attente");
  const [notes, setNotes] = useState("");
  const [lignes, setLignes] = useState<Ligne[]>([newLigne("Service")]);
  const [apercu, setApercu] = useState(false);

  useEffect(() => {
    const preClientId = searchParams.get("clientId");
    if (preClientId) {
      setClientId(preClientId);
      setView("form");
      apiGet<{ id: string; nom: string }>(`/api/clients/${preClientId}`)
        .then(c => setClientNom(c.nom))
        .catch(() => {});
    }
    if (searchParams.get("new")) setView("form");
    if (preClientId || searchParams.get("new")) setSearchParams({}, { replace: true });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Queries ──────────────────────────────────────────────────────────────────

  const { data: res, isLoading, isError } = useQuery({
    queryKey: ["commandes"],
    queryFn: () => apiGet<{ data: CommandeAPI[] }>("/api/commandes?limit=200"),
  });
  const commandes = res?.data ?? [];

  const { data: detailRes, isLoading: detailLoading } = useQuery({
    queryKey: ["commandes", detailId],
    queryFn: () => apiGet<CommandeAPI>(`/api/commandes/${detailId}`),
    enabled: !!detailId && view === "detail",
  });

  const detailLignes: Ligne[] = (detailRes?.lignes ?? []).map(apiLigneToLigne);

  // ── Mutations ────────────────────────────────────────────────────────────────

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["commandes"] });
    if (detailId) qc.invalidateQueries({ queryKey: ["commandes", detailId] });
  };

  const createMut = useMutation({
    mutationFn: (body: object) => apiPost("/api/commandes", body),
    onSuccess: () => { toast.success("Commande créée"); invalidate(); goList(); },
    onError: (e: Error) => toast.error(e.message),
  });

  const updateMut = useMutation({
    mutationFn: ({ id, body }: { id: string; body: object }) => apiPut(`/api/commandes/${id}`, body),
    onSuccess: () => { toast.success("Commande mise à jour"); invalidate(); goList(); },
    onError: (e: Error) => toast.error(e.message),
  });

  const statutMut = useMutation({
    mutationFn: ({ id, s }: { id: string; s: string }) => apiPut(`/api/commandes/${id}`, { statut: s }),
    onSuccess: () => invalidate(),
    onError: (e: Error) => toast.error(e.message),
  });

  const facturerMut = useMutation({
    mutationFn: ({ id, body }: { id: string; body: object }) => apiPost(`/api/commandes/${id}/facturer`, body),
    onSuccess: () => {
      toast.success("Facture générée");
      invalidate();
      qc.invalidateQueries({ queryKey: ["factures"] });
      navigate("/finance/facturation");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => apiDelete(`/api/commandes/${id}`),
    onSuccess: () => { toast.success("Commande supprimée"); invalidate(); goList(); },
    onError: (e: Error) => toast.error(e.message),
  });

  // ── Navigation ───────────────────────────────────────────────────────────────

  const goList = () => { setView("list"); setEditingId(null); setDetailId(null); resetForm(); };
  const resetForm = () => {
    setClientNom(""); setClientId(""); setObjet(""); setDate(today());
    setLivraison(inDays(21)); setStatut("En attente"); setNotes("");
    setLignes([newLigne("Service")]);
  };
  const openCreate = () => { resetForm(); setEditingId(null); setView("form"); };
  const openEdit   = (c: CommandeAPI) => {
    setEditingId(c.id);
    setClientNom(c.client.nom); setClientId(c.client.id);
    setObjet(c.objet ?? "");
    setDate(c.date.slice(0, 10));
    setLivraison(c.livraison?.slice(0, 10) ?? inDays(21));
    setStatut(statutLabel(c.statut));
    setNotes(c.notes ?? "");
    setLignes([newLigne("Service")]);
    setView("form");
    apiGet<CommandeAPI>(`/api/commandes/${c.id}`).then(full => {
      if (full.lignes?.length) setLignes(full.lignes.map(apiLigneToLigne));
    });
  };
  const openDetail = (c: CommandeAPI) => { setDetailId(c.id); setView("detail"); };

  // ── Submit ───────────────────────────────────────────────────────────────────

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientId) { toast.error("Sélectionnez un client"); return; }
    const body = {
      clientId, objet,
      date:      isoDate(date),
      livraison: isoDate(livraison),
      statut: STATUT_TO_DB[statut] ?? "EN_ATTENTE",
      notes, lignes: lignes.map(ligneToApi),
    };
    if (editingId) updateMut.mutate({ id: editingId, body });
    else           createMut.mutate(body);
  };

  // ── Filtres ──────────────────────────────────────────────────────────────────

  const filtered = commandes.filter(c => {
    const q = search.toLowerCase();
    if (q && !c.numero.toLowerCase().includes(q) && !c.client.nom.toLowerCase().includes(q) && !(c.objet ?? "").toLowerCase().includes(q)) return false;
    if (filterStatut !== "tous" && c.statut !== filterStatut) return false;
    return true;
  });

  // ── Vue formulaire ────────────────────────────────────────────────────────────

  if (view === "form") {
    const apercuRef = editingId ? commandes.find(c => c.id === editingId)?.numero ?? "CMD-XXX" : "CMD-NOUVEAU";
    return (
      <div>
        <ContentHead
          title={editingId ? "Modifier la commande" : "Nouvelle commande"}
          subtitle={clientNom || undefined}
          back={
            <button onClick={goList} className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors">
              <ArrowLeft size={13} /> Commandes
            </button>
          }
        >
          <Button type="button" variant="outline" className="gap-1.5" onClick={() => setApercu(true)}>
            <Eye size={15} /> Aperçu
          </Button>
          <Button type="submit" form="commande-form" className="gap-1.5"
            disabled={createMut.isPending || updateMut.isPending}>
            <Check size={15} /> Enregistrer
          </Button>
        </ContentHead>

        <form id="commande-form" onSubmit={handleSubmit}
          className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-3.5 items-start">
          <div className="flex flex-col gap-3.5">
            <div className="rounded-lg border bg-card p-4 shadow-card space-y-3">
              <h3 className="text-sm font-semibold text-foreground">Informations du document</h3>
              <div className="space-y-1.5">
                <Label>Objet *</Label>
                <Input value={objet} onChange={e => setObjet(e.target.value)} required placeholder="Description de la commande" />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <Label>Date commande</Label>
                  <Input type="date" value={date} onChange={e => setDate(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label>Livraison prévue</Label>
                  <Input type="date" value={livraison} onChange={e => setLivraison(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label>Statut</Label>
                  <Select value={statut} onValueChange={setStatut}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>{STATUTS_DISPLAY.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
              </div>
            </div>

            <div className="rounded-lg border bg-card p-4 shadow-card space-y-2">
              <h3 className="text-sm font-semibold text-foreground">Client</h3>
              <ClientSelector value={clientNom} onChange={setClientNom} onSelect={c => setClientId(c.id)} />
              <input type="text" value={clientId} onChange={() => {}} required className="sr-only" tabIndex={-1} />
            </div>

            <DocLinesEditor lignes={lignes} onChange={setLignes} />

            <div className="rounded-lg border bg-card p-4 shadow-card space-y-1.5">
              <h3 className="text-sm font-semibold text-foreground">Notes internes</h3>
              <Textarea value={notes} onChange={e => setNotes(e.target.value)} rows={2}
                placeholder="Remarques, conditions particulières…" />
            </div>

            <div className="flex justify-between items-center">
              <Button type="button" variant="outline" onClick={goList}>Annuler</Button>
              <Button type="submit" disabled={createMut.isPending || updateMut.isPending}>
                {editingId ? "Enregistrer les modifications" : "Créer la commande"}
              </Button>
            </div>
          </div>

          <div className="lg:sticky lg:top-4">
            <DocTotalsPanel lignes={lignes} />
          </div>
        </form>

        <DocumentA4 open={apercu} onClose={() => setApercu(false)}
          header={{ type: "commande", numero: apercuRef, date, echeance: livraison, statut: STATUT_TO_DB[statut], notes }}
          party={{ nom: clientNom }} lignes={lignes} />
      </div>
    );
  }

  // ── Vue détail ────────────────────────────────────────────────────────────────

  if (view === "detail" && detailId) {
    const c = detailRes ?? commandes.find(x => x.id === detailId);
    if (detailLoading || !c) return <PageLoader rows={4} columns={4} />;

    const totaux = calcDoc(detailLignes);
    const flowIdx = STATUT_FLOW.indexOf(c.statut as typeof STATUT_FLOW[number]);

    return (
      <div className="space-y-4">
        <ContentHead
          title={
            <span className="flex items-center gap-3">
              <TypePill type="commande" />
              {c.numero}
              <StatusBadge status={c.statut} />
            </span>
          }
          subtitle={`${c.client.nom} · ${c.date.slice(0, 10)}`}
          back={
            <button onClick={goList} className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors">
              <ArrowLeft size={13} /> Commandes
            </button>
          }
        >
          <Button size="sm" variant="outline" className="gap-1.5" onClick={() => openEdit(c)}>
            <Pencil size={13} /> Modifier
          </Button>
          {c.statut !== "ANNULEE" && c.statut !== "LIVREE" && (
            <Button size="sm" className="gap-1.5"
              onClick={() => { statutMut.mutate({ id: c.id, s: "LIVREE" }); toast.success("Livrée"); }}>
              <Truck size={13} /> Marquer livrée
            </Button>
          )}
          {c.statut !== "ANNULEE" && Number(c.resteAFacturer ?? c.total) > 0.01 && (
            <Button size="sm" className="gap-1.5"
              onClick={() => { setFacMode("solde"); setFacPct(30); setFacturerCible(c); }}
              disabled={facturerMut.isPending}>
              <Receipt size={13} /> Facturer
            </Button>
          )}
        </ContentHead>

        {typeof c.pourcentageFacture === "number" && c.pourcentageFacture > 0 && c.pourcentageFacture < 100 && (
          <div className="rounded-lg border border-warning/30 bg-warning/10 px-4 py-2 text-sm text-warning">
            Commande facturée à {c.pourcentageFacture} % — reste {fmt(Number(c.resteAFacturer ?? 0))} MAD à facturer.
          </div>
        )}

        {c.statut !== "ANNULEE" && (
          <div className="rounded-lg border bg-card p-4 shadow-card">
            <div className="flex items-center justify-between">
              {STATUT_FLOW.map((s, i) => {
                const done   = flowIdx > i;
                const active = flowIdx === i;
                const Icon   = FLOW_META[s].icon;
                return (
                  <div key={s} className="flex-1 flex flex-col items-center gap-1">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center border-2 transition-colors ${
                      active ? "border-primary bg-primary/10" : done ? "border-success bg-success/10" : "border-border bg-muted/40"
                    }`}>
                      <Icon size={14} className={active ? "text-primary" : done ? "text-success" : "text-muted-foreground"} />
                    </div>
                    <span className={`text-[10px] font-medium text-center ${active ? "text-primary" : done ? "text-success" : "text-muted-foreground"}`}>
                      {FLOW_META[s].label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: "Client",         value: c.client.nom },
            { label: "Date commande",  value: c.date.slice(0, 10) },
            { label: "Livraison prév.", value: c.livraison?.slice(0, 10) ?? "—" },
            { label: "Montant TTC",    value: `${fmt(Number(c.total))} MAD` },
          ].map(i => (
            <div key={i.label} className="rounded-lg border bg-card p-3 shadow-card">
              <p className="text-xs text-muted-foreground mb-0.5">{i.label}</p>
              <p className="text-sm font-semibold text-foreground">{i.value}</p>
            </div>
          ))}
        </div>

        {(c.devis || (c.factures && c.factures.length > 0)) && (
          <div className="flex gap-2 flex-wrap">
            {c.devis && (
              <button onClick={() => navigate("/vente/devis")} className="flex items-center gap-1.5 text-xs text-info hover:underline bg-info/10 px-2.5 py-1 rounded-md border border-info/20">
                ← Devis {c.devis.numero}
              </button>
            )}
            {c.factures?.map(f => (
              <button key={f.id} onClick={() => navigate("/finance/facturation")} className="flex items-center gap-1.5 text-xs text-accent-foreground hover:underline bg-accent px-2.5 py-1 rounded-md border border-accent-foreground/10">
                Facture → {f.numero}
              </button>
            ))}
          </div>
        )}

        <div className="rounded-lg border bg-card shadow-card overflow-hidden">
          <div className="px-4 py-3 border-b">
            <h3 className="text-sm font-semibold text-foreground">Produits & services</h3>
          </div>
          <LignesDetail lignes={detailLignes} />
          {detailLignes.length > 0 && (
            <div className="flex justify-end p-4 border-t">
              <div className="w-64 space-y-1.5 text-sm">
                <div className="flex justify-between text-muted-foreground">
                  <span>Sous-total HT</span><span className="font-mono tabular-nums">{fmt(totaux.totalHT)} MAD</span>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <span>TVA</span><span className="font-mono tabular-nums">{fmt(totaux.totalTVA)} MAD</span>
                </div>
                <div className="flex justify-between font-bold text-foreground text-base pt-1.5 border-t">
                  <span>Total TTC</span><span className="font-mono tabular-nums">{fmt(totaux.totalTTC)} MAD</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {c.notes && (
          <div className="rounded-lg border bg-card p-4 shadow-card">
            <p className="text-xs font-semibold text-muted-foreground mb-1">Notes</p>
            <p className="text-sm text-foreground whitespace-pre-wrap">{c.notes}</p>
          </div>
        )}

        <FichiersJointes entityType="Commande" entityId={c.id} />

        <div className="flex gap-2 flex-wrap">
          {c.statut !== "ANNULEE" && c.statut !== "LIVREE" && (
            <Button size="sm" variant="outline" className="gap-1.5 text-destructive hover:bg-destructive/10"
              onClick={() => { statutMut.mutate({ id: c.id, s: "ANNULEE" }); toast.error("Annulée"); goList(); }}>
              <Ban size={13} /> Annuler la commande
            </Button>
          )}
          {(c.statut === "ANNULEE" || (!c.factures?.length && c.statut !== "EN_COURS" && c.statut !== "LIVREE")) && (
            <Button size="sm" variant="outline" className="gap-1.5 text-destructive hover:bg-destructive/10"
              onClick={async () => { if (await confirm({ title: `Supprimer la commande ${c.numero} ?`, description: "Cette action est définitive.", confirmText: "Supprimer", destructive: true })) deleteMut.mutate(c.id); }}
              disabled={deleteMut.isPending}>
              <Trash2 size={13} /> Supprimer
            </Button>
          )}
        </div>

        <Dialog open={!!facturerCible} onOpenChange={(o) => !o && setFacturerCible(null)}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Facturer la commande {facturerCible?.numero}</DialogTitle>
            </DialogHeader>
            {facturerCible && (
              <div className="space-y-4">
                <div className="text-sm text-muted-foreground">
                  Total commande <span className="font-mono">{fmt(Number(facturerCible.total))} MAD</span>
                  {" · "}reste à facturer{" "}
                  <span className="font-mono text-foreground">{fmt(Number(facturerCible.resteAFacturer ?? facturerCible.total))} MAD</span>
                </div>
                <div className="space-y-2">
                  <Label>Mode</Label>
                  <Select value={facMode} onValueChange={(v) => setFacMode(v as "solde" | "pourcentage")}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="solde">Solde (reste à facturer)</SelectItem>
                      <SelectItem value="pourcentage">Pourcentage du total</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {facMode === "pourcentage" && (
                  <div className="space-y-2">
                    <Label>Pourcentage (%)</Label>
                    <Input type="number" min={1} max={100} value={facPct}
                      onChange={(e) => setFacPct(Math.min(100, Math.max(1, Number(e.target.value) || 0)))} />
                  </div>
                )}
                <div className="flex justify-end gap-2 pt-2">
                  <Button variant="outline" onClick={() => setFacturerCible(null)}>Annuler</Button>
                  <Button
                    disabled={facturerMut.isPending}
                    onClick={() => {
                      const body = facMode === "pourcentage"
                        ? { mode: "pourcentage", valeur: facPct }
                        : { mode: "solde" };
                      facturerMut.mutate({ id: facturerCible.id, body });
                      setFacturerCible(null);
                    }}>
                    <Receipt size={14} className="mr-1.5" /> Générer la facture
                  </Button>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    );
  }

  // ── Vue liste ─────────────────────────────────────────────────────────────────

  if (isLoading) return <PageLoader rows={5} columns={8} />;
  if (isError)   return <ErrorState onRetry={() => qc.invalidateQueries({ queryKey: ["commandes"] })} />;

  return (
    <div>
      <ContentHead title="Commandes" subtitle={`${filtered.length} commande${filtered.length !== 1 ? "s" : ""}`}>
        <Button size="sm" variant="outline" className="gap-1.5" onClick={() => exportCSV(commandes)} disabled={commandes.length === 0}>
          <Download size={13} /> Exporter
        </Button>
        <Button size="sm" className="gap-1.5" onClick={openCreate}>
          <ShoppingCart size={13} /> Nouvelle commande
        </Button>
      </ContentHead>

      {commandes.length === 0 ? (
        <EmptyState module="commandes" title="Aucune commande" description="Créez votre première commande ou convertissez un devis." actionLabel="Nouvelle commande" onAction={openCreate} />
      ) : (
        <div className="rounded-lg border bg-card shadow-card overflow-hidden">
          <FilterBar
            search={search} onSearch={setSearch}
            placeholder="Réf., client, objet…"
            chips={STATUS_CHIPS} active={filterStatut} onChip={setFilterStatut}
          />
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Numéro</th><th>Client</th><th>Objet</th>
                  <th className="text-right">Montant TTC</th>
                  <th>Statut</th><th>Date</th><th>Livraison</th><th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <EmptyRow colSpan={8} message="Aucune commande ne correspond aux filtres" />
                ) : filtered.map(c => (
                  <tr key={c.id} className="cursor-pointer" onClick={() => openDetail(c)}>
                    <td className="font-mono font-semibold text-foreground">{c.numero}</td>
                    <td className="font-medium text-foreground">{c.client.nom}</td>
                    <td className="max-w-[140px] truncate text-muted-foreground">{c.objet ?? "—"}</td>
                    <td className="text-right font-mono tabular-nums font-semibold">{fmt(Number(c.total))} MAD</td>
                    <td onClick={e => e.stopPropagation()}>
                      <StatusBadge status={c.statut} />
                    </td>
                    <td className="text-muted-foreground text-sm">{c.date.slice(0, 10)}</td>
                    <td className="text-muted-foreground text-sm">{c.livraison?.slice(0, 10) ?? "—"}</td>
                    <td onClick={e => e.stopPropagation()}>
                      <div className="flex items-center justify-end gap-0.5">
                        <button onClick={() => openDetail(c)} title="Voir" className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"><Eye size={14} /></button>
                        <button onClick={() => openEdit(c)} title="Modifier" className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-primary transition-colors"><Pencil size={14} /></button>
                        {c.statut !== "ANNULEE" && (
                          <button onClick={() => openDetail(c)} title="Facturer" className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-primary transition-colors"><Receipt size={14} /></button>
                        )}
                        {c.statut !== "LIVREE" && c.statut !== "ANNULEE" && (
                          <button onClick={() => { statutMut.mutate({ id: c.id, s: "LIVREE" }); toast.success("Livrée"); }} title="Marquer livrée" className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-success transition-colors"><Truck size={14} /></button>
                        )}
                        {c.statut !== "ANNULEE" && c.statut !== "LIVREE" && (
                          <button onClick={() => { statutMut.mutate({ id: c.id, s: "ANNULEE" }); toast.error("Annulée"); }} title="Annuler" className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-destructive transition-colors"><XCircle size={14} /></button>
                        )}
                        {c.statut === "ANNULEE" && (
                          <button onClick={async () => { if (await confirm({ title: `Supprimer ${c.numero} ?`, confirmText: "Supprimer", destructive: true })) deleteMut.mutate(c.id); }} title="Supprimer" className="p-1.5 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"><Trash2 size={14} /></button>
                        )}
                      </div>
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
