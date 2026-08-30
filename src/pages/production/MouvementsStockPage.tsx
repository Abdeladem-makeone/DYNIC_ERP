import { useState, useEffect, useCallback } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowDownCircle, ArrowUpCircle, ArrowLeftRight, SlidersHorizontal,
  ClipboardList, Search, X, RefreshCw, ChevronLeft, ChevronRight,
  Filter, Package,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { PageLoader } from "@/components/PageLoader";
import { StockPreview } from "@/components/stock/StockPreview";
import { apiGet, apiPost } from "@/lib/api";
import { toast } from "@/components/ui/sonner";

// ═════════════════════════════════════════════════════════════════════════════
// TYPES
// ═════════════════════════════════════════════════════════════════════════════

type ActionType = "entree" | "sortie" | "transfert" | "ajustement" | null;

interface ProduitOption {
  id: string;
  reference: string;
  nom: string;
  unite: string;
  stockActuel: number;
  stockMin: number;
  emplacement: string | null;
}

interface Mouvement {
  id: string;
  numero: string | null;
  typeMvt: string | null;
  sens: string | null;
  quantite: number;
  stockAvant: number | null;
  stockApres: number | null;
  raison: string | null;
  notes: string | null;
  emplacementSource: string | null;
  emplacementDest: string | null;
  prixUnitaire: number | null;
  valeurTotal: number | null;
  createdAt: string;
  produit: { id: string; nom: string; reference: string; categorie: string | null; unite: string } | null;
  createdBy: { nom: string; prenom: string | null } | null;
}

interface KpiData {
  entrees:           { count: number; quantite: number; valeur: number };
  sorties:           { count: number; quantite: number };
  ajustements:       number;
  inventaireEnCours: { id: string; numero: string; dateDebut: string; _count: { lignes: number } } | null;
  produitsEnAlerte:  number;
}

// ═════════════════════════════════════════════════════════════════════════════
// HELPERS
// ═════════════════════════════════════════════════════════════════════════════

const TYPE_LABELS: Record<string, string> = {
  ENTREE_RECEPTION:   "Réception",
  ENTREE_MANUELLE:    "Entrée manuelle",
  ENTREE_INITIALE:    "Stock initial",
  SORTIE_OF:          "Sortie OF",
  SORTIE_MANUELLE:    "Sortie manuelle",
  TRANSFERT:          "Transfert",
  AJUSTEMENT:         "Ajustement",
  INVENTAIRE:         "Inventaire",
  RETOUR_CLIENT:      "Retour client",
  RETOUR_FOURNISSEUR: "Retour fourn.",
};

const SENS_COLORS: Record<string, string> = {
  ENTREE: "bg-emerald-100 text-emerald-800",
  SORTIE: "bg-red-100 text-red-800",
  NEUTRE: "bg-gray-100 text-gray-600",
};

function fmt(n: number) {
  return n.toLocaleString("fr-MA", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function fmtDate(d: string) {
  return new Date(d).toLocaleString("fr-MA", {
    day: "2-digit", month: "2-digit", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  });
}

// ═════════════════════════════════════════════════════════════════════════════
// SOUS-COMPOSANTS — Formulaires
// ═════════════════════════════════════════════════════════════════════════════

interface FormPanelProps {
  produits: ProduitOption[];
  initialProduitId?: string;
  onClose: () => void;
  onSuccess: () => void;
}

// ── Entrée ────────────────────────────────────────────────────────────────────

function FormEntree({ produits, initialProduitId = "", onClose, onSuccess }: FormPanelProps) {
  const [produitId, setProduitId] = useState(initialProduitId);
  const [quantite, setQuantite]   = useState("");
  const [prixUnit, setPrixUnit]   = useState("");
  const [raison, setRaison]       = useState("");
  const [notes, setNotes]         = useState("");
  const [loading, setLoading]     = useState(false);

  const produit = produits.find(p => p.id === produitId);
  const qte = parseFloat(quantite) || 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!produitId || qte <= 0 || !raison) return;
    setLoading(true);
    try {
      await apiPost("/api/stock/entree", {
        produitId, quantite: qte,
        prixUnitaire: prixUnit ? parseFloat(prixUnit) : undefined,
        raison, notes: notes || undefined,
      });
      toast.success("Entrée enregistrée");
      onSuccess();
    } catch (err: any) {
      toast.error(err.message ?? "Erreur lors de l'entrée");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <Label>Produit / matière <span className="text-red-500">*</span></Label>
        <Select value={produitId} onValueChange={setProduitId}>
          <SelectTrigger><SelectValue placeholder="Sélectionner..." /></SelectTrigger>
          <SelectContent>
            {produits.map(p => (
              <SelectItem key={p.id} value={p.id}>
                {p.reference} — {p.nom}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label>Quantité <span className="text-red-500">*</span></Label>
          <Input type="number" min={0} step="any" value={quantite}
            onChange={e => setQuantite(e.target.value)} placeholder="0" />
        </div>
        <div className="space-y-1.5">
          <Label>Unité</Label>
          <Input value={produit?.unite ?? "—"} readOnly className="bg-muted" />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label>Prix unitaire (DH)</Label>
        <Input type="number" min={0} step="0.01" value={prixUnit}
          onChange={e => setPrixUnit(e.target.value)} placeholder="Pour recalcul CMUP" />
      </div>
      <div className="space-y-1.5">
        <Label>Raison <span className="text-red-500">*</span></Label>
        <Select value={raison} onValueChange={setRaison}>
          <SelectTrigger><SelectValue placeholder="Sélectionner..." /></SelectTrigger>
          <SelectContent>
            <SelectItem value="Achat direct">Achat direct</SelectItem>
            <SelectItem value="Retour client">Retour client</SelectItem>
            <SelectItem value="Don reçu">Don reçu</SelectItem>
            <SelectItem value="Correction stock">Correction stock</SelectItem>
            <SelectItem value="Autre">Autre</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1.5">
        <Label>Notes</Label>
        <Textarea value={notes} onChange={e => setNotes(e.target.value)} rows={2} placeholder="Optionnel..." />
      </div>
      {produit && qte > 0 && (
        <StockPreview
          stockAvant={produit.stockActuel} quantite={qte} sens="ENTREE"
          unite={produit.unite} stockMin={produit.stockMin}
        />
      )}
      <Button type="submit" disabled={!produitId || qte <= 0 || !raison || loading} className="w-full">
        {loading ? "Enregistrement..." : "Valider l'entrée"}
      </Button>
    </form>
  );
}

// ── Sortie ────────────────────────────────────────────────────────────────────

function FormSortie({ produits, initialProduitId = "", onClose, onSuccess }: FormPanelProps) {
  const [produitId, setProduitId] = useState(initialProduitId);
  const [quantite, setQuantite]   = useState("");
  const [raison, setRaison]       = useState("");
  const [notes, setNotes]         = useState("");
  const [loading, setLoading]     = useState(false);

  const produit = produits.find(p => p.id === produitId);
  const qte = parseFloat(quantite) || 0;
  const stockApres = produit ? produit.stockActuel - qte : 0;
  const insuffisant = produit !== undefined && qte > 0 && stockApres < 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!produitId || qte <= 0 || !raison || insuffisant) return;
    setLoading(true);
    try {
      await apiPost("/api/stock/sortie", {
        produitId, quantite: qte, raison, notes: notes || undefined,
      });
      toast.success("Sortie enregistrée");
      onSuccess();
    } catch (err: any) {
      toast.error(err.message ?? "Erreur lors de la sortie");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <Label>Produit / matière <span className="text-red-500">*</span></Label>
        <Select value={produitId} onValueChange={setProduitId}>
          <SelectTrigger><SelectValue placeholder="Sélectionner..." /></SelectTrigger>
          <SelectContent>
            {produits.map(p => (
              <SelectItem key={p.id} value={p.id}>
                {p.reference} — {p.nom} (stock: {p.stockActuel} {p.unite})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label>Quantité <span className="text-red-500">*</span></Label>
          <Input type="number" min={0} step="any" value={quantite}
            onChange={e => setQuantite(e.target.value)} placeholder="0" />
        </div>
        <div className="space-y-1.5">
          <Label>Unité</Label>
          <Input value={produit?.unite ?? "—"} readOnly className="bg-muted" />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label>Raison <span className="text-red-500">*</span></Label>
        <Select value={raison} onValueChange={setRaison}>
          <SelectTrigger><SelectValue placeholder="Sélectionner..." /></SelectTrigger>
          <SelectContent>
            <SelectItem value="Casse / détérioration">Casse / détérioration</SelectItem>
            <SelectItem value="Perte">Perte</SelectItem>
            <SelectItem value="Don">Don</SelectItem>
            <SelectItem value="Échantillon">Échantillon</SelectItem>
            <SelectItem value="Correction stock">Correction stock</SelectItem>
            <SelectItem value="Autre">Autre</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1.5">
        <Label>Notes</Label>
        <Textarea value={notes} onChange={e => setNotes(e.target.value)} rows={2} placeholder="Optionnel..." />
      </div>
      {produit && qte > 0 && (
        <StockPreview
          stockAvant={produit.stockActuel} quantite={qte} sens="SORTIE"
          unite={produit.unite} stockMin={produit.stockMin}
        />
      )}
      <Button type="submit"
        disabled={!produitId || qte <= 0 || !raison || insuffisant || loading}
        variant={insuffisant ? "destructive" : "default"}
        className="w-full">
        {insuffisant ? "Stock insuffisant" : loading ? "Enregistrement..." : "Valider la sortie"}
      </Button>
    </form>
  );
}

// ── Transfert ─────────────────────────────────────────────────────────────────

function FormTransfert({ produits, initialProduitId = "", onClose, onSuccess }: FormPanelProps) {
  const [produitId, setProduitId] = useState(initialProduitId);
  const [quantite, setQuantite]   = useState("");
  const [source, setSource]       = useState("");
  const [dest, setDest]           = useState("");
  const [notes, setNotes]         = useState("");
  const [loading, setLoading]     = useState(false);

  const produit = produits.find(p => p.id === produitId);
  const qte = parseFloat(quantite) || 0;

  const EMPLACEMENTS = ["Principal", "Entrepôt A", "Entrepôt B", "Réserve", "Atelier", "Extérieur"];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!produitId || qte <= 0 || !source || !dest || source === dest) return;
    setLoading(true);
    try {
      await apiPost("/api/stock/transfert", {
        produitId, quantite: qte, emplacementSource: source, emplacementDest: dest,
        notes: notes || undefined,
      });
      toast.success("Transfert enregistré");
      onSuccess();
    } catch (err: any) {
      toast.error(err.message ?? "Erreur lors du transfert");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <Label>Produit <span className="text-red-500">*</span></Label>
        <Select value={produitId} onValueChange={v => { setProduitId(v); const p = produits.find(x => x.id === v); setSource(p?.emplacement ?? "Principal"); }}>
          <SelectTrigger><SelectValue placeholder="Sélectionner..." /></SelectTrigger>
          <SelectContent>
            {produits.map(p => (
              <SelectItem key={p.id} value={p.id}>{p.reference} — {p.nom}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1.5">
        <Label>Quantité <span className="text-red-500">*</span></Label>
        <Input type="number" min={0} step="any" value={quantite} onChange={e => setQuantite(e.target.value)} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label>Source <span className="text-red-500">*</span></Label>
          <Select value={source} onValueChange={setSource}>
            <SelectTrigger><SelectValue placeholder="Depuis..." /></SelectTrigger>
            <SelectContent>{EMPLACEMENTS.map(e => <SelectItem key={e} value={e}>{e}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label>Destination <span className="text-red-500">*</span></Label>
          <Select value={dest} onValueChange={setDest}>
            <SelectTrigger><SelectValue placeholder="Vers..." /></SelectTrigger>
            <SelectContent>{EMPLACEMENTS.filter(e => e !== source).map(e => <SelectItem key={e} value={e}>{e}</SelectItem>)}</SelectContent>
          </Select>
        </div>
      </div>
      {produit && qte > 0 && (
        <StockPreview stockAvant={produit.stockActuel} quantite={qte} sens="NEUTRE" unite={produit.unite} />
      )}
      <div className="text-xs text-muted-foreground bg-blue-50 rounded px-3 py-2">
        Le stock global ne change pas — seul l'emplacement est mis à jour.
      </div>
      <div className="space-y-1.5">
        <Label>Notes</Label>
        <Textarea value={notes} onChange={e => setNotes(e.target.value)} rows={2} />
      </div>
      <Button type="submit" disabled={!produitId || qte <= 0 || !source || !dest || source === dest || loading} className="w-full">
        {loading ? "Enregistrement..." : "Valider le transfert"}
      </Button>
    </form>
  );
}

// ── Ajustement ────────────────────────────────────────────────────────────────

function FormAjustement({ produits, initialProduitId = "", onClose, onSuccess }: FormPanelProps) {
  const [produitId, setProduitId] = useState(initialProduitId);
  const [stockReel, setStockReel] = useState("");
  const [raison, setRaison]       = useState("");
  const [notes, setNotes]         = useState("");
  const [loading, setLoading]     = useState(false);

  const produit = produits.find(p => p.id === produitId);
  const stockReelNum = parseFloat(stockReel);
  const ecart = produit && !isNaN(stockReelNum) ? stockReelNum - produit.stockActuel : null;
  const sens = ecart === null ? "NEUTRE" : ecart >= 0 ? "ENTREE" : "SORTIE";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!produitId || isNaN(stockReelNum) || !raison) return;
    setLoading(true);
    try {
      await apiPost("/api/stock/ajustement", {
        produitId, stockReel: stockReelNum, raison, notes: notes || undefined,
      });
      toast.success("Ajustement enregistré");
      onSuccess();
    } catch (err: any) {
      toast.error(err.message ?? "Erreur lors de l'ajustement");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <Label>Produit <span className="text-red-500">*</span></Label>
        <Select value={produitId} onValueChange={setProduitId}>
          <SelectTrigger><SelectValue placeholder="Sélectionner..." /></SelectTrigger>
          <SelectContent>
            {produits.map(p => (
              <SelectItem key={p.id} value={p.id}>
                {p.reference} — {p.nom} (actuel: {p.stockActuel} {p.unite})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1.5">
        <Label>Stock réel constaté ({produit?.unite ?? "unité"}) <span className="text-red-500">*</span></Label>
        <Input type="number" min={0} step="any" value={stockReel}
          onChange={e => setStockReel(e.target.value)}
          placeholder={produit ? `Actuel: ${produit.stockActuel}` : "Valeur absolue souhaitée"} />
        {produit && !isNaN(stockReelNum) && ecart !== null && (
          <p className={`text-xs mt-1 ${Math.abs(ecart) === 0 ? "text-muted-foreground" : ecart > 0 ? "text-emerald-700" : "text-red-700"}`}>
            Écart : {ecart >= 0 ? "+" : ""}{ecart.toLocaleString("fr-MA", { minimumFractionDigits: 2 })} {produit.unite}
          </p>
        )}
      </div>
      <div className="space-y-1.5">
        <Label>Raison <span className="text-red-500">*</span></Label>
        <Select value={raison} onValueChange={setRaison}>
          <SelectTrigger><SelectValue placeholder="Sélectionner..." /></SelectTrigger>
          <SelectContent>
            <SelectItem value="Erreur de saisie">Erreur de saisie</SelectItem>
            <SelectItem value="Comptage physique">Comptage physique</SelectItem>
            <SelectItem value="Correction système">Correction système</SelectItem>
            <SelectItem value="Dépréciation / perte">Dépréciation / perte</SelectItem>
            <SelectItem value="Autre">Autre</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1.5">
        <Label>Notes</Label>
        <Textarea value={notes} onChange={e => setNotes(e.target.value)} rows={2} placeholder="Expliquer l'ajustement..." />
      </div>
      {produit && !isNaN(stockReelNum) && ecart !== null && Math.abs(ecart) > 0 && (
        <StockPreview
          stockAvant={produit.stockActuel}
          quantite={Math.abs(ecart)}
          sens={sens as "ENTREE" | "SORTIE"}
          unite={produit.unite}
          stockMin={produit.stockMin}
        />
      )}
      {produit && !isNaN(stockReelNum) && ecart === 0 && (
        <div className="text-xs text-muted-foreground bg-muted/40 rounded px-3 py-2">
          Aucun écart — le stock est déjà correct.
        </div>
      )}
      <Button type="submit" disabled={!produitId || isNaN(stockReelNum) || !raison || loading} className="w-full">
        {loading ? "Enregistrement..." : "Valider l'ajustement"}
      </Button>
    </form>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
// PAGE PRINCIPALE
// ═════════════════════════════════════════════════════════════════════════════

export default function MouvementsStockPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const [action, setAction]         = useState<ActionType>(null);
  const [panelProduitId, setPanelProduitId] = useState<string>("");
  const [page, setPage]             = useState(1);
  const [search, setSearch]         = useState("");
  const [filterType, setFilterType] = useState("tous");
  const [filterSens, setFilterSens] = useState("tous");

  // Lire les query params à l'arrivée (depuis InventairePage)
  useEffect(() => {
    const actionParam   = searchParams.get("action") as ActionType;
    const produitParam  = searchParams.get("produitId") ?? "";
    const produitFilter = searchParams.get("produitId") ?? "";

    if (actionParam && ["entree", "sortie", "transfert", "ajustement"].includes(actionParam)) {
      setAction(actionParam);
      setPanelProduitId(produitParam);
    }
    if (produitFilter && !actionParam) {
      // Filtrer le journal sur ce produit
      setSearch("");
    }
    // Nettoyer les params sans rechargement
    if (searchParams.toString()) setSearchParams({}, { replace: true });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Données
  const { data: kpis, isLoading: kpisLoading } = useQuery<KpiData>({
    queryKey: ["stock-kpis"],
    queryFn: () => apiGet<KpiData>("/api/stock/kpis"),
  });

  const { data: journal, isLoading: journalLoading } = useQuery<{
    items: Mouvement[]; total: number; page: number; pages: number;
  }>({
    queryKey: ["stock-mouvements", page, search, filterType, filterSens],
    queryFn: () => {
      const params = new URLSearchParams({
        page: String(page), limit: "50",
        ...(search ? { q: search } : {}),
        ...(filterType !== "tous" ? { type: filterType } : {}),
        ...(filterSens !== "tous" ? { sens: filterSens } : {}),
      });
      return apiGet(`/api/stock/mouvements?${params}`);
    },
  });

  const { data: produitsCatalogue } = useQuery<{ items: ProduitOption[] }>({
    queryKey: ["stock-produits-catalogue"],
    queryFn: () => apiGet<{ items: ProduitOption[] }>("/api/stock?limit=500"),
    staleTime: 60_000,
  });

  const produits = (produitsCatalogue?.items ?? []) as ProduitOption[];

  const handleSuccess = useCallback(() => {
    setAction(null);
    setPanelProduitId("");
    queryClient.invalidateQueries({ queryKey: ["stock-kpis"] });
    queryClient.invalidateQueries({ queryKey: ["stock-mouvements"] });
    queryClient.invalidateQueries({ queryKey: ["stock-produits-catalogue"] });
  }, [queryClient]);

  const mouvements = journal?.items ?? [];
  const total = journal?.total ?? 0;
  const pages = journal?.pages ?? 1;

  return (
    <div className="flex h-full">
      {/* ── Contenu principal ─────────────────────────────────────────────── */}
      <div className={`flex-1 overflow-auto transition-all duration-200 ${action ? "mr-[420px]" : ""}`}>
        <div className="p-6 space-y-6">
          {/* Header */}
          <div className="flex items-start justify-between">
            <div>
              <h1 className="text-2xl font-bold">Stock & Mouvements</h1>
              <p className="text-sm text-muted-foreground mt-1">
                Journal immuable de tous les mouvements de stock
              </p>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => navigate("/stock/inventaire")}>
                <ClipboardList className="w-4 h-4 mr-1" />
                Inventaire physique
              </Button>
            </div>
          </div>

          {/* KPIs */}
          {kpisLoading ? (
            <div className="grid grid-cols-4 gap-4">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="h-24 rounded-xl bg-muted animate-pulse" />
              ))}
            </div>
          ) : kpis ? (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="rounded-xl border bg-card p-4">
                <p className="text-xs text-muted-foreground">Entrées (30j)</p>
                <p className="text-2xl font-bold text-emerald-600 mt-1">{kpis.entrees.count}</p>
                <p className="text-xs text-muted-foreground">{fmt(kpis.entrees.valeur)} DH valorisé</p>
              </div>
              <div className="rounded-xl border bg-card p-4">
                <p className="text-xs text-muted-foreground">Sorties (30j)</p>
                <p className="text-2xl font-bold text-red-600 mt-1">{kpis.sorties.count}</p>
                <p className="text-xs text-muted-foreground">{kpis.sorties.quantite.toLocaleString("fr-MA")} unités</p>
              </div>
              <div className="rounded-xl border bg-card p-4">
                <p className="text-xs text-muted-foreground">Ajustements (30j)</p>
                <p className="text-2xl font-bold text-amber-600 mt-1">{kpis.ajustements}</p>
                <p className="text-xs text-muted-foreground">corrections de stock</p>
              </div>
              <div className={`rounded-xl border p-4 ${kpis.produitsEnAlerte > 0 ? "bg-red-50 border-red-200" : "bg-card"}`}>
                <p className="text-xs text-muted-foreground">Produits en alerte</p>
                <p className={`text-2xl font-bold mt-1 ${kpis.produitsEnAlerte > 0 ? "text-red-700" : "text-muted-foreground"}`}>
                  {kpis.produitsEnAlerte}
                </p>
                {kpis.inventaireEnCours && (
                  <p className="text-xs text-blue-600 mt-0.5">
                    Inv. en cours: {kpis.inventaireEnCours.numero}
                  </p>
                )}
              </div>
            </div>
          ) : null}

          {/* Actions rapides */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              { type: "entree" as ActionType, label: "Entrée", icon: ArrowDownCircle, color: "text-emerald-600", bg: "hover:bg-emerald-50" },
              { type: "sortie" as ActionType, label: "Sortie", icon: ArrowUpCircle, color: "text-red-600", bg: "hover:bg-red-50" },
              { type: "transfert" as ActionType, label: "Transfert", icon: ArrowLeftRight, color: "text-blue-600", bg: "hover:bg-blue-50" },
              { type: "ajustement" as ActionType, label: "Ajustement", icon: SlidersHorizontal, color: "text-amber-600", bg: "hover:bg-amber-50" },
            ].map(({ type, label, icon: Icon, color, bg }) => (
              <button
                key={type}
                onClick={() => { setPanelProduitId(""); setAction(action === type ? null : type); }}
                className={`flex flex-col items-center gap-2 p-4 rounded-xl border bg-card transition-colors ${bg} ${action === type ? "ring-2 ring-offset-1 ring-current" : ""}`}
              >
                <Icon className={`w-6 h-6 ${color}`} />
                <span className="text-sm font-medium">{label}</span>
              </button>
            ))}
          </div>

          {/* Filtres journal */}
          <div className="flex flex-wrap gap-3 items-center">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                className="pl-9"
                placeholder="Rechercher numéro, produit, raison..."
                value={search}
                onChange={e => { setSearch(e.target.value); setPage(1); }}
              />
              {search && (
                <button onClick={() => { setSearch(""); setPage(1); }} className="absolute right-3 top-1/2 -translate-y-1/2">
                  <X className="w-4 h-4 text-muted-foreground" />
                </button>
              )}
            </div>
            <Select value={filterSens} onValueChange={v => { setFilterSens(v); setPage(1); }}>
              <SelectTrigger className="w-36"><SelectValue placeholder="Sens" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="tous">Tous les sens</SelectItem>
                <SelectItem value="ENTREE">Entrées</SelectItem>
                <SelectItem value="SORTIE">Sorties</SelectItem>
                <SelectItem value="NEUTRE">Neutres</SelectItem>
              </SelectContent>
            </Select>
            <Select value={filterType} onValueChange={v => { setFilterType(v); setPage(1); }}>
              <SelectTrigger className="w-44"><SelectValue placeholder="Type" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="tous">Tous les types</SelectItem>
                {Object.entries(TYPE_LABELS).map(([k, v]) => (
                  <SelectItem key={k} value={k}>{v}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button variant="ghost" size="icon" onClick={() => {
              queryClient.invalidateQueries({ queryKey: ["stock-mouvements"] });
            }}>
              <RefreshCw className="w-4 h-4" />
            </Button>
          </div>

          {/* Journal */}
          <div className="rounded-xl border overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 border-b">
                  <tr>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">N°</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">Produit</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">Type</th>
                    <th className="text-right px-4 py-3 font-medium text-muted-foreground">Quantité</th>
                    <th className="text-right px-4 py-3 font-medium text-muted-foreground hidden md:table-cell">Avant</th>
                    <th className="text-right px-4 py-3 font-medium text-muted-foreground hidden md:table-cell">Après</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground hidden lg:table-cell">Raison</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground hidden lg:table-cell">Par</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {journalLoading ? (
                    [...Array(8)].map((_, i) => (
                      <tr key={i}>
                        {[...Array(9)].map((_, j) => (
                          <td key={j} className="px-4 py-3">
                            <div className="h-4 bg-muted rounded animate-pulse" />
                          </td>
                        ))}
                      </tr>
                    ))
                  ) : mouvements.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="px-4 py-16 text-center text-muted-foreground">
                        <Package className="w-10 h-10 mx-auto mb-3 opacity-30" />
                        <p>Aucun mouvement trouvé</p>
                        <p className="text-xs mt-1">Utilisez les raccourcis ci-dessus pour créer votre premier mouvement</p>
                      </td>
                    </tr>
                  ) : mouvements.map(mvt => (
                    <tr key={mvt.id} className="hover:bg-muted/30 transition-colors">
                      <td className="px-4 py-3 font-mono text-xs text-muted-foreground whitespace-nowrap">
                        {mvt.numero ?? "—"}
                      </td>
                      <td className="px-4 py-3">
                        {mvt.produit ? (
                          <div>
                            <p className="font-medium leading-tight">{mvt.produit.nom}</p>
                            <p className="text-xs text-muted-foreground">{mvt.produit.reference}</p>
                          </div>
                        ) : <span className="text-muted-foreground">—</span>}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-col gap-1">
                          {mvt.sens && (
                            <Badge variant="secondary" className={`text-[10px] px-1.5 py-0 ${SENS_COLORS[mvt.sens] ?? ""}`}>
                              {mvt.sens}
                            </Badge>
                          )}
                          <span className="text-xs text-muted-foreground">
                            {mvt.typeMvt ? (TYPE_LABELS[mvt.typeMvt] ?? mvt.typeMvt) : mvt.typeMvt}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-semibold whitespace-nowrap">
                        <span className={mvt.sens === "ENTREE" ? "text-emerald-700" : mvt.sens === "SORTIE" ? "text-red-700" : ""}>
                          {mvt.sens === "ENTREE" ? "+" : mvt.sens === "SORTIE" ? "−" : ""}
                          {fmt(Number(mvt.quantite))} {mvt.produit?.unite ?? ""}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right text-muted-foreground hidden md:table-cell">
                        {mvt.stockAvant != null ? fmt(Number(mvt.stockAvant)) : "—"}
                      </td>
                      <td className="px-4 py-3 text-right hidden md:table-cell">
                        {mvt.stockApres != null ? fmt(Number(mvt.stockApres)) : "—"}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground text-xs hidden lg:table-cell max-w-[160px] truncate">
                        {mvt.raison ?? "—"}
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground hidden lg:table-cell">
                        {mvt.createdBy ? `${mvt.createdBy.prenom ?? ""} ${mvt.createdBy.nom}`.trim() : "—"}
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">
                        {fmtDate(mvt.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {pages > 1 && (
              <div className="flex items-center justify-between px-4 py-3 border-t bg-muted/20">
                <p className="text-xs text-muted-foreground">
                  {total} mouvement{total > 1 ? "s" : ""}
                </p>
                <div className="flex items-center gap-2">
                  <Button size="icon" variant="outline" className="h-8 w-8"
                    disabled={page <= 1} onClick={() => setPage(p => p - 1)}>
                    <ChevronLeft className="w-4 h-4" />
                  </Button>
                  <span className="text-xs">{page} / {pages}</span>
                  <Button size="icon" variant="outline" className="h-8 w-8"
                    disabled={page >= pages} onClick={() => setPage(p => p + 1)}>
                    <ChevronRight className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            )}
          </div>

          {/* Note immuabilité */}
          <p className="text-xs text-muted-foreground text-center">
            Les mouvements de stock sont immuables. Pour corriger une erreur, créez un mouvement inverse.
          </p>
        </div>
      </div>

      {/* ── Panel latéral formulaire ──────────────────────────────────────── */}
      {action && (
        <div className="fixed right-0 top-0 h-full w-[420px] bg-background border-l shadow-xl z-40 flex flex-col">
          <div className="flex items-center justify-between px-5 py-4 border-b">
            <div className="flex items-center gap-2">
              {action === "entree"     && <ArrowDownCircle className="w-5 h-5 text-emerald-600" />}
              {action === "sortie"     && <ArrowUpCircle className="w-5 h-5 text-red-600" />}
              {action === "transfert"  && <ArrowLeftRight className="w-5 h-5 text-blue-600" />}
              {action === "ajustement" && <SlidersHorizontal className="w-5 h-5 text-amber-600" />}
              <h2 className="font-semibold capitalize">
                {action === "entree" ? "Entrée de stock"
                  : action === "sortie" ? "Sortie de stock"
                  : action === "transfert" ? "Transfert"
                  : "Ajustement de stock"}
              </h2>
            </div>
            <button onClick={() => setAction(null)} className="p-1 rounded hover:bg-muted">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-5">
            {action === "entree"     && <FormEntree     key={panelProduitId} produits={produits} initialProduitId={panelProduitId} onClose={() => setAction(null)} onSuccess={handleSuccess} />}
            {action === "sortie"     && <FormSortie     key={panelProduitId} produits={produits} initialProduitId={panelProduitId} onClose={() => setAction(null)} onSuccess={handleSuccess} />}
            {action === "transfert"  && <FormTransfert  key={panelProduitId} produits={produits} initialProduitId={panelProduitId} onClose={() => setAction(null)} onSuccess={handleSuccess} />}
            {action === "ajustement" && <FormAjustement key={panelProduitId} produits={produits} initialProduitId={panelProduitId} onClose={() => setAction(null)} onSuccess={handleSuccess} />}
          </div>
        </div>
      )}
    </div>
  );
}
