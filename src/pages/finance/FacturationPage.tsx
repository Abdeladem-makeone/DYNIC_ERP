import { useState, useEffect } from "react";
import { useSearchParams, useLocation } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { StatCard } from "@/components/StatCard";
import { PageLoader } from "@/components/PageLoader";
import { ErrorState } from "@/components/ErrorState";
import { EmptyState } from "@/components/EmptyState";
import { apiGet, apiFetch } from "@/lib/api";
import {
  CreditCard, CheckCircle, AlertCircle, Clock, Plus, Eye,
  Pencil, Banknote, ChevronDown, ChevronUp, ArrowLeft, Download, FileDown, Trash2, Check, FileMinus, Send, MessageCircle,
} from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { ClientSelector } from "@/components/forms/ClientSelector";
import {
  ContentHead, FilterBar, StatusBadge,
  DocLinesEditor, DocTotalsPanel, DocumentA4,
} from "@/components/commercial";
import type { Chip } from "@/components/commercial";
import { Ligne, newLigne, fmt } from "@/data/catalogue";
import { FichiersJointes } from "@/components/FichiersJointes";
import { Pagination } from "@/components/Pagination";
import { useConfirm } from "@/components/ConfirmDialog";
import { toast } from "@/components/ui/sonner";

// ─── Types ────────────────────────────────────────────────────────────────────

interface Paiement {
  id: string;
  date: string;
  montant: number;
  mode: string;       // DB enum: CASH | VIREMENT | CHEQUE | CARTE | MOBILE
  reference?: string;
  notes?: string;
}

interface LigneDB {
  id: string;
  ordre: number;
  designation: string;
  description?: string | null;
  quantite: number;
  unite?: string;
  prixUnitaire: string | number;
  remise?: number;
  tva: number;
  produitId?: string | null;
}

interface Facture {
  id: string;
  numero: string;
  objet?: string;
  total: number;
  montantPaye: number;
  date: string;
  echeance?: string;
  statut: string;     // DB enum
  notes?: string;
  envoyeLe?: string | null;
  devise?: string;
  tauxChange?: number;
  client: { id: string; nom: string; email?: string | null; adresse?: string | null; ville?: string | null; ice?: string | null; if_fiscal?: string | null; telephone?: string | null };
  paiements?: Paiement[];
  lignes?: LigneDB[];
}

// ─── Mappings ─────────────────────────────────────────────────────────────────

const STATUT_LABEL: Record<string, string> = {
  BROUILLON:           "Brouillon",
  ENVOYEE:             "Envoyée",
  EN_ATTENTE:          "En attente",
  PARTIELLEMENT_PAYEE: "Partiel",
  PAYEE:               "Payée",
  EN_RETARD:           "En retard",
  ANNULEE:             "Annulée",
};

const STATUS_CHIPS: Chip[] = [
  { value: "tous", label: "Tous" },
  ...["EN_ATTENTE", "ENVOYEE", "PARTIELLEMENT_PAYEE", "PAYEE", "EN_RETARD", "ANNULEE"]
    .map(v => ({ value: v, label: STATUT_LABEL[v] })),
];

const MODE_LABEL: Record<string, string> = {
  CASH: "Espèces", VIREMENT: "Virement bancaire", CHEQUE: "Chèque", CARTE: "Carte bancaire", MOBILE: "Mobile",
};
const MODE_DB: Record<string, string> = {
  "Espèces": "CASH", "Virement bancaire": "VIREMENT", "Chèque": "CHEQUE", "Carte bancaire": "CARTE", "Mobile": "MOBILE",
};
const MODES_PAIEMENT = Object.keys(MODE_DB);

// ─── Helpers paiements ────────────────────────────────────────────────────────

const pctPaye = (f: Facture) => {
  const t = Number(f.total), p = Number(f.montantPaye);
  return t > 0 ? Math.min(100, Math.round((p / t) * 100)) : 0;
};
const restant = (f: Facture) => Math.max(0, Number(f.total) - Number(f.montantPaye));

function ProgressPaiement({ facture }: { facture: Facture }) {
  const pct = pctPaye(facture);
  const color = pct >= 100 ? "bg-success" : pct > 0 ? "bg-primary" : "bg-muted-foreground/20";
  return (
    <div className="w-full">
      <div className="flex justify-between text-[10px] text-muted-foreground mb-0.5">
        <span className="font-mono tabular-nums">{fmt(facture.montantPaye)} MAD</span>
        <span>{pct}%</span>
      </div>
      <div className="h-1.5 w-full bg-muted rounded-full overflow-hidden">
        <div className={`h-full rounded-full transition-all ${color}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

// ─── Dialog gestion des paiements ────────────────────────────────────────────

function PaiementsDialog({ factureId, open, onClose }: {
  factureId: string;
  open: boolean;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const todayS = () => new Date().toISOString().slice(0, 10);

  const { data: facture, isLoading } = useQuery<Facture>({
    queryKey: ["facture", factureId],
    queryFn: () => apiGet(`/api/factures/${factureId}`),
    enabled: open,
  });

  const [newPay, setNewPay] = useState({ date: todayS(), montant: 0, mode: "Virement bancaire", reference: "", notes: "" });
  const [showForm, setShowForm] = useState(false);

  const paiements: Paiement[] = facture?.paiements ?? [];
  const reste = facture ? restant(facture) : 0;
  const pct   = facture ? pctPaye(facture) : 0;

  const ajouterPaiement = async () => {
    if (newPay.montant <= 0 || !facture) return;
    const res = await apiFetch(`/api/factures/${factureId}/paiements`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        montant:   newPay.montant,
        mode:      MODE_DB[newPay.mode] ?? "VIREMENT",
        date:      isoDate(newPay.date),
        reference: newPay.reference || undefined,
        notes:     newPay.notes     || undefined,
      }),
    });
    if (!res.ok) { toast.error("Erreur lors de l'enregistrement"); return; }
    toast.success("Paiement enregistré");
    queryClient.invalidateQueries({ queryKey: ["facture", factureId] });
    queryClient.invalidateQueries({ queryKey: ["factures"] });
    queryClient.invalidateQueries({ queryKey: ["factures-stats"] });
    setNewPay({ date: todayS(), montant: 0, mode: "Virement bancaire", reference: "", notes: "" });
    setShowForm(false);
  };

  if (!open) return null;

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Banknote size={18} className="text-primary" />
            Paiements — {facture?.numero ?? "…"}
          </DialogTitle>
        </DialogHeader>

        {isLoading ? (
          <div className="py-8 text-center text-muted-foreground text-sm">Chargement…</div>
        ) : facture ? (
          <>
            <div className="rounded-lg border bg-muted/30 p-4 space-y-3">
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="rounded-md bg-card border p-3">
                  <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1">Total facture</p>
                  <p className="font-bold text-base font-mono tabular-nums">{fmt(facture.total)} <span className="text-xs font-normal text-muted-foreground">MAD</span></p>
                </div>
                <div className="rounded-md bg-success/10 border border-success/30 p-3">
                  <p className="text-[10px] text-success uppercase tracking-wider mb-1">Déjà réglé</p>
                  <p className="font-bold text-base text-success font-mono tabular-nums">{fmt(facture.montantPaye)} <span className="text-xs font-normal">MAD</span></p>
                </div>
                <div className={`rounded-md border p-3 ${reste > 0 ? "bg-warning/10 border-warning/30" : "bg-success/10 border-success/30"}`}>
                  <p className={`text-[10px] uppercase tracking-wider mb-1 ${reste > 0 ? "text-warning" : "text-success"}`}>Reste à payer</p>
                  <p className={`font-bold text-base font-mono tabular-nums ${reste > 0 ? "text-warning" : "text-success"}`}>{fmt(reste)} <span className="text-xs font-normal">MAD</span></p>
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs text-muted-foreground mb-1">
                  <span>Progression du règlement</span>
                  <span className="font-semibold">{pct}% payé</span>
                </div>
                <div className="h-3 w-full bg-muted rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${pct >= 100 ? "bg-success" : pct > 0 ? "bg-primary" : "bg-muted-foreground/20"}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>

              <div className="flex items-center justify-between">
                <StatusBadge status={facture.statut} />
                {reste > 0 && (
                  <Button type="button" size="sm" variant="outline" className="h-7 text-xs gap-1"
                    onClick={() => { setNewPay(p => ({ ...p, montant: reste })); setShowForm(true); }}>
                    <CheckCircle size={12} /> Règlement total ({fmt(reste)} MAD)
                  </Button>
                )}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase text-muted-foreground tracking-wider">Historique des paiements</p>
              {paiements.length === 0 ? (
                <div className="text-center text-muted-foreground text-sm py-6 rounded-lg border-2 border-dashed">
                  Aucun paiement enregistré
                </div>
              ) : (
                <div className="space-y-2">
                  {paiements.map((p, i) => (
                    <div key={p.id} className="flex items-start gap-3 rounded-lg border bg-card p-3">
                      <div className="w-7 h-7 rounded-full bg-accent text-accent-foreground flex items-center justify-center text-xs font-bold shrink-0">{i + 1}</div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-sm font-mono tabular-nums">{fmt(p.montant)} MAD</span>
                          <span className="text-xs text-muted-foreground">{p.date?.slice(0, 10)}</span>
                        </div>
                        <div className="flex items-center gap-2 mt-0.5 text-xs text-muted-foreground">
                          <span className="bg-muted px-1.5 py-0.5 rounded">{MODE_LABEL[p.mode] ?? p.mode}</span>
                          {p.reference && <span>Réf: {p.reference}</span>}
                        </div>
                        {p.notes && <p className="text-xs text-muted-foreground mt-1 italic">{p.notes}</p>}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {reste > 0 && (
              <>
                <Separator />
                <div className="space-y-3">
                  <button
                    type="button"
                    onClick={() => setShowForm(v => !v)}
                    className="flex items-center gap-2 text-sm font-semibold text-primary hover:opacity-80"
                  >
                    {showForm ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                    {showForm ? "Masquer le formulaire" : "+ Enregistrer un paiement"}
                  </button>

                  {showForm && (
                    <div className="rounded-lg border bg-muted/20 p-4 space-y-3">
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                          <Label>Date du paiement *</Label>
                          <Input type="date" value={newPay.date} onChange={e => setNewPay(p => ({ ...p, date: e.target.value }))} />
                        </div>
                        <div className="space-y-1.5">
                          <Label>Montant (MAD) *</Label>
                          <div className="relative">
                            <Input
                              type="number" min={0.01} max={reste} step={0.01}
                              value={newPay.montant || ""}
                              onChange={e => setNewPay(p => ({ ...p, montant: +e.target.value }))}
                              placeholder={`Max : ${fmt(reste)}`}
                            />
                            <button
                              type="button"
                              onClick={() => setNewPay(p => ({ ...p, montant: reste }))}
                              className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-primary hover:opacity-80 font-medium"
                            >MAX</button>
                          </div>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                          <Label>Mode de paiement *</Label>
                          <Select value={newPay.mode} onValueChange={v => setNewPay(p => ({ ...p, mode: v }))}>
                            <SelectTrigger><SelectValue /></SelectTrigger>
                            <SelectContent>{MODES_PAIEMENT.map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}</SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-1.5">
                          <Label>Référence (chèque, virement…)</Label>
                          <Input value={newPay.reference} onChange={e => setNewPay(p => ({ ...p, reference: e.target.value }))} placeholder="N° chèque / virement" />
                        </div>
                      </div>
                      <div className="space-y-1.5">
                        <Label>Notes</Label>
                        <Textarea value={newPay.notes} onChange={e => setNewPay(p => ({ ...p, notes: e.target.value }))} rows={2} placeholder="Acompte, solde, remarque…" />
                      </div>
                      <div className="flex justify-end gap-2">
                        <Button type="button" variant="outline" size="sm" onClick={() => setShowForm(false)}>Annuler</Button>
                        <Button type="button" size="sm" onClick={ajouterPaiement} disabled={newPay.montant <= 0} className="gap-1">
                          <Plus size={14} /> Enregistrer le paiement
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}

            {pct >= 100 && (
              <div className="flex items-center gap-2 rounded-lg bg-success/10 border border-success/30 px-4 py-3 text-sm text-success">
                <CheckCircle size={16} />
                <span className="font-semibold">Facture entièrement réglée</span>
              </div>
            )}
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

// ─── Téléchargement PDF / Export CSV ──────────────────────────────────────────

async function downloadPdf(id: string, numero: string) {
  const res = await apiFetch(`/api/factures/${id}/pdf`);
  if (!res.ok) { return; }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `Facture-${numero}.pdf`;
  a.click();
  URL.revokeObjectURL(url);
}

function exportCSV(data: Facture[]) {
  const rows = [
    ["Numéro", "Client", "Objet", "Total TTC", "Réglé", "Statut", "Date", "Échéance"],
    ...data.map(f => [
      f.numero, f.client.nom, f.objet ?? "", fmt(f.total), fmt(f.montantPaye),
      STATUT_LABEL[f.statut] ?? f.statut, f.date?.slice(0, 10) ?? "", f.echeance?.slice(0, 10) ?? "",
    ]),
  ];
  const csv = rows.map(r => r.map(v => `"${v}"`).join(";")).join("\n");
  const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = "factures.csv"; a.click();
  URL.revokeObjectURL(url);
}

// ─── Page principale ──────────────────────────────────────────────────────────

const STATUTS_FORM = ["EN_ATTENTE", "ENVOYEE", "EN_RETARD", "ANNULEE"];
const today   = () => new Date().toISOString().slice(0, 10);
const inDays  = (d: number) => new Date(Date.now() + d * 86400000).toISOString().slice(0, 10);
const isoDate = (d?: string) => d ? `${d}T00:00:00.000Z` : undefined;

const ligneDbToLigne = (l: LigneDB, i: number): Ligne => ({
  id: i + 1,
  typeItem: "Produit",
  produitId: l.produitId ?? null,
  ref: "",
  designation: l.designation,
  description: l.description ?? "",
  quantite: Number(l.quantite),
  unite: l.unite ?? "pcs",
  prixUnitaire: Number(l.prixUnitaire),
  remise: Number(l.remise ?? 0),
  tva: Number(l.tva),
});

const emptyForm = () => ({
  clientId: "", client: "", objet: "",
  lignes: [newLigne("Service")] as Ligne[],
  date: today(), echeance: inDays(30), statut: "EN_ATTENTE", notes: "",
  devise: "MAD", tauxChange: 1,
});

export default function FacturationPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const fromCmd = location.state as { fromCommande?: string; client?: string; clientId?: string; objet?: string; lignes?: Ligne[]; montantTTC?: number } | null;
  const queryClient = useQueryClient();
  const confirm = useConfirm();

  const invalidateFactures = () => {
    queryClient.invalidateQueries({ queryKey: ["factures"] });
    queryClient.invalidateQueries({ queryKey: ["factures-stats"] });
  };

  const envoyerFacture = async (id: string, numero: string) => {
    const res = await apiFetch(`/api/factures/${id}/envoyer`, { method: "POST", body: "{}" });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) { toast.error(body.error ?? "Échec de l'envoi"); return; }
    toast.success(`Facture ${numero} envoyée par email`);
    invalidateFactures();
  };

  const whatsappFacture = async (id: string, numero: string) => {
    const res = await apiFetch(`/api/factures/${id}/whatsapp`, { method: "POST", body: "{}" });
    const body = await res.json().catch(() => ({}));
    if (res.ok) { toast.success(`Facture ${numero} envoyée par WhatsApp`); invalidateFactures(); return; }
    // WhatsApp non configuré → repli sur un lien wa.me pré-rempli
    const lien = await apiFetch(`/api/factures/${id}/whatsapp-lien`);
    const lb = await lien.json().catch(() => ({}));
    if (lien.ok && lb.lien) { window.open(lb.lien, "_blank", "noopener"); return; }
    toast.error(body.error ?? lb.error ?? "Échec de l'envoi WhatsApp");
  };

  const emettreAvoir = async (id: string, numero: string) => {
    const motif = window.prompt(`Émettre un avoir total pour la facture ${numero} ?\n\nMotif (facultatif) :`, "");
    if (motif === null) return;
    const res = await apiFetch(`/api/factures/${id}/avoir`, {
      method: "POST",
      body: JSON.stringify(motif ? { motif } : {}),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) { toast.error(body.error ?? "Impossible d'émettre l'avoir"); return; }
    toast.success(`Avoir ${body.numero} émis — stock restitué, dû imputé`);
    invalidateFactures();
    queryClient.invalidateQueries({ queryKey: ["avoirs"] });
  };

  const deleteFac = async (id: string, numero: string) => {
    const ok = await confirm({
      title: `Supprimer la facture ${numero} ?`,
      description: "Cette action est définitive.",
      confirmText: "Supprimer",
      destructive: true,
    });
    if (!ok) return;
    const res = await apiFetch(`/api/factures/${id}`, { method: "DELETE" });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      toast.error(body.error ?? "Impossible de supprimer cette facture");
      return;
    }
    toast.success("Facture supprimée");
    invalidateFactures();
  };

  const [view, setView] = useState<"list" | "form">(() =>
    searchParams.get("new") === "1" ? "form" : "list"
  );
  const [editingId, setEditingId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [filterStatut, setFilterStatut] = useState("tous");
  const [page, setPage] = useState(1);

  // Debounce de la recherche → requête serveur
  useEffect(() => {
    const id = setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => clearTimeout(id);
  }, [search]);
  // Toute nouvelle recherche / filtre repart page 1
  useEffect(() => { setPage(1); }, [debouncedSearch, filterStatut]);

  useEffect(() => {
    const preClientId = searchParams.get("clientId");
    if (preClientId) {
      setView("form");
      apiGet<{ id: string; nom: string }>(`/api/clients/${preClientId}`)
        .then(c => setForm(f => ({ ...f, clientId: c.id, client: c.nom })))
        .catch(() => {});
    }
    if (searchParams.get("new")) setView("form");
    if (preClientId || searchParams.get("new")) setSearchParams({}, { replace: true });
    if (fromCmd?.fromCommande) window.history.replaceState({}, "");
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const [form, setForm] = useState(() => {
    if (fromCmd?.fromCommande) {
      return {
        ...emptyForm(),
        clientId: fromCmd.clientId ?? "",
        client:   fromCmd.client   ?? "",
        objet:    fromCmd.objet    ?? "",
        lignes:   fromCmd.lignes?.length ? fromCmd.lignes : [newLigne("Service")],
        notes:    `Issu de la commande ${fromCmd.fromCommande}`,
      };
    }
    return emptyForm();
  });

  const [apercuForm, setApercuForm]           = useState(false);
  const [apercuTarget, setApercuTarget]       = useState<Facture | null>(null);
  const [paiementsTarget, setPaiementsTarget] = useState<string | null>(null);

  const LIMIT = 20;
  const { data: result, isLoading, error, refetch } = useQuery<{ data: Facture[]; total: number; pages: number }>({
    queryKey: ["factures", page, debouncedSearch, filterStatut],
    queryFn: () => {
      const p = new URLSearchParams({ page: String(page), limit: String(LIMIT) });
      if (debouncedSearch) p.set("search", debouncedSearch);
      if (filterStatut !== "tous") p.set("statut", filterStatut);
      return apiGet(`/api/factures?${p}`);
    },
    placeholderData: (prev) => prev,
  });

  const { data: stats } = useQuery<{ totalFacture: number; totalRegle: number; totalEnAttente: number; countRetard: number }>({
    queryKey: ["factures-stats"],
    queryFn: () => apiGet("/api/factures/stats"),
  });

  const { data: company } = useQuery<{ tauxDevises?: { code: string; taux: number }[] }>({
    queryKey: ["company"],
    queryFn: () => apiGet("/api/company"),
    staleTime: 5 * 60_000,
  });
  const devises = company?.tauxDevises ?? [];

  const factures: Facture[] = result?.data ?? [];

  const goList = () => { setView("list"); setEditingId(null); setForm(emptyForm()); };
  const openCreate = () => { setEditingId(null); setForm(emptyForm()); setView("form"); };

  const openEdit = (f: Facture) => {
    setEditingId(f.id);
    setForm({
      clientId: f.client.id,
      client:   f.client.nom,
      objet:    f.objet ?? "",
      lignes:   (f.lignes ?? []).length > 0 ? f.lignes!.map(ligneDbToLigne) : [newLigne("Produit")],
      date:     f.date?.slice(0, 10)     ?? today(),
      echeance: f.echeance?.slice(0, 10) ?? inDays(30),
      statut:   f.statut,
      notes:    f.notes ?? "",
    });
    setView("form");
  };

  const openApercu = async (f: Facture) => {
    try {
      const full = await apiGet<Facture>(`/api/factures/${f.id}`);
      setApercuTarget(full);
    } catch {
      setApercuTarget(f);
    }
  };

  const isFormValid =
    !!form.clientId &&
    form.lignes.length > 0 &&
    form.lignes.every(l => l.designation.trim() !== "" && l.quantite > 0 && l.prixUnitaire > 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.clientId) { toast.error("Veuillez sélectionner un client"); return; }
    if (form.lignes.length === 0) { toast.error("Ajoutez au moins une ligne"); return; }
    for (const l of form.lignes) {
      if (!l.designation.trim()) { toast.error("La désignation de chaque ligne est obligatoire"); return; }
      if (l.quantite <= 0)       { toast.error("La quantité doit être supérieure à 0"); return; }
      if (l.prixUnitaire <= 0)   { toast.error("Le prix unitaire doit être supérieur à 0"); return; }
    }

    const payload = {
      clientId: form.clientId,
      objet:    form.objet || undefined,
      date:     isoDate(form.date),
      echeance: form.echeance ? isoDate(form.echeance) : undefined,
      statut:   form.statut,
      notes:    form.notes || undefined,
      devise:     form.devise,
      tauxChange: form.devise !== "MAD" ? Number(form.tauxChange) || 1 : 1,
      lignes:   form.lignes.map((l, i) => ({
        ordre:        i,
        designation:  l.designation,
        description:  l.description || undefined,
        quantite:     l.quantite,
        unite:        l.unite,
        prixUnitaire: l.prixUnitaire,
        remise:       l.remise,
        tva:          l.tva,
        produitId:    l.produitId ?? null,
      })),
    };

    const res = editingId
      ? await apiFetch(`/api/factures/${editingId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ statut: payload.statut, notes: payload.notes }),
        })
      : await apiFetch("/api/factures", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });

    if (!res.ok) { toast.error("Erreur lors de la sauvegarde"); return; }
    toast.success(editingId ? "Facture mise à jour" : "Facture créée");
    invalidateFactures();
    goList();
  };

  // KPIs — agrégats serveur, indépendants de la pagination
  const totalFacture   = stats?.totalFacture   ?? 0;
  const totalRegle     = stats?.totalRegle     ?? 0;
  const totalEnAttente = stats?.totalEnAttente ?? 0;
  const countRetard    = stats?.countRetard    ?? 0;

  // Le filtrage/recherche est fait côté serveur : on affiche la page telle quelle.
  const filtered = factures;

  // ── Vue formulaire ────────────────────────────────────────────────────────────
  if (view === "form") {
    return (
      <div>
        <ContentHead
          title={editingId ? `Modifier la facture` : "Nouvelle facture"}
          subtitle={form.client || undefined}
          back={
            <button onClick={goList} className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors">
              <ArrowLeft size={13} /> Factures
            </button>
          }
        >
          <Button type="button" variant="outline" className="gap-1.5" onClick={() => setApercuForm(true)}>
            <Eye size={15} /> Aperçu
          </Button>
          <Button type="submit" form="facture-form" className="gap-1.5" disabled={!isFormValid}>
            <Check size={15} /> {editingId ? "Enregistrer" : "Créer la facture"}
          </Button>
        </ContentHead>

        <form id="facture-form" onSubmit={handleSubmit}
          className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-3.5 items-start">
          <div className="flex flex-col gap-3.5">
            {editingId && (
              <div className="rounded-lg border border-warning/40 bg-warning/10 px-4 py-2.5 text-xs text-warning">
                Modification d'une facture existante : <strong>seuls le statut et les notes</strong> sont enregistrés.
                Le client, l'objet, les dates et les lignes ne sont pas modifiables après émission
                (créez un avoir ou une nouvelle facture pour corriger un montant).
              </div>
            )}

            <div className="rounded-lg border bg-card p-4 shadow-card space-y-3">
              <h3 className="text-sm font-semibold text-foreground">Informations du document</h3>
              <div className="space-y-1.5">
                <Label htmlFor="objet">Objet *</Label>
                <Input id="objet" value={form.objet} disabled={!!editingId} onChange={e => setForm(f => ({ ...f, objet: e.target.value }))} required placeholder="Objet de la facture" />
              </div>
              {!editingId && devises.length > 0 && (
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label>Devise</Label>
                    <Select value={form.devise} onValueChange={(v) => setForm(f => ({ ...f, devise: v, tauxChange: v === "MAD" ? 1 : (devises.find(d => d.code === v)?.taux ?? f.tauxChange) }))}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="MAD">MAD — dirham</SelectItem>
                        {devises.map(d => <SelectItem key={d.code} value={d.code}>{d.code}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  {form.devise !== "MAD" && (
                    <div className="space-y-1.5">
                      <Label>Taux — 1 {form.devise} = ? MAD</Label>
                      <Input type="number" step="0.0001" value={form.tauxChange}
                        onChange={e => setForm(f => ({ ...f, tauxChange: Number(e.target.value) }))} />
                    </div>
                  )}
                </div>
              )}
              {!editingId && form.devise !== "MAD" && (
                <p className="text-xs text-muted-foreground">
                  Les prix des lignes sont saisis en {form.devise} ; convertis et stockés en MAD au taux ci-dessus.
                </p>
              )}
              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <Label>Date d'émission</Label>
                  <Input type="date" value={form.date} disabled={!!editingId} onChange={e => setForm(f => ({ ...f, date: e.target.value }))} />
                </div>
                <div className="space-y-1.5">
                  <Label>Date d'échéance</Label>
                  <Input type="date" value={form.echeance} disabled={!!editingId} onChange={e => setForm(f => ({ ...f, echeance: e.target.value }))} />
                </div>
                <div className="space-y-1.5">
                  <Label>Statut</Label>
                  {(() => {
                    const paidFacture = editingId ? factures.find(f => f.id === editingId) : undefined;
                    if (paidFacture && Number(paidFacture.montantPaye) > 0) {
                      return (
                        <div>
                          <StatusBadge status={paidFacture.statut} />
                          <p className="text-[11px] text-muted-foreground mt-1">Statut dérivé du règlement — non modifiable.</p>
                        </div>
                      );
                    }
                    return (
                      <Select value={form.statut} onValueChange={v => setForm(f => ({ ...f, statut: v }))}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {STATUTS_FORM.map(s => <SelectItem key={s} value={s}>{STATUT_LABEL[s] ?? s}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    );
                  })()}
                </div>
              </div>
            </div>

            <div className="rounded-lg border bg-card p-4 shadow-card space-y-2">
              <h3 className="text-sm font-semibold text-foreground">Client</h3>
              {editingId ? (
                <p className="text-sm font-medium text-foreground">{form.client || "—"}</p>
              ) : (
                <>
                  <ClientSelector
                    value={form.client}
                    onChange={nom => setForm(f => ({ ...f, client: nom }))}
                    onSelect={({ id, nom }) => setForm(f => ({ ...f, clientId: id, client: nom }))}
                  />
                  <input type="text" value={form.clientId} onChange={() => {}} required className="sr-only" tabIndex={-1} />
                </>
              )}
            </div>

            {editingId ? (
              <div className="rounded-lg border bg-card shadow-card overflow-hidden">
                <div className="px-4 py-3 border-b">
                  <h3 className="text-sm font-semibold text-foreground">Lignes <span className="font-normal text-muted-foreground">(lecture seule)</span></h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Désignation</th><th>Qté</th><th>PU HT</th><th>Rem.</th><th>TVA</th>
                        <th className="text-right">Total HT</th>
                      </tr>
                    </thead>
                    <tbody>
                      {form.lignes.map(l => (
                        <tr key={l.id}>
                          <td>{l.designation}{l.description && <span className="block text-xs text-muted-foreground">{l.description}</span>}</td>
                          <td>{l.quantite} {l.unite}</td>
                          <td className="font-mono tabular-nums">{fmt(l.prixUnitaire)}</td>
                          <td>{l.remise > 0 ? `-${l.remise}%` : "—"}</td>
                          <td>{l.tva}%</td>
                          <td className="text-right font-mono tabular-nums">{fmt(l.quantite * l.prixUnitaire * (1 - l.remise / 100))}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <DocLinesEditor lignes={form.lignes} onChange={lignes => setForm(f => ({ ...f, lignes }))} />
            )}

            <div className="rounded-lg border bg-card p-4 shadow-card space-y-1.5">
              <h3 className="text-sm font-semibold text-foreground">Notes / conditions de paiement</h3>
              <Textarea value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} rows={2}
                placeholder="Conditions de règlement, RIB bancaire, pénalités de retard…" />
            </div>

            {editingId && <FichiersJointes entityType="Facture" entityId={editingId} />}

            <div className="flex justify-between items-center">
              <Button type="button" variant="outline" onClick={goList}>Annuler</Button>
              <Button type="submit" disabled={!isFormValid}>{editingId ? "Enregistrer les modifications" : "Créer la facture"}</Button>
            </div>
          </div>

          <div className="lg:sticky lg:top-4">
            <DocTotalsPanel
              lignes={form.lignes}
              montantPaye={editingId ? factures.find(f => f.id === editingId)?.montantPaye : undefined}
            />
          </div>
        </form>

        <DocumentA4 open={apercuForm} onClose={() => setApercuForm(false)}
          header={{
            type: "facture",
            numero: editingId ?? "FAC-NOUVELLE",
            date: form.date, echeance: form.echeance, statut: form.statut,
            notes: form.notes || undefined,
            devise: form.devise, tauxChange: form.tauxChange,
          }}
          party={{ nom: form.client }}
          lignes={form.lignes} />
      </div>
    );
  }

  // ── Vue liste ─────────────────────────────────────────────────────────────────
  return (
    <div>
      <ContentHead title="Facturation" subtitle={`${filtered.length} facture${filtered.length > 1 ? "s" : ""}`}>
        <Button size="sm" variant="outline" className="gap-1.5" onClick={() => exportCSV(factures)} disabled={factures.length === 0}>
          <Download size={13} /> Exporter
        </Button>
        <Button size="sm" className="gap-1.5" onClick={openCreate}>
          <Plus size={13} /> Nouvelle facture
        </Button>
      </ContentHead>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard title="Total facturé"     value={`${(totalFacture   / 1000).toFixed(0)}K MAD`} icon={<CreditCard  size={20} />} />
        <StatCard title="Encaissé"          value={`${(totalRegle     / 1000).toFixed(0)}K MAD`} icon={<CheckCircle size={20} />} />
        <StatCard title="Reste à encaisser" value={`${(totalEnAttente / 1000).toFixed(0)}K MAD`} icon={<Clock       size={20} />} />
        <StatCard title="En retard" value={`${countRetard}`}
          change={countRetard > 0 ? "Relance nécessaire" : "Aucun impayé"}
          changeType={countRetard > 0 ? "down" : "up"}
          icon={<AlertCircle size={20} />} />
      </div>

      {isLoading ? (
        <div className="rounded-lg border bg-card shadow-card"><PageLoader rows={5} columns={6} /></div>
      ) : error ? (
        <ErrorState message={(error as Error).message} onRetry={refetch} />
      ) : factures.length === 0 && !debouncedSearch && filterStatut === "tous" && page === 1 ? (
        <EmptyState
          module="factures"
          title="Aucune facture"
          description="Créez votre première facture client pour commencer le suivi."
          actionLabel="Nouvelle facture"
          onAction={openCreate}
        />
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
                  <th>Réf.</th><th>Client</th>
                  <th className="text-right">Montant TTC</th>
                  <th>Échéance</th><th>Règlement</th><th>Statut</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 && (
                  <tr><td colSpan={7} className="text-center text-muted-foreground py-8">
                    Aucune facture ne correspond à ces critères.
                  </td></tr>
                )}
                {filtered.map(f => (
                  <tr key={f.id}>
                    <td className="font-mono font-semibold text-foreground">{f.numero}</td>
                    <td>
                      <p className="font-medium text-sm">{f.client.nom}</p>
                      {f.objet && <p className="text-xs text-muted-foreground truncate max-w-[140px]">{f.objet}</p>}
                    </td>
                    <td className="text-right font-mono tabular-nums font-semibold">{fmt(Number(f.total))} MAD</td>
                    <td className="text-muted-foreground text-sm">{f.echeance?.slice(0, 10) ?? "—"}</td>
                    <td className="min-w-[140px]"><ProgressPaiement facture={f} /></td>
                    <td><StatusBadge status={f.statut} /></td>
                    <td>
                      <div className="flex items-center justify-end gap-1">
                        <button onClick={() => setPaiementsTarget(f.id)} className="p-1.5 rounded hover:bg-accent text-primary hover:text-accent-foreground transition-colors" title="Gérer les paiements">
                          <Banknote size={14} />
                        </button>
                        <button onClick={() => openApercu(f)} className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors" title="Aperçu">
                          <Eye size={14} />
                        </button>
                        <button onClick={() => downloadPdf(f.id, f.numero)} className="p-1.5 rounded hover:bg-accent text-muted-foreground hover:text-accent-foreground transition-colors" title="Télécharger PDF">
                          <FileDown size={14} />
                        </button>
                        {f.statut !== "ANNULEE" && (
                          <button onClick={() => envoyerFacture(f.id, f.numero)}
                            className="p-1.5 rounded hover:bg-info/10 text-muted-foreground hover:text-info transition-colors"
                            title={f.envoyeLe ? `Renvoyer par email (envoyée le ${f.envoyeLe.slice(0, 10)})` : "Envoyer par email"}>
                            <Send size={14} />
                          </button>
                        )}
                        {f.statut !== "ANNULEE" && (
                          <button onClick={() => whatsappFacture(f.id, f.numero)}
                            className="p-1.5 rounded hover:bg-success/10 text-muted-foreground hover:text-success transition-colors"
                            title="Envoyer par WhatsApp">
                            <MessageCircle size={14} />
                          </button>
                        )}
                        <button onClick={() => openEdit(f)} className="p-1.5 rounded hover:bg-primary/10 text-muted-foreground hover:text-primary transition-colors" title="Modifier">
                          <Pencil size={14} />
                        </button>
                        {f.statut !== "BROUILLON" && f.statut !== "ANNULEE" && (
                          <button onClick={() => emettreAvoir(f.id, f.numero)} className="p-1.5 rounded hover:bg-warning/10 text-muted-foreground hover:text-warning transition-colors" title="Émettre un avoir">
                            <FileMinus size={14} />
                          </button>
                        )}
                        {f.statut !== "PAYEE" && f.statut !== "PARTIELLEMENT_PAYEE" && (
                          <button onClick={() => deleteFac(f.id, f.numero)} className="p-1.5 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors" title="Supprimer">
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination
            page={result?.page ?? page}
            pages={result?.pages ?? 1}
            total={result?.total}
            onPage={setPage}
          />
        </div>
      )}

      {apercuTarget && (
        <DocumentA4
          open={!!apercuTarget}
          onClose={() => setApercuTarget(null)}
          header={{
            type: "facture",
            numero: apercuTarget.numero,
            date: apercuTarget.date,
            echeance: apercuTarget.echeance,
            statut: apercuTarget.statut,
            notes: apercuTarget.notes ?? undefined,
            devise: apercuTarget.devise, tauxChange: apercuTarget.tauxChange,
          }}
          party={{
            nom: apercuTarget.client.nom,
            adresse: apercuTarget.client.adresse,
            ville: apercuTarget.client.ville,
            ice: apercuTarget.client.ice,
            if_fiscal: apercuTarget.client.if_fiscal,
            telephone: apercuTarget.client.telephone,
          }}
          lignes={(apercuTarget.lignes ?? []).map(ligneDbToLigne)}
        />
      )}

      {paiementsTarget && (
        <PaiementsDialog
          factureId={paiementsTarget}
          open={!!paiementsTarget}
          onClose={() => setPaiementsTarget(null)}
        />
      )}
    </div>
  );
}
