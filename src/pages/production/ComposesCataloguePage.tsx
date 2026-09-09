import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Box, Plus, Search, X, ChevronRight, AlertTriangle,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { apiGet } from "@/lib/api";
import { PageLoader } from "@/components/PageLoader";
import { ErrorState } from "@/components/ErrorState";
import { EmptyState } from "@/components/EmptyState";

// ─── Types ────────────────────────────────────────────────────────────────────

interface Compose {
  id: string;
  reference: string;
  nom: string;
  categorie: string | null;
  unite: string;
  prix: number;
  cout: number | null;
  stockActuel: number;
  stockMin: number;
  actif: boolean;
  imageUrl: string | null;
}

function fmt(n: number) {
  return new Intl.NumberFormat("fr-MA", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function ComposesCataloguePage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");

  const { data, isLoading, error } = useQuery<{ items: Compose[]; total: number }>({
    queryKey: ["composes"],
    queryFn: () => apiGet<{ items: Compose[]; total: number }>("/api/produits?type=COMPOSE&limit=500"),
  });

  if (isLoading) return <PageLoader />;
  if (error) return (
    <ErrorState
      message="Impossible de charger les produits composés."
      onRetry={() => queryClient.invalidateQueries({ queryKey: ["composes"] })}
    />
  );

  const items = data?.items ?? [];
  const alertes = items.filter(i => i.stockMin > 0 && i.stockActuel <= i.stockMin);

  const filtered = items.filter(i => {
    if (!search) return true;
    const q = search.toLowerCase();
    return i.nom.toLowerCase().includes(q) || i.reference.toLowerCase().includes(q);
  });

  return (
    <div>
      {/* Header */}
      <div className="module-header">
        <div>
          <h1 className="module-title">Produits composés</h1>
          <p className="text-xs text-muted-foreground">{items.length} composé{items.length !== 1 ? "s" : ""}</p>
        </div>
        <Button size="sm" className="gap-1.5 h-8"
          onClick={() => navigate("/stock/produits/new")}>
          <Plus size={14} /> Nouveau composé
        </Button>
      </div>

      {/* Alertes stock */}
      {alertes.length > 0 && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-3 mb-4 flex items-center gap-2">
          <AlertTriangle size={15} className="text-red-500 shrink-0" />
          <p className="text-sm text-red-700">
            <span className="font-semibold">{alertes.length}</span> composé{alertes.length > 1 ? "s" : ""} en alerte de stock
          </p>
        </div>
      )}

      {/* KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
        <div className="bg-card border rounded-xl p-4">
          <p className="text-xs text-muted-foreground">Total composés</p>
          <p className="text-xl font-bold">{items.length}</p>
        </div>
        <div className="bg-card border rounded-xl p-4">
          <p className="text-xs text-muted-foreground">En alerte</p>
          <p className={`text-xl font-bold ${alertes.length > 0 ? "text-red-600" : "text-emerald-600"}`}>{alertes.length}</p>
        </div>
        <div className="bg-card border rounded-xl p-4">
          <p className="text-xs text-muted-foreground">Valeur stock</p>
          <p className="text-xl font-bold">
            {fmt(items.reduce((s, i) => s + i.stockActuel * i.prix, 0))} <span className="text-xs font-normal text-muted-foreground">DH</span>
          </p>
        </div>
        <div className="bg-card border rounded-xl p-4">
          <p className="text-xs text-muted-foreground">Actifs</p>
          <p className="text-xl font-bold">{items.filter(i => i.actif).length}</p>
        </div>
      </div>

      {/* Filtres */}
      <div className="flex items-center gap-2 mb-4">
        <div className="relative flex-1 max-w-xs">
          <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Réf., désignation…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-8 h-8 text-sm"
          />
        </div>
        {search && (
          <button
            onClick={() => setSearch("")}
            className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1"
          >
            <X size={12} /> Réinitialiser
          </button>
        )}
        <span className="text-xs text-muted-foreground ml-auto">
          {filtered.length} résultat{filtered.length !== 1 ? "s" : ""}
        </span>
      </div>

      {/* Liste */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={Box}
          title="Aucun produit composé"
          description={search ? "Aucun résultat pour cette recherche." : "Créez votre premier produit composé (BOM + gamme)."}
          action={!search ? { label: "Nouveau composé", onClick: () => navigate("/stock/produits/new") } : undefined}
        />
      ) : (
        <div className="bg-card rounded-xl border">
          <table className="data-table">
            <thead>
              <tr>
                <th>Réf.</th>
                <th>Désignation</th>
                <th>Catégorie</th>
                <th>Prix vente</th>
                <th>Coût de revient</th>
                <th>Stock</th>
                <th>Statut</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(c => {
                const enAlerte = c.stockMin > 0 && c.stockActuel <= c.stockMin;
                const marge = c.cout && c.cout > 0 ? ((c.prix - c.cout) / c.prix) * 100 : null;
                return (
                  <tr
                    key={c.id}
                    className="cursor-pointer hover:bg-muted/30"
                    onClick={() => navigate(`/stock/composes/${c.id}`)}
                  >
                    <td className="font-mono text-xs font-medium">{c.reference}</td>
                    <td>
                      <p className="font-medium">{c.nom}</p>
                      {marge !== null && (
                        <p className="text-xs text-muted-foreground">Marge : {fmt(marge)}%</p>
                      )}
                    </td>
                    <td>
                      {c.categorie ? (
                        <span className="badge-primary text-xs">{c.categorie}</span>
                      ) : "—"}
                    </td>
                    <td className="font-medium">{fmt(c.prix)} DH</td>
                    <td className="text-muted-foreground">{c.cout ? `${fmt(c.cout)} DH` : "—"}</td>
                    <td>
                      <span className={`font-bold text-sm ${enAlerte ? "text-red-600" : ""}`}>
                        {c.stockActuel} <span className="text-xs font-normal text-muted-foreground">{c.unite}</span>
                      </span>
                    </td>
                    <td>
                      <span className={c.actif ? "badge-success" : "badge-destructive"}>
                        {c.actif ? "Actif" : "Inactif"}
                      </span>
                    </td>
                    <td>
                      <ChevronRight size={15} className="text-muted-foreground" />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
