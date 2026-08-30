import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft, Layers, Package, Truck, History,
  TrendingUp, AlertTriangle, ChevronRight, Edit2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { apiGet } from "@/lib/api";
import { PageLoader } from "@/components/PageLoader";
import { ErrorState } from "@/components/ErrorState";

// ─── Types ────────────────────────────────────────────────────────────────────

interface Fournisseur { id: string; nom: string; code: string; }

interface MatiereVariante {
  id: string;
  reference: string;
  marque: string;
  prixAchat: number;
  actif: boolean;
  fournisseur: Fournisseur | null;
  stockMatiere: { quantite: number }[];
  stockTotal?: number;
}

interface StockMatiere {
  id: string;
  quantite: number;
  emplacement: string | null;
  mouvements: { id: string; date: string; quantite: number; type: string; notes: string | null }[];
}

interface Matiere {
  id: string;
  reference: string;
  designation: string;
  matiere: string;
  unite: string;
  dimensions: string | null;
  couleur: string | null;
  finition: string | null;
  marque: string | null;
  conditionnement: string | null;
  prixAchat: number;
  prixVente: number | null;
  tva: number;
  imageUrl: string | null;
  notes: string | null;
  actif: boolean;
  stockTotal: number;
  variantes: MatiereVariante[];
  stockMatiere: StockMatiere[];
}

interface UtiliseDans {
  id: string;
  nom: string;
  reference: string;
  type: string;
  prix: number;
  stockActuel: number;
  quantiteParUnite: number;
  unite: string;
}

type Tab = "infos" | "seuils" | "fournisseurs" | "mouvements" | "utilise-dans" | "historique-prix";

const TABS: { key: Tab; label: string; icon: React.ElementType }[] = [
  { key: "infos",          label: "Informations",       icon: Layers },
  { key: "seuils",         label: "Seuils & stock",     icon: AlertTriangle },
  { key: "fournisseurs",   label: "Fournisseurs",       icon: Truck },
  { key: "mouvements",     label: "Mouvements",         icon: History },
  { key: "utilise-dans",   label: "Utilisé dans",       icon: Package },
  { key: "historique-prix",label: "Historique des prix",icon: TrendingUp },
];

function fmt(n: number | null | undefined) {
  if (n == null) return "—";
  return new Intl.NumberFormat("fr-MA", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
}

function fmtDate(d: string) {
  return new Date(d).toLocaleDateString("fr-MA", { day: "2-digit", month: "2-digit", year: "numeric" });
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function MatiereFichePage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<Tab>("infos");

  const { data: matiere, isLoading, error } = useQuery<Matiere>({
    queryKey: ["matiere", id],
    queryFn: () => apiGet<Matiere>(`/api/matieres/${id}`),
    enabled: !!id,
  });

  const { data: utilise } = useQuery<UtiliseDans[]>({
    queryKey: ["matiere-utilise-dans", id],
    queryFn: () => apiGet<UtiliseDans[]>(`/api/matieres/${id}/utilise-dans`),
    enabled: !!id && tab === "utilise-dans",
  });

  if (isLoading) return <PageLoader />;
  if (error || !matiere) return (
    <ErrorState
      message="Impossible de charger la fiche matière."
      onRetry={() => queryClient.invalidateQueries({ queryKey: ["matiere", id] })}
    />
  );

  const allMouvements = matiere.stockMatiere.flatMap(s => s.mouvements).sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
  );

  const stockMin = 0; // TODO: exposer depuis API si champ ajouté
  const enAlerte = matiere.stockTotal <= stockMin && stockMin > 0;

  return (
    <div>
      {/* Header */}
      <div className="module-header">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate("/stock/matieres")}
            className="p-1.5 rounded-lg hover:bg-muted transition-colors text-muted-foreground"
          >
            <ArrowLeft size={16} />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="module-title mb-0">{matiere.designation}</h1>
              <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${matiere.actif ? "bg-emerald-100 text-emerald-700" : "bg-muted text-muted-foreground"}`}>
                {matiere.actif ? "Actif" : "Inactif"}
              </span>
            </div>
            <p className="text-xs text-muted-foreground font-mono">{matiere.reference}</p>
          </div>
        </div>
        <Button size="sm" variant="outline" className="gap-1.5 h-8"
          onClick={() => navigate("/stock/matieres")}>
          <Edit2 size={13} /> Modifier
        </Button>
      </div>

      {/* KPI strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
        <div className="bg-card border rounded-xl p-3">
          <p className="text-xs text-muted-foreground mb-1">Stock total</p>
          <p className={`text-lg font-bold ${enAlerte ? "text-red-600" : ""}`}>
            {fmt(matiere.stockTotal)} <span className="text-xs font-normal text-muted-foreground">{matiere.unite}</span>
          </p>
        </div>
        <div className="bg-card border rounded-xl p-3">
          <p className="text-xs text-muted-foreground mb-1">Prix d'achat</p>
          <p className="text-lg font-bold">{fmt(matiere.prixAchat)} <span className="text-xs font-normal text-muted-foreground">DH</span></p>
        </div>
        <div className="bg-card border rounded-xl p-3">
          <p className="text-xs text-muted-foreground mb-1">Variantes</p>
          <p className="text-lg font-bold">{matiere.variantes.length}</p>
        </div>
        <div className="bg-card border rounded-xl p-3">
          <p className="text-xs text-muted-foreground mb-1">TVA</p>
          <p className="text-lg font-bold">{matiere.tva}%</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b mb-5 overflow-x-auto">
        {TABS.map(t => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`flex items-center gap-1.5 px-3 py-2 text-sm whitespace-nowrap border-b-2 transition-colors ${
              tab === t.key
                ? "border-primary text-primary font-medium"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            <t.icon size={13} />
            {t.label}
          </button>
        ))}
      </div>

      {/* ── Tab: Informations ── */}
      {tab === "infos" && (
        <div className="bg-card border rounded-xl p-5 grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-4">
          {[
            ["Matière", matiere.matiere],
            ["Désignation", matiere.designation],
            ["Référence", matiere.reference],
            ["Unité", matiere.unite],
            ["Dimensions", matiere.dimensions ?? "—"],
            ["Couleur", matiere.couleur ?? "—"],
            ["Finition", matiere.finition ?? "—"],
            ["Marque", matiere.marque ?? "—"],
            ["Conditionnement", matiere.conditionnement ?? "—"],
            ["Prix d'achat", `${fmt(matiere.prixAchat)} DH`],
            ["Prix de vente", matiere.prixVente ? `${fmt(matiere.prixVente)} DH` : "—"],
            ["TVA", `${matiere.tva}%`],
          ].map(([label, value]) => (
            <div key={label}>
              <p className="text-xs text-muted-foreground mb-0.5">{label}</p>
              <p className="text-sm font-medium">{value}</p>
            </div>
          ))}
          {matiere.notes && (
            <div className="sm:col-span-2">
              <p className="text-xs text-muted-foreground mb-0.5">Notes</p>
              <p className="text-sm text-muted-foreground">{matiere.notes}</p>
            </div>
          )}
        </div>
      )}

      {/* ── Tab: Seuils & stock ── */}
      {tab === "seuils" && (
        <div className="space-y-4">
          <div className="bg-card border rounded-xl p-5">
            <h3 className="font-semibold text-sm mb-4">Emplacements de stock</h3>
            {matiere.stockMatiere.length === 0 ? (
              <p className="text-sm text-muted-foreground">Aucun stock enregistré.</p>
            ) : (
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Emplacement</th>
                    <th>Quantité</th>
                    <th>Valeur</th>
                  </tr>
                </thead>
                <tbody>
                  {matiere.stockMatiere.map(s => (
                    <tr key={s.id}>
                      <td>{s.emplacement ?? "Principal"}</td>
                      <td className="font-bold">{fmt(s.quantite)} {matiere.unite}</td>
                      <td>{fmt(Number(s.quantite) * matiere.prixAchat)} DH</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
          <div className="bg-card border rounded-xl p-5 grid grid-cols-2 gap-4">
            <div>
              <p className="text-xs text-muted-foreground mb-1">Stock total</p>
              <p className="text-2xl font-bold">{fmt(matiere.stockTotal)} <span className="text-sm font-normal text-muted-foreground">{matiere.unite}</span></p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground mb-1">Valeur totale</p>
              <p className="text-2xl font-bold">{fmt(matiere.stockTotal * matiere.prixAchat)} <span className="text-sm font-normal text-muted-foreground">DH</span></p>
            </div>
          </div>
        </div>
      )}

      {/* ── Tab: Fournisseurs ── */}
      {tab === "fournisseurs" && (
        <div className="bg-card border rounded-xl">
          {matiere.variantes.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground text-sm">Aucune variante / fournisseur lié.</div>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Référence</th>
                  <th>Marque</th>
                  <th>Fournisseur</th>
                  <th>Prix d'achat</th>
                  <th>Stock</th>
                  <th>Statut</th>
                </tr>
              </thead>
              <tbody>
                {matiere.variantes.map(v => (
                  <tr key={v.id}>
                    <td className="font-mono text-xs">{v.reference}</td>
                    <td className="font-medium">{v.marque}</td>
                    <td>
                      {v.fournisseur ? (
                        <button
                          onClick={() => navigate(`/fournisseurs/${v.fournisseur!.id}`)}
                          className="text-primary hover:underline text-sm flex items-center gap-1"
                        >
                          {v.fournisseur.nom} <ChevronRight size={12} />
                        </button>
                      ) : "—"}
                    </td>
                    <td>{fmt(v.prixAchat)} DH</td>
                    <td>{fmt(v.stockMatiere.reduce((s, st) => s + Number(st.quantite), 0))} {matiere.unite}</td>
                    <td>
                      <span className={v.actif ? "badge-success" : "badge-destructive"}>
                        {v.actif ? "Actif" : "Inactif"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* ── Tab: Mouvements ── */}
      {tab === "mouvements" && (
        <div className="bg-card border rounded-xl">
          {allMouvements.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground text-sm">Aucun mouvement enregistré.</div>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Type</th>
                  <th>Quantité</th>
                  <th>Notes</th>
                </tr>
              </thead>
              <tbody>
                {allMouvements.map(m => (
                  <tr key={m.id}>
                    <td className="text-xs text-muted-foreground">{fmtDate(m.date)}</td>
                    <td>
                      <span className="badge-primary text-xs">{m.type}</span>
                    </td>
                    <td className="font-bold">{fmt(m.quantite)} {matiere.unite}</td>
                    <td className="text-xs text-muted-foreground">{m.notes ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* ── Tab: Utilisé dans ── */}
      {tab === "utilise-dans" && (
        <div className="bg-card border rounded-xl">
          {!utilise ? (
            <div className="p-8 text-center text-muted-foreground text-sm">Chargement…</div>
          ) : utilise.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground text-sm">
              Cette matière n'est utilisée dans aucun produit composé.
            </div>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Référence</th>
                  <th>Produit</th>
                  <th>Type</th>
                  <th>Qté par unité</th>
                  <th>Prix produit</th>
                  <th>Stock</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {utilise.map(p => (
                  <tr key={p.id}>
                    <td className="font-mono text-xs">{p.reference}</td>
                    <td className="font-medium">{p.nom}</td>
                    <td>
                      <span className="badge-primary text-xs">{p.type}</span>
                    </td>
                    <td>{fmt(p.quantiteParUnite)} {p.unite}</td>
                    <td>{fmt(p.prix)} DH</td>
                    <td>{fmt(p.stockActuel)}</td>
                    <td>
                      <button
                        onClick={() => navigate(`/stock/composes/${p.id}`)}
                        className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground"
                      >
                        <ChevronRight size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* ── Tab: Historique des prix ── */}
      {tab === "historique-prix" && (
        <div className="space-y-3">
          <div className="bg-card border rounded-xl p-5">
            <h3 className="font-semibold text-sm mb-4">Prix par variante / fournisseur</h3>
            {matiere.variantes.length === 0 ? (
              <p className="text-sm text-muted-foreground">Aucune variante disponible.</p>
            ) : (
              <div className="space-y-3">
                {matiere.variantes.map(v => (
                  <div key={v.id} className="flex items-center justify-between p-3 bg-muted/30 rounded-lg">
                    <div>
                      <p className="font-medium text-sm">{v.marque}</p>
                      <p className="text-xs text-muted-foreground font-mono">{v.reference}</p>
                      {v.fournisseur && (
                        <p className="text-xs text-muted-foreground">{v.fournisseur.nom}</p>
                      )}
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-sm">{fmt(v.prixAchat)} DH</p>
                      <p className="text-xs text-muted-foreground">
                        {((v.prixAchat / matiere.prixAchat - 1) * 100) >= 0 ? "+" : ""}
                        {fmt((v.prixAchat / matiere.prixAchat - 1) * 100)}% vs base
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="bg-card border rounded-xl p-4 flex items-center justify-between">
            <span className="text-sm font-medium">Prix de base actuel</span>
            <span className="text-lg font-bold">{fmt(matiere.prixAchat)} DH / {matiere.unite}</span>
          </div>
        </div>
      )}
    </div>
  );
}
