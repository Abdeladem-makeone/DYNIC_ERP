import { useState, useEffect } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Eye, Pencil, ArrowLeft, Send, CheckCircle, XCircle, MessageCircle,
  ShoppingCart, Download, FileText, Trash2, FileDown, Check,
} from "lucide-react";
import { ClientSelector } from "@/components/forms/ClientSelector";
import {
  ContentHead, FilterBar, StatusBadge, TypePill,
  DocLinesEditor, DocTotalsPanel, DocumentA4,
} from "@/components/commercial";
import type { Chip } from "@/components/commercial";
import { Ligne, newLigne, calcDoc, fmt, ligneHT } from "@/data/catalogue";
import { PageLoader } from "@/components/PageLoader";
import { EmptyState, EmptyRow } from "@/components/EmptyState";
import { ErrorState } from "@/components/ErrorState";
import { apiGet, apiPost, apiPut, apiDelete, apiFetch } from "@/lib/api";
import { useConfirm } from "@/components/ConfirmDialog";
import { toast } from "@/components/ui/sonner";

// ─── Types ────────────────────────────────────────────────────────────────────

interface DevisAPI {
  id: string;
  numero: string;
  client: { id: string; nom: string; email?: string | null; adresse?: string | null; ville?: string | null; ice?: string | null; if_fiscal?: string | null; telephone?: string | null };
  objet: string | null;
  date: string;
  validite: string | null;
  statut: string;
  total: number;
  notes: string | null;
  conditions?: string | null;
  conditionsVisibles?: boolean;
  remiseGlobal?: number | string | null;
  envoyeLe?: string | null;
  lignes?: LigneAPI[];
  commandeId?: string | null;
  commandes?: { id: string; numero: string }[];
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
  BROUILLON: "Brouillon", ENVOYE: "Envoyé", ACCEPTE: "Accepté", REFUSE: "Refusé", EXPIRE: "Expiré",
};
const STATUT_TO_DB: Record<string, string> = {
  "Brouillon": "BROUILLON", "Envoyé": "ENVOYE", "Accepté": "ACCEPTE", "Refusé": "REFUSE", "Expiré": "EXPIRE",
};
const STATUTS_DISPLAY = ["Brouillon", "Envoyé", "Accepté", "Refusé", "Expiré"];
const STATUS_CHIPS: Chip[] = [
  { value: "tous", label: "Tous" },
  ...Object.entries(DB_TO_STATUT).map(([value, label]) => ({ value, label })),
];

function statutLabel(s: string) { return DB_TO_STATUT[s] ?? s; }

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


function exportCSV(devis: DevisAPI[]) {
  const rows = [
    ["Numéro", "Client", "Objet", "Montant TTC", "Statut", "Date", "Validité"],
    ...devis.map(d => [
      d.numero, d.client.nom, d.objet ?? "", fmt(Number(d.total)),
      statutLabel(d.statut), d.date.slice(0, 10), d.validite?.slice(0, 10) ?? "",
    ]),
  ];
  const csv = rows.map(r => r.map(v => `"${v}"`).join(";")).join("\n");
  const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = "devis.csv"; a.click();
  URL.revokeObjectURL(url);
}

// ─── Tableau lignes lecture ───────────────────────────────────────────────────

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

export default function DevisPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const confirm = useConfirm();
  const [searchParams, setSearchParams] = useSearchParams();
  const [view, setView] = useState<View>(() => searchParams.get("new") === "1" ? "form" : "list");
  const [detailId, setDetailId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [filterStatut, setFilterStatut] = useState("tous");
  const [apercu, setApercu] = useState(false);
  const [apercuTarget, setApercuTarget] = useState<{ d: DevisAPI; lignes: Ligne[] } | null>(null);

  // Form state
  const [clientNom, setClientNom] = useState("");
  const [clientId, setClientId] = useState("");
  const [objet, setObjet] = useState("");
  const [date, setDate] = useState(today());
  const [validite, setValidite] = useState(inDays(30));
  const [statut, setStatut] = useState("Brouillon");
  const [notes, setNotes] = useState("");
  const [conditions, setConditions] = useState("");
  const [conditionsVisibles, setConditionsVisibles] = useState(true);
  const [remiseGlobal, setRemiseGlobal] = useState(0);

  const { data: company } = useQuery<{ modalitesPaiement?: string }>({
    queryKey: ["company"],
    queryFn: () => apiGet("/api/company"),
    staleTime: 5 * 60_000,
  });
  const [lignes, setLignes] = useState<Ligne[]>([newLigne("Service")]);
  const [devisLocked, setDevisLocked] = useState<{ numero: string } | null>(null);

  useEffect(() => {
    const p = searchParams;
    const preClientId = p.get("clientId");
    if (preClientId) {
      setClientId(preClientId);
      setView("form");
      apiGet<{ id: string; nom: string }>(`/api/clients/${preClientId}`)
        .then(c => setClientNom(c.nom))
        .catch(() => {});
    }
    if (p.get("new")) setView("form");
    if (p.get("filtre") === "envoyer") setFilterStatut("BROUILLON");
    if (preClientId || p.get("new") || p.get("filtre")) {
      setSearchParams({}, { replace: true });
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Queries ──────────────────────────────────────────────────────────────────

  const { data: res, isLoading, isError } = useQuery({
    queryKey: ["devis"],
    queryFn: () => apiGet<{ data: DevisAPI[] }>("/api/devis?limit=200"),
  });
  const devis = res?.data ?? [];

  const { data: detailRes, isLoading: detailLoading } = useQuery({
    queryKey: ["devis", detailId],
    queryFn: () => apiGet<DevisAPI>(`/api/devis/${detailId}`),
    enabled: !!detailId && view === "detail",
  });

  const detailLignes: Ligne[] = (detailRes?.lignes ?? []).map(apiLigneToLigne);

  // ── Mutations ────────────────────────────────────────────────────────────────

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["devis"] });
    if (detailId) qc.invalidateQueries({ queryKey: ["devis", detailId] });
  };

  const createMut = useMutation({
    mutationFn: (body: object) => apiPost("/api/devis", body),
    onSuccess: () => { toast.success("Devis créé"); invalidate(); goList(); },
    onError: (e: Error) => toast.error(e.message),
  });

  const updateMut = useMutation({
    mutationFn: ({ id, body }: { id: string; body: object }) => apiPut(`/api/devis/${id}`, body),
    onSuccess: () => { toast.success("Devis mis à jour"); invalidate(); goList(); },
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => apiDelete(`/api/devis/${id}`),
    onSuccess: () => { toast.success("Devis supprimé"); invalidate(); },
    onError: (e: Error) => toast.error(e.message),
  });

  const statutMut = useMutation({
    mutationFn: ({ id, s }: { id: string; s: string }) => apiPut(`/api/devis/${id}`, { statut: s }),
    onSuccess: () => invalidate(),
    onError: (e: Error) => toast.error(e.message),
  });

  const convertMut = useMutation({
    mutationFn: (id: string) => apiPost(`/api/devis/${id}/convertir`, {}),
    onSuccess: () => {
      toast.success("Converti en commande");
      invalidate();
      navigate("/vente/commandes");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const envoyerMut = useMutation({
    mutationFn: (id: string) => apiPost(`/api/devis/${id}/envoyer`, {}),
    onSuccess: () => { toast.success("Devis envoyé par email"); invalidate(); },
    onError: (e: Error) => toast.error(e.message),
  });

  const whatsappDevis = async (id: string) => {
    const res = await apiFetch(`/api/devis/${id}/whatsapp`, { method: "POST", body: "{}" });
    const body = await res.json().catch(() => ({}));
    if (res.ok) { toast.success("Devis envoyé par WhatsApp"); invalidate(); return; }
    const lien = await apiFetch(`/api/devis/${id}/whatsapp-lien`);
    const lb = await lien.json().catch(() => ({}));
    if (lien.ok && lb.lien) { window.open(lb.lien, "_blank", "noopener"); return; }
    toast.error(body.error ?? lb.error ?? "Échec de l'envoi WhatsApp");
  };

  // ── Navigation ───────────────────────────────────────────────────────────────

  const goList = () => {
    setView("list"); setEditingId(null); setDetailId(null); resetForm();
  };

  const resetForm = () => {
    setClientNom(""); setClientId(""); setObjet(""); setDate(today());
    setValidite(inDays(30)); setStatut("Brouillon"); setNotes(""); setRemiseGlobal(0);
    setConditions(""); setConditionsVisibles(true);
    setLignes([newLigne("Service")]);
    setDevisLocked(null);
  };

  const openCreate = () => {
    resetForm();
    setConditions(company?.modalitesPaiement ?? "");   // gabarit société pré-rempli
    setEditingId(null);
    setView("form");
  };

  const openEdit = (d: DevisAPI) => {
    setEditingId(d.id);
    setClientNom(d.client.nom);
    setClientId(d.client.id);
    setObjet(d.objet ?? "");
    setDate(d.date.slice(0, 10));
    setValidite(d.validite?.slice(0, 10) ?? inDays(30));
    setStatut(statutLabel(d.statut));
    setNotes(d.notes ?? "");
    setConditions(d.conditions ?? "");
    setConditionsVisibles(d.conditionsVisibles ?? true);
    setRemiseGlobal(Number(d.remiseGlobal) || 0);
    setLignes([newLigne("Service")]);
    setDevisLocked(null);
    setView("form");
    apiGet<DevisAPI>(`/api/devis/${d.id}`).then(full => {
      if (full.lignes?.length) setLignes(full.lignes.map(apiLigneToLigne));
      setRemiseGlobal(Number(full.remiseGlobal) || 0);
      // LOG-5 — un devis converti en commande n'est plus modifiable (hors notes).
      if (full.commandes?.length) setDevisLocked({ numero: full.commandes[0].numero });
    });
  };

  const openDetail = (d: DevisAPI) => { setDetailId(d.id); setView("detail"); };

  // Aperçu depuis la liste : on charge les lignes puis on ouvre le même rendu A4
  // que l'aperçu du détail (source unique pour l'écran ET l'export PDF).
  const openApercu = async (d: DevisAPI) => {
    try {
      const full = await apiGet<DevisAPI>(`/api/devis/${d.id}`);
      setApercuTarget({ d: full, lignes: (full.lignes ?? []).map(apiLigneToLigne) });
    } catch {
      toast.error("Impossible de charger le devis pour l'aperçu");
    }
  };

  // ── Validation ───────────────────────────────────────────────────────────────

  const isLignesValid = (ls: Ligne[]) =>
    ls.length > 0 &&
    ls.every(l => l.designation.trim() !== "" && l.quantite > 0 && l.prixUnitaire > 0);

  const isFormValid = !!clientId && isLignesValid(lignes);

  // ── Submit ───────────────────────────────────────────────────────────────────

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // LOG-5 — devis converti : seules les notes sont enregistrées.
    if (editingId && devisLocked) {
      updateMut.mutate({ id: editingId, body: { notes } });
      return;
    }
    if (!clientId) { toast.error("Sélectionnez un client"); return; }
    if (lignes.length === 0) { toast.error("Ajoutez au moins une ligne"); return; }
    for (const l of lignes) {
      if (!l.designation.trim()) { toast.error("La désignation de chaque ligne est obligatoire"); return; }
      if (l.quantite <= 0)       { toast.error("La quantité doit être supérieure à 0"); return; }
      if (l.prixUnitaire <= 0)   { toast.error("Le prix unitaire doit être supérieur à 0"); return; }
    }
    const body = {
      clientId,
      objet,
      date:    isoDate(date),
      validite: isoDate(validite),
      statut: STATUT_TO_DB[statut] ?? "BROUILLON",
      notes,
      conditions,
      conditionsVisibles,
      remiseGlobal: remiseGlobal || 0,
      lignes: lignes.map(ligneToApi),
    };
    if (editingId) updateMut.mutate({ id: editingId, body });
    else           createMut.mutate(body);
  };

  // ── Filtres ──────────────────────────────────────────────────────────────────

  const filtered = devis.filter(d => {
    const q = search.toLowerCase();
    if (q && !d.numero.toLowerCase().includes(q) && !d.client.nom.toLowerCase().includes(q) && !(d.objet ?? "").toLowerCase().includes(q)) return false;
    if (filterStatut !== "tous" && d.statut !== filterStatut) return false;
    return true;
  });

  const apercuRef = editingId ? devis.find(d => d.id === editingId)?.numero ?? "DEV-XXX" : "DEV-NOUVEAU";

  // ── Vue formulaire ────────────────────────────────────────────────────────────

  if (view === "form") {
    return (
      <div>
        <ContentHead
          title={editingId ? "Modifier le devis" : "Nouveau devis"}
          subtitle={clientNom || undefined}
          back={
            <button onClick={goList} className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors">
              <ArrowLeft size={13} /> Devis
            </button>
          }
        >
          <Button type="button" variant="outline" className="gap-1.5" onClick={() => setApercu(true)}>
            <Eye size={15} /> Aperçu
          </Button>
          <Button type="submit" form="devis-form" className="gap-1.5"
            disabled={(!devisLocked && !isFormValid) || createMut.isPending || updateMut.isPending}>
            <Check size={15} /> Enregistrer
          </Button>
        </ContentHead>

        <form id="devis-form" onSubmit={handleSubmit}
          className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-3.5 items-start">
          {/* Colonne gauche */}
          <div className="flex flex-col gap-3.5">
            {devisLocked && (
              <div className="rounded-lg border border-warning/40 bg-warning/10 px-4 py-2.5 text-xs text-warning">
                Ce devis a été converti en commande <strong>{devisLocked.numero}</strong> —
                seules les <strong>notes</strong> restent modifiables. Modifiez la commande pour changer les lignes ou les montants.
              </div>
            )}

            <div className="rounded-lg border bg-card p-4 shadow-card space-y-3">
              <h3 className="text-sm font-semibold text-foreground">Informations du document</h3>
              <div className="space-y-1.5">
                <Label>Objet du devis *</Label>
                <Input value={objet} disabled={!!devisLocked} onChange={e => setObjet(e.target.value)} required
                  placeholder="ex: Campagne affichage urbain Q2 2026" />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <Label>Date d'émission *</Label>
                  <Input type="date" value={date} disabled={!!devisLocked} onChange={e => setDate(e.target.value)} required />
                </div>
                <div className="space-y-1.5">
                  <Label>Valide jusqu'au *</Label>
                  <Input type="date" value={validite} disabled={!!devisLocked} onChange={e => setValidite(e.target.value)} required />
                </div>
                <div className="space-y-1.5">
                  <Label>Statut</Label>
                  <Select value={statut} onValueChange={setStatut} disabled={!!devisLocked}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>{STATUTS_DISPLAY.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
              </div>
            </div>

            <div className="rounded-lg border bg-card p-4 shadow-card space-y-2">
              <h3 className="text-sm font-semibold text-foreground">Client</h3>
              {devisLocked ? (
                <p className="text-sm font-medium text-foreground">{clientNom || "—"}</p>
              ) : (
                <>
                  <ClientSelector value={clientNom} onChange={setClientNom} onSelect={c => setClientId(c.id)} />
                  <input type="text" value={clientId} onChange={() => {}} required className="sr-only" tabIndex={-1} />
                </>
              )}
            </div>

            {devisLocked ? (
              <div className="rounded-lg border bg-card shadow-card overflow-hidden">
                <div className="px-4 py-3 border-b">
                  <h3 className="text-sm font-semibold text-foreground">Lignes <span className="font-normal text-muted-foreground">(lecture seule)</span></h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="data-table">
                    <thead>
                      <tr><th>Désignation</th><th>Qté</th><th>PU HT</th><th>Rem.</th><th>TVA</th><th className="text-right">Total HT</th></tr>
                    </thead>
                    <tbody>
                      {lignes.map(l => (
                        <tr key={l.id}>
                          <td>{l.designation}</td>
                          <td>{l.quantite} {l.unite}</td>
                          <td className="font-mono tabular-nums">{fmt(l.prixUnitaire)}</td>
                          <td>{l.remise > 0 ? `-${l.remise}%` : "—"}</td>
                          <td>{l.tva}%</td>
                          <td className="text-right font-mono tabular-nums">{fmt(ligneHT(l))}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <DocLinesEditor lignes={lignes} onChange={setLignes} />
            )}

            <div className="rounded-lg border bg-card p-4 shadow-card space-y-3">
              <h3 className="text-sm font-semibold text-foreground">Modalités de paiement, remise & notes</h3>
              {!devisLocked && (
                <div className="grid grid-cols-3 gap-3">
                  <div className="space-y-1.5">
                    <Label>Remise globale (%)</Label>
                    <Input type="number" min="0" max="100" step="0.5" value={remiseGlobal}
                      onChange={e => setRemiseGlobal(Math.min(100, Math.max(0, parseFloat(e.target.value) || 0)))} />
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label>Modalités de paiement</Label>
                  <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
                    <Switch checked={conditionsVisibles} onCheckedChange={setConditionsVisibles} />
                    Afficher sur le devis
                  </label>
                </div>
                <Textarea value={conditions} disabled={devisLocked}
                  onChange={e => setConditions(e.target.value)} rows={2}
                  placeholder="Ex. : 50 % à la commande, 50 % à la livraison." />
                {!conditionsVisibles && (
                  <p className="text-xs text-muted-foreground">Masquées — le devis imprimé n'affichera pas cette mention.</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label>Notes internes</Label>
                <Textarea value={notes} onChange={e => setNotes(e.target.value)} rows={3}
                  placeholder="Délai de réalisation, remarques…" />
              </div>
            </div>

            <div className="flex justify-between items-center">
              <Button type="button" variant="outline" onClick={goList}>Annuler</Button>
              <Button type="submit" disabled={(!devisLocked && !isFormValid) || createMut.isPending || updateMut.isPending}>
                {editingId ? "Enregistrer les modifications" : "Enregistrer le devis"}
              </Button>
            </div>
          </div>

          {/* Colonne droite */}
          <div className="lg:sticky lg:top-4">
            <DocTotalsPanel lignes={lignes} remiseGlobalPct={remiseGlobal} />
          </div>
        </form>

        <DocumentA4 open={apercu} onClose={() => setApercu(false)}
          header={{ type: "devis", numero: apercuRef, date, statut: STATUT_TO_DB[statut], notes, conditions, conditionsVisibles, remiseGlobalPct: remiseGlobal }}
          party={{ nom: clientNom }} lignes={lignes} />
      </div>
    );
  }

  // ── Vue détail ────────────────────────────────────────────────────────────────

  if (view === "detail" && detailId) {
    const d = detailRes ?? devis.find(x => x.id === detailId);
    if (detailLoading || !d) return <PageLoader rows={4} columns={4} />;

    const totaux = calcDoc(detailLignes, { remiseGlobalPct: Number(d.remiseGlobal) || 0 });

    return (
      <div className="space-y-4">
        <ContentHead
          title={
            <span className="flex items-center gap-3">
              <TypePill type="devis" />
              {d.numero}
              <StatusBadge status={d.statut} />
            </span>
          }
          subtitle={`${d.client.nom} · ${d.date.slice(0, 10)}`}
          back={
            <button onClick={goList} className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors">
              <ArrowLeft size={13} /> Devis
            </button>
          }
        >
          {d.statut !== "ACCEPTE" && d.statut !== "REFUSE" && (
            <Button size="sm" variant="outline" className="gap-1.5"
              onClick={() => envoyerMut.mutate(d.id)} disabled={envoyerMut.isPending}
              title={d.client.email ? `Envoyer à ${d.client.email}` : "Le client n'a pas d'email"}>
              <Send size={13} /> {d.envoyeLe ? "Renvoyer" : "Envoyer"} par email
            </Button>
          )}
          {d.statut !== "REFUSE" && (
            <Button size="sm" variant="outline" className="gap-1.5 text-success hover:text-success"
              onClick={() => whatsappDevis(d.id)}
              title={d.client.telephone ? `WhatsApp — ${d.client.telephone}` : "Le client n'a pas de numéro"}>
              <MessageCircle size={13} /> WhatsApp
            </Button>
          )}
          <Button size="sm" variant="outline" className="gap-1.5" onClick={() => openEdit(d)}>
            <Pencil size={13} /> Modifier
          </Button>
          <Button size="sm" variant="outline" className="gap-1.5"
            onClick={() => setApercuTarget({ d, lignes: detailLignes })}>
            <Eye size={13} /> Aperçu / PDF
          </Button>
          {d.statut === "ACCEPTE" && !d.commandeId && (
            <Button size="sm" className="gap-1.5"
              onClick={() => convertMut.mutate(d.id)} disabled={convertMut.isPending}>
              <ShoppingCart size={13} /> Convertir en commande
            </Button>
          )}
        </ContentHead>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: "Client",      value: d.client.nom },
            { label: "Date",        value: d.date.slice(0, 10) },
            { label: "Expiration",  value: d.validite?.slice(0, 10) ?? "—" },
            { label: "Montant TTC", value: `${fmt(Number(d.total))} MAD` },
          ].map(i => (
            <div key={i.label} className="rounded-lg border bg-card p-3 shadow-card">
              <p className="text-xs text-muted-foreground mb-0.5">{i.label}</p>
              <p className="text-sm font-semibold text-foreground">{i.value}</p>
            </div>
          ))}
        </div>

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

        {d.notes && (
          <div className="rounded-lg border bg-card p-4 shadow-card">
            <p className="text-xs font-semibold text-muted-foreground mb-1">Conditions & notes</p>
            <p className="text-sm text-foreground whitespace-pre-wrap">{d.notes}</p>
          </div>
        )}

        <div className="flex gap-2 flex-wrap">
          {(d.statut === "BROUILLON" || d.statut === "ENVOYE") && (
            <>
              <Button size="sm" className="gap-1.5"
                onClick={() => { statutMut.mutate({ id: d.id, s: "ACCEPTE" }); toast.success("Accepté"); }}>
                <CheckCircle size={13} /> Marquer accepté
              </Button>
              <Button size="sm" variant="outline" className="gap-1.5 text-destructive hover:bg-destructive/10"
                onClick={() => { statutMut.mutate({ id: d.id, s: "REFUSE" }); toast.error("Refusé"); }}>
                <XCircle size={13} /> Refuser
              </Button>
            </>
          )}
        </div>

        {apercuTarget && (
          <DocumentA4 open={!!apercuTarget} onClose={() => setApercuTarget(null)}
            header={{
              type: "devis", numero: apercuTarget.d.numero, date: apercuTarget.d.date,
              statut: apercuTarget.d.statut, notes: apercuTarget.d.notes ?? undefined,
              conditions: apercuTarget.d.conditions ?? undefined,
              conditionsVisibles: apercuTarget.d.conditionsVisibles ?? true,
              remiseGlobalPct: Number(apercuTarget.d.remiseGlobal) || 0,
            }}
            party={{
              nom: apercuTarget.d.client.nom, adresse: apercuTarget.d.client.adresse,
              ville: apercuTarget.d.client.ville, ice: apercuTarget.d.client.ice,
              if_fiscal: apercuTarget.d.client.if_fiscal, telephone: apercuTarget.d.client.telephone,
            }}
            lignes={apercuTarget.lignes} />
        )}
      </div>
    );
  }

  // ── Vue liste ─────────────────────────────────────────────────────────────────

  if (isLoading) return <PageLoader rows={5} columns={7} />;
  if (isError)   return <ErrorState onRetry={() => qc.invalidateQueries({ queryKey: ["devis"] })} />;

  return (
    <div>
      <ContentHead title="Devis" subtitle={`${filtered.length} devis`}>
        <Button size="sm" variant="outline" className="gap-1.5" onClick={() => exportCSV(devis)} disabled={devis.length === 0}>
          <Download size={13} /> Exporter
        </Button>
        <Button size="sm" className="gap-1.5" onClick={openCreate}>
          <FileText size={13} /> Nouveau devis
        </Button>
      </ContentHead>

      {devis.length === 0 ? (
        <EmptyState module="devis" title="Aucun devis" description="Créez votre premier devis pour un client." actionLabel="Nouveau devis" onAction={openCreate} />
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
                  <th>Statut</th><th>Émission</th><th>Expiration</th><th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <EmptyRow colSpan={8} message="Aucun devis ne correspond aux filtres" />
                ) : filtered.map(d => (
                  <tr key={d.id} className="cursor-pointer" onClick={() => openDetail(d)}>
                    <td className="font-mono font-semibold text-foreground">{d.numero}</td>
                    <td className="font-medium text-foreground">{d.client.nom}</td>
                    <td className="max-w-[160px] truncate text-muted-foreground">{d.objet ?? "—"}</td>
                    <td className="text-right font-mono tabular-nums font-semibold">{fmt(Number(d.total))} MAD</td>
                    <td onClick={e => e.stopPropagation()}>
                      <StatusBadge status={d.statut} />
                    </td>
                    <td className="text-muted-foreground text-sm">{d.date.slice(0, 10)}</td>
                    <td className="text-muted-foreground text-sm">{d.validite?.slice(0, 10) ?? "—"}</td>
                    <td onClick={e => e.stopPropagation()}>
                      <div className="flex items-center justify-end gap-0.5">
                        <button onClick={() => openDetail(d)} title="Voir" className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"><Eye size={14} /></button>
                        <button onClick={() => openApercu(d)} title="Aperçu / PDF" className="p-1.5 rounded hover:bg-accent text-muted-foreground hover:text-accent-foreground transition-colors"><FileDown size={14} /></button>
                        <button onClick={() => openEdit(d)} title="Modifier" className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-primary transition-colors"><Pencil size={14} /></button>
                        {d.statut !== "ACCEPTE" && d.statut !== "REFUSE" && (
                          <button onClick={() => envoyerMut.mutate(d.id)} disabled={envoyerMut.isPending}
                            title={d.envoyeLe ? `Renvoyer par email (envoyé le ${d.envoyeLe.slice(0, 10)})` : "Envoyer par email"}
                            className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-info transition-colors"><Send size={14} /></button>
                        )}
                        {d.statut !== "REFUSE" && (
                          <button onClick={() => whatsappDevis(d.id)} title="Envoyer par WhatsApp"
                            className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-success transition-colors"><MessageCircle size={14} /></button>
                        )}
                        {(d.statut === "BROUILLON" || d.statut === "ENVOYE") && (
                          <button onClick={() => { statutMut.mutate({ id: d.id, s: "ACCEPTE" }); toast.success("Accepté"); }} title="Accepter" className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-success transition-colors"><CheckCircle size={14} /></button>
                        )}
                        {d.statut === "ACCEPTE" && !d.commandeId && (
                          <button onClick={() => convertMut.mutate(d.id)} title="Convertir en commande" className="p-1.5 rounded hover:bg-accent text-muted-foreground hover:text-accent-foreground transition-colors"><ShoppingCart size={14} /></button>
                        )}
                        <button onClick={async () => { if (await confirm({ title: "Supprimer ce devis ?", confirmText: "Supprimer", destructive: true })) deleteMut.mutate(d.id); }} title="Supprimer" className="p-1.5 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"><Trash2 size={14} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {apercuTarget && (
        <DocumentA4 open={!!apercuTarget} onClose={() => setApercuTarget(null)}
          header={{
            type: "devis", numero: apercuTarget.d.numero, date: apercuTarget.d.date,
            statut: apercuTarget.d.statut, notes: apercuTarget.d.notes ?? undefined,
            conditions: apercuTarget.d.conditions ?? undefined,
            conditionsVisibles: apercuTarget.d.conditionsVisibles ?? true,
            remiseGlobalPct: Number(apercuTarget.d.remiseGlobal) || 0,
          }}
          party={{
            nom: apercuTarget.d.client.nom, adresse: apercuTarget.d.client.adresse,
            ville: apercuTarget.d.client.ville, ice: apercuTarget.d.client.ice,
            if_fiscal: apercuTarget.d.client.if_fiscal, telephone: apercuTarget.d.client.telephone,
          }}
          lignes={apercuTarget.lignes} />
      )}
    </div>
  );
}
