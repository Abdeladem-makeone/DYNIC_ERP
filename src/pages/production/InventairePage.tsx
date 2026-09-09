import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Package, AlertTriangle, ArrowUpDown, Warehouse,
  TrendingUp, TrendingDown, Search, X, History, ExternalLink,
  ArrowDownCircle, ArrowUpCircle, SlidersHorizontal, ClipboardList,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { apiGet } from "@/lib/api";
import { fmt } from "@/data/catalogue";
import { PageLoader } from "@/components/PageLoader";
import { ErrorState } from "@/components/ErrorState";

// ─── Types ────────────────────────────────────────────────────────────────────

interface StockLocation {
  quantite: number;
  emplacement: string | null;
}

interface StockItem {
  id: string;
  nom: string;
  reference: string;
  unite: string;
  prix: number;
  categorie: string | null;
  stockMin: number;
  stockTotal: number;
  enAlerte: boolean;
  stocks: StockLocation[];
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function InventairePage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [search, setSearch]               = useState("");
  const [filterStatut, setFilterStatut]   = useState("tous");
  const [filterCategorie, setFilterCategorie] = useState("tous");

  const { data, isLoading, error } = useQuery<{ items: StockItem[] }>({
    queryKey: ["stock"],
    queryFn: () => apiGet<{ items: StockItem[] }>("/api/stock?limit=500"),
  });

  if (isLoading) return <PageLoader />;
  if (error) return (
    <ErrorState
      message="Impossible de charger le stock."
      onRetry={() => queryClient.invalidateQueries({ queryKey: ["stock"] })}
    />
  );

  const items = data?.items ?? [];
  const alertes = items.filter(i => i.enAlerte);
  const categories = [...new Set(items.map(i => i.categorie).filter(Boolean))] as string[];
  const stockTotalSum = items.reduce((acc, i) => acc + i.stockTotal, 0);

  const filtered = items.filter(i => {
    const q = search.toLowerCase();
    if (q && !i.nom.toLowerCase().includes(q) && !i.reference.toLowerCase().includes(q)) return false;
    if (filterStatut === "Alerte" && !i.enAlerte) return false;
    if (filterStatut === "OK" && i.enAlerte) return false;
    if (filterCategorie !== "tous" && i.categorie !== filterCategorie) return false;
    return true;
  });

  // Navigation vers le journal des mouvements avec action + produit pré-sélectionnés
  const goMvt = (action: string, produitId?: string) => {
    const params = new URLSearchParams({ action });
    if (produitId) params.set("produitId", produitId);
    navigate(`/stock/mouvements?${params}`);
  };

  return (
    <div>
      {/* Header */}
      <div className="module-header">
        <h1 className="module-title">Stock</h1>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" className="gap-1.5 h-8"
            onClick={() => navigate("/stock/inventaire")}>
            <ClipboardList size={13} /> Inventaire physique
          </Button>
          <Button size="sm" variant="outline" className="gap-1.5 h-8"
            onClick={() => navigate("/stock/mouvements")}>
            <History size={13} /> Journal
          </Button>
          <Button size="sm" className="gap-1.5 h-8"
            onClick={() => goMvt("entree")}>
            <ArrowDownCircle size={14} /> Entrée stock
          </Button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
        <div className="bg-card border rounded-xl p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-500/10 flex items-center justify-center">
            <Package size={18} className="text-blue-600" />
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Références</p>
            <p className="text-lg font-bold">{items.length}</p>
          </div>
        </div>
        <div className="bg-card border rounded-xl p-4 flex items-center gap-3">
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${alertes.length > 0 ? "bg-red-500/10" : "bg-emerald-500/10"}`}>
            <AlertTriangle size={18} className={alertes.length > 0 ? "text-red-500" : "text-emerald-500"} />
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Alertes</p>
            <p className={`text-lg font-bold ${alertes.length > 0 ? "text-red-600" : "text-emerald-600"}`}>
              {alertes.length}
            </p>
          </div>
        </div>
        <div className="bg-card border rounded-xl p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-purple-500/10 flex items-center justify-center">
            <ArrowUpDown size={18} className="text-purple-600" />
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Stock total</p>
            <p className="text-lg font-bold">{fmt(stockTotalSum)} unités</p>
          </div>
        </div>
        <div className="bg-card border rounded-xl p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 flex items-center justify-center">
            <Warehouse size={18} className="text-amber-600" />
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Mise à jour</p>
            <p className="text-sm font-bold">{new Date().toLocaleDateString("fr-MA")}</p>
          </div>
        </div>
      </div>

      {/* Alertes */}
      {alertes.length > 0 && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 mb-5">
          <div className="flex items-center gap-2 mb-3">
            <AlertTriangle size={16} className="text-red-500" />
            <p className="text-sm font-semibold text-red-700">
              {alertes.length} article{alertes.length > 1 ? "s" : ""} en rupture imminente
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {alertes.map(a => (
              <div key={a.id} className="flex items-center gap-1">
                <button
                  onClick={() => goMvt("entree", a.id)}
                  className="text-xs bg-red-100 text-red-700 px-2.5 py-1 rounded-lg hover:bg-red-200 transition-colors"
                >
                  {a.nom} — {a.stockTotal}/{a.stockMin} {a.unite}
                </button>
                <button
                  onClick={() => navigate("/achats/reappro")}
                  className="text-xs bg-amber-100 text-amber-700 px-2 py-1 rounded-lg hover:bg-amber-200 transition-colors font-medium"
                >
                  Réappro →
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Filtres */}
      <div className="flex items-center gap-2 mb-4 flex-wrap">
        <div className="relative flex-1 min-w-[180px] max-w-xs">
          <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Réf., désignation…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-8 h-8 text-sm"
          />
        </div>
        <Select value={filterCategorie} onValueChange={setFilterCategorie}>
          <SelectTrigger className="h-8 w-44 text-sm"><SelectValue placeholder="Catégorie" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="tous">Toutes catégories</SelectItem>
            {categories.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={filterStatut} onValueChange={setFilterStatut}>
          <SelectTrigger className="h-8 w-32 text-sm"><SelectValue placeholder="Statut" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="tous">Tous</SelectItem>
            <SelectItem value="OK">OK</SelectItem>
            <SelectItem value="Alerte">Alerte</SelectItem>
          </SelectContent>
        </Select>
        {(search || filterStatut !== "tous" || filterCategorie !== "tous") && (
          <button
            onClick={() => { setSearch(""); setFilterStatut("tous"); setFilterCategorie("tous"); }}
            className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1"
          >
            <X size={12} /> Réinitialiser
          </button>
        )}
        <span className="text-xs text-muted-foreground ml-auto">
          {filtered.length} article{filtered.length !== 1 ? "s" : ""}
        </span>
      </div>

      {/* Table */}
      <div className="bg-card rounded-xl border">
        <table className="data-table">
          <thead>
            <tr>
              <th>Réf.</th>
              <th>Désignation</th>
              <th>Catégorie</th>
              <th>Quantité</th>
              <th>Seuil min.</th>
              <th>Emplacement</th>
              <th>Statut</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 && (
              <tr>
                <td colSpan={8} className="text-center text-muted-foreground py-8 text-sm">
                  Aucun article trouvé.
                </td>
              </tr>
            )}
            {filtered.map(s => {
              const threshold = s.stockMin > 0 ? s.stockMin * 3 : 1;
              const pct = Math.min(100, (s.stockTotal / threshold) * 100);
              const emplacement = s.stocks.map(st => st.emplacement).filter(Boolean).join(", ") || "—";

              return (
                <tr key={s.id}>
                  <td className="font-mono text-xs font-medium">{s.reference}</td>
                  <td>
                    <p className="font-medium">{s.nom}</p>
                  </td>
                  <td>
                    <span className="badge-primary text-xs">{s.categorie ?? "—"}</span>
                  </td>
                  <td>
                    <div className="space-y-1">
                      <span className={`font-bold text-sm ${s.enAlerte ? "text-red-600" : ""}`}>
                        {s.stockTotal}{" "}
                        <span className="text-xs font-normal text-muted-foreground">{s.unite}</span>
                      </span>
                      <div className="h-1 w-20 bg-muted rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${s.enAlerte ? "bg-red-500" : "bg-emerald-500"}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </td>
                  <td className="text-sm text-muted-foreground">
                    {s.stockMin > 0 ? `${s.stockMin} ${s.unite}` : "—"}
                  </td>
                  <td className="text-xs text-muted-foreground">{emplacement}</td>
                  <td>
                    <span className={s.enAlerte ? "badge-destructive" : "badge-success"}>
                      {s.enAlerte ? "⚠ Alerte" : "✓ OK"}
                    </span>
                  </td>
                  <td>
                    <div className="flex items-center gap-0.5">
                      <button
                        onClick={() => goMvt("entree", s.id)}
                        title="Entrée stock"
                        className="p-1.5 rounded hover:bg-emerald-50 text-muted-foreground hover:text-emerald-600 transition-colors"
                      >
                        <TrendingUp size={14} />
                      </button>
                      <button
                        onClick={() => goMvt("sortie", s.id)}
                        title="Sortie stock"
                        className="p-1.5 rounded hover:bg-red-50 text-muted-foreground hover:text-red-600 transition-colors"
                      >
                        <TrendingDown size={14} />
                      </button>
                      <button
                        onClick={() => goMvt("ajustement", s.id)}
                        title="Ajuster stock"
                        className="p-1.5 rounded hover:bg-amber-50 text-muted-foreground hover:text-amber-600 transition-colors"
                      >
                        <SlidersHorizontal size={14} />
                      </button>
                      <button
                        onClick={() => navigate(`/stock/mouvements?produitId=${s.id}`)}
                        title="Voir les mouvements"
                        className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                      >
                        <History size={14} />
                      </button>
                      <button
                        onClick={() => navigate("/stock/produits")}
                        title="Fiche produit"
                        className="p-1.5 rounded hover:bg-primary/10 text-muted-foreground hover:text-primary transition-colors"
                      >
                        <ExternalLink size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
