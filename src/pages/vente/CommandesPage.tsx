import { useState, useEffect } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import {
  Eye, Pencil, ArrowLeft, Receipt, Truck, XCircle,
  Download, Search, X, ShoppingCart, CheckCircle, Clock, Package, Ban, Trash2,
} from "lucide-react";
import { ClientSelector } from "@/components/forms/ClientSelector";
import { LignesEditor, TotauxBloc } from "@/components/forms/LignesEditor";
import { ApercuDocument } from "@/components/forms/ApercuDocument";
import { Ligne, newLigne, calcTotaux, fmt, ligneHT } from "@/data/catalogue";
import { PageLoader } from "@/components/PageLoader";
import { EmptyState, EmptyRow } from "@/components/EmptyState";
import { ErrorState } from "@/components/ErrorState";
import { apiGet, apiPost, apiPut, apiDelete } from "@/lib/api";
import { toast } from "@/components/ui/sonner";

// ─── Types ────────────────────────────────────────────────────────────────────

interface CommandeAPI {
  id: string;
  numero: string;
  client: { id: string; nom: string };
  objet: string | null;
  date: string;
  livraison: string | null;
  statut: string;
  total: number;
  notes: string | null;
  lignes?: LigneAPI[];
  devis?: { numero: string } | null;
  factures?: { id: string; numero: string }[];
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

function statutLabel(s: string) { return DB_TO_STATUT[s] ?? s; }

const STATUT_FLOW: { id: string; icon: React.ElementType; color: string }[] = [
  { id: "En attente",  icon: Clock,        color: "text-amber-500"   },
  { id: "Confirmée",   icon: CheckCircle,  color: "text-blue-500"    },
  { id: "En cours",    icon: Package,      color: "text-purple-500"  },
  { id: "Livrée",      icon: Truck,        color: "text-emerald-500" },
];

// ─── Helpers ─────────────────────────────────────────────────────────────────

const today   = () => new Date().toISOString().slice(0, 10);
const inDays  = (d: number) => new Date(Date.now() + d * 86400000).toISOString().slice(0, 10);
const isoDate = (d?: string) => d ? `${d}T00:00:00.000Z` : undefined;

const badgeStatut = (s: string) => {
  const label = statutLabel(s);
  if (label === "Livrée")    return "badge-success";
  if (label === "En cours" || label === "Confirmée") return "badge-info";
  if (label === "Annulée")   return "badge-destructive";
  return "badge-warning";
};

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
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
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
    <table className="data-table text-sm">
      <thead>
        <tr><th>Désignation</th><th>Qté</th><th>P.U. HT</th><th>Remise</th><th>TVA</th><th className="text-right">Total HT</th></tr>
      </thead>
      <tbody>
        {lignes.map(l => (
          <tr key={l.id}>
            <td>
              <p className="font-medium text-foreground">{l.designation}</p>
              {l.description && <p className="text-xs text-muted-foreground">{l.description}</p>}
            </td>
            <td>{l.quantite} {l.unite}</td>
            <td>{fmt(l.prixUnitaire)} MAD</td>
            <td>{l.remise > 0 ? `-${l.remise}%` : "—"}</td>
            <td>{l.tva}%</td>
            <td className="text-right font-medium">{fmt(ligneHT(l))} MAD</td>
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
  const [searchParams, setSearchParams] = useSearchParams();
  const [view, setView] = useState<View>(() => searchParams.get("new") === "1" ? "form" : "list");
  const [detailId, setDetailId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [filterStatut, setFilterStatut] = useState("tous");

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
    mutationFn: (id: string) => apiPost(`/api/commandes/${id}/facturer`, {}),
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
    if (filterStatut !== "tous" && statutLabel(c.statut) !== filterStatut) return false;
    return true;
  });

  // ── Vue formulaire ────────────────────────────────────────────────────────────

  if (view === "form") {
    const apercuRef = editingId ? commandes.find(c => c.id === editingId)?.numero ?? "CMD-XXX" : "CMD-NOUVEAU";
    return (
      <div>
        <div className="module-header">
          <div className="flex items-center gap-3">
            <button onClick={goList} className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors">
              <ArrowLeft size={16} /> Retour
            </button>
            <h1 className="module-title">{editingId ? "Modifier la commande" : "Nouvelle commande"}</h1>
          </div>
          <Button type="button" variant="outline" onClick={() => setApercu(true)} className="gap-1.5">
            <Eye size={15} /> Aperçu
          </Button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="bg-card rounded-xl border p-6 space-y-5">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Client *</Label>
                <ClientSelector value={clientNom} onChange={setClientNom} onSelect={c => setClientId(c.id)} />
                <input type="text" value={clientId} onChange={() => {}} required className="sr-only" tabIndex={-1} />
              </div>
              <div className="space-y-1.5">
                <Label>Objet *</Label>
                <Input value={objet} onChange={e => setObjet(e.target.value)} required placeholder="Description de la commande" />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-4">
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
            <Separator />
            <LignesEditor lignes={lignes} onChange={setLignes} />
            <TotauxBloc lignes={lignes} />
            <Separator />
            <div className="space-y-1.5">
              <Label>Notes internes</Label>
              <Textarea value={notes} onChange={e => setNotes(e.target.value)} rows={2} placeholder="Remarques, conditions particulières…" />
            </div>
            <div className="flex justify-between items-center pt-2">
              <Button type="button" variant="outline" onClick={goList}>Annuler</Button>
              <Button type="submit" disabled={createMut.isPending || updateMut.isPending}>
                {editingId ? "Enregistrer les modifications" : "Créer la commande"}
              </Button>
            </div>
          </div>
        </form>

        <ApercuDocument open={apercu} onClose={() => setApercu(false)} type="commande"
          header={{ ref: apercuRef, client: clientNom, objet, date, dateLivraison: livraison, statut, notes }}
          lignes={lignes} />
      </div>
    );
  }

  // ── Vue détail ────────────────────────────────────────────────────────────────

  if (view === "detail" && detailId) {
    const c = detailRes ?? commandes.find(x => x.id === detailId);
    if (detailLoading || !c) return <PageLoader rows={4} columns={4} />;

    const totaux = calcTotaux(detailLignes);
    const flowIdx = STATUT_FLOW.findIndex(s => s.id === statutLabel(c.statut));

    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <button onClick={goList} className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors">
              <ArrowLeft size={16} /> Commandes
            </button>
            <h1 className="text-xl font-bold text-foreground">{c.numero}</h1>
            <span className={badgeStatut(c.statut)}>{statutLabel(c.statut)}</span>
          </div>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" className="gap-1.5" onClick={() => openEdit(c)}>
              <Pencil size={13} /> Modifier
            </Button>
            {c.statut !== "ANNULEE" && c.statut !== "LIVREE" && (
              <Button size="sm" className="gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white"
                onClick={() => { statutMut.mutate({ id: c.id, s: "LIVREE" }); toast.success("Livrée"); }}>
                <Truck size={13} /> Marquer livrée
              </Button>
            )}
            {(!c.factures || c.factures.length === 0) && c.statut !== "ANNULEE" && (
              <Button size="sm" className="gap-1.5"
                onClick={() => facturerMut.mutate(c.id)} disabled={facturerMut.isPending}>
                <Receipt size={13} /> Générer facture
              </Button>
            )}
          </div>
        </div>

        {c.statut !== "ANNULEE" && (
          <div className="bg-card border rounded-xl p-4">
            <div className="flex items-center justify-between">
              {STATUT_FLOW.map((s, i) => {
                const done   = i < flowIdx;
                const active = i === flowIdx;
                const Icon   = s.icon;
                return (
                  <div key={s.id} className="flex-1 flex flex-col items-center gap-1">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center border-2 transition-colors ${
                      active ? "border-primary bg-primary/10" : done ? "border-emerald-500 bg-emerald-50" : "border-border bg-muted/30"
                    }`}>
                      <Icon size={14} className={active ? "text-primary" : done ? "text-emerald-500" : "text-muted-foreground"} />
                    </div>
                    <span className={`text-[10px] font-medium text-center ${active ? "text-primary" : done ? "text-emerald-600" : "text-muted-foreground"}`}>{s.id}</span>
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
            { label: "Livraison prev.", value: c.livraison?.slice(0, 10) ?? "—" },
            { label: "Montant TTC",    value: `${fmt(Number(c.total))} MAD` },
          ].map(i => (
            <div key={i.label} className="bg-card border rounded-lg p-3">
              <p className="text-xs text-muted-foreground mb-0.5">{i.label}</p>
              <p className="text-sm font-semibold text-foreground">{i.value}</p>
            </div>
          ))}
        </div>

        {(c.devis || (c.factures && c.factures.length > 0)) && (
          <div className="flex gap-2">
            {c.devis && (
              <button onClick={() => navigate("/vente/devis")} className="flex items-center gap-1.5 text-xs text-blue-600 hover:underline bg-blue-50 px-2.5 py-1 rounded-lg border border-blue-100">
                ← Devis {c.devis.numero}
              </button>
            )}
            {c.factures?.map(f => (
              <button key={f.id} onClick={() => navigate("/finance/facturation")} className="flex items-center gap-1.5 text-xs text-emerald-600 hover:underline bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-100">
                Facture → {f.numero}
              </button>
            ))}
          </div>
        )}

        <div className="bg-card border rounded-xl p-5 space-y-4">
          <h2 className="text-sm font-semibold text-foreground">Produits & Services</h2>
          <LignesDetail lignes={detailLignes} />
          {detailLignes.length > 0 && (
            <>
              <Separator />
              <div className="flex justify-end">
                <div className="w-64 space-y-1.5 text-sm">
                  <div className="flex justify-between text-muted-foreground">
                    <span>Sous-total HT</span><span>{fmt(totaux.ht)} MAD</span>
                  </div>
                  <div className="flex justify-between text-muted-foreground">
                    <span>TVA</span><span>{fmt(totaux.tva)} MAD</span>
                  </div>
                  <Separator />
                  <div className="flex justify-between font-bold text-foreground text-base">
                    <span>Total TTC</span><span>{fmt(totaux.ttc)} MAD</span>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>

        {c.notes && (
          <div className="bg-card border rounded-xl p-4">
            <p className="text-xs font-semibold text-muted-foreground mb-1">Notes</p>
            <p className="text-sm text-foreground">{c.notes}</p>
          </div>
        )}

        <div className="flex gap-2 flex-wrap">
          {c.statut !== "ANNULEE" && c.statut !== "LIVREE" && (
            <Button size="sm" variant="outline" className="gap-1.5 text-red-500 hover:text-red-600 hover:bg-red-50 border-red-200"
              onClick={() => { statutMut.mutate({ id: c.id, s: "ANNULEE" }); toast.error("Annulée"); goList(); }}>
              <Ban size={13} /> Annuler la commande
            </Button>
          )}
          {(c.statut === "ANNULEE" || (!c.factures?.length && c.statut !== "EN_COURS" && c.statut !== "LIVREE")) && (
            <Button size="sm" variant="outline" className="gap-1.5 text-red-600 hover:text-red-700 hover:bg-red-50 border-red-200"
              onClick={() => { if (confirm(`Supprimer la commande ${c.numero} définitivement ?`)) deleteMut.mutate(c.id); }}
              disabled={deleteMut.isPending}>
              <Trash2 size={13} /> Supprimer
            </Button>
          )}
        </div>
      </div>
    );
  }

  // ── Vue liste ─────────────────────────────────────────────────────────────────

  if (isLoading) return <PageLoader rows={5} columns={8} />;
  if (isError)   return <ErrorState onRetry={() => qc.invalidateQueries({ queryKey: ["commandes"] })} />;

  return (
    <div>
      <div className="module-header">
        <h1 className="module-title">Commandes</h1>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" className="gap-1.5 h-8" onClick={() => exportCSV(commandes)} disabled={commandes.length === 0}>
            <Download size={13} /> Exporter
          </Button>
          <Button size="sm" className="gap-1.5 h-8" onClick={openCreate}>
            <ShoppingCart size={13} /> + Nouvelle commande
          </Button>
        </div>
      </div>

      <div className="flex items-center gap-2 mb-4 flex-wrap">
        <div className="relative flex-1 min-w-[180px] max-w-xs">
          <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input placeholder="Réf., client, objet…" value={search} onChange={e => setSearch(e.target.value)} className="pl-8 h-8 text-sm" />
        </div>
        <Select value={filterStatut} onValueChange={setFilterStatut}>
          <SelectTrigger className="h-8 w-40 text-sm"><SelectValue placeholder="Statut" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="tous">Tous statuts</SelectItem>
            {STATUTS_DISPLAY.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
          </SelectContent>
        </Select>
        {(search || filterStatut !== "tous") && (
          <button onClick={() => { setSearch(""); setFilterStatut("tous"); }} className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1">
            <X size={12} /> Réinitialiser
          </button>
        )}
        <span className="text-xs text-muted-foreground ml-auto">{filtered.length} commande{filtered.length !== 1 ? "s" : ""}</span>
      </div>

      {commandes.length === 0 ? (
        <EmptyState module="commandes" title="Aucune commande" description="Créez votre première commande ou convertissez un devis." actionLabel="Nouvelle commande" onAction={openCreate} />
      ) : (
        <div className="bg-card rounded-xl border">
          <table className="data-table">
            <thead>
              <tr>
                <th>Numéro</th><th>Client</th><th>Objet</th><th>Montant TTC</th>
                <th>Statut</th><th>Date</th><th>Livraison</th><th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <EmptyRow colSpan={8} message="Aucune commande ne correspond aux filtres" />
              ) : filtered.map(c => (
                <tr key={c.id} className="cursor-pointer" onClick={() => openDetail(c)}>
                  <td className="font-medium text-primary">{c.numero}</td>
                  <td className="font-medium text-foreground">{c.client.nom}</td>
                  <td className="max-w-[140px] truncate text-muted-foreground">{c.objet ?? "—"}</td>
                  <td className="font-semibold">{fmt(Number(c.total))} MAD</td>
                  <td onClick={e => e.stopPropagation()}>
                    <span className={badgeStatut(c.statut)}>{statutLabel(c.statut)}</span>
                  </td>
                  <td className="text-muted-foreground text-sm">{c.date.slice(0, 10)}</td>
                  <td className="text-muted-foreground text-sm">{c.livraison?.slice(0, 10) ?? "—"}</td>
                  <td onClick={e => e.stopPropagation()}>
                    <div className="flex items-center gap-0.5">
                      <button onClick={() => openDetail(c)} title="Voir" className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"><Eye size={14} /></button>
                      <button onClick={() => openEdit(c)} title="Modifier" className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-primary transition-colors"><Pencil size={14} /></button>
                      {(!c.factures || c.factures.length === 0) && c.statut !== "ANNULEE" && (
                        <button onClick={() => facturerMut.mutate(c.id)} title="Générer facture" className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-primary transition-colors"><Receipt size={14} /></button>
                      )}
                      {c.statut !== "LIVREE" && c.statut !== "ANNULEE" && (
                        <button onClick={() => { statutMut.mutate({ id: c.id, s: "LIVREE" }); toast.success("Livrée"); }} title="Marquer livrée" className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-emerald-500 transition-colors"><Truck size={14} /></button>
                      )}
                      {c.statut !== "ANNULEE" && c.statut !== "LIVREE" && (
                        <button onClick={() => { statutMut.mutate({ id: c.id, s: "ANNULEE" }); toast.error("Annulée"); }} title="Annuler" className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-red-500 transition-colors"><XCircle size={14} /></button>
                      )}
                      {c.statut === "ANNULEE" && (
                        <button onClick={() => { if (confirm(`Supprimer ${c.numero} ?`)) deleteMut.mutate(c.id); }} title="Supprimer" className="p-1.5 rounded hover:bg-red-50 text-muted-foreground hover:text-red-500 transition-colors"><Trash2 size={14} /></button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
