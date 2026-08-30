import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft, Box, Layers, Settings, DollarSign,
  Warehouse, Edit2, TrendingDown, TrendingUp, ChevronRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { apiGet } from "@/lib/api";
import { PageLoader } from "@/components/PageLoader";
import { ErrorState } from "@/components/ErrorState";

// ─── Types ────────────────────────────────────────────────────────────────────

interface Matiere {
  id: string;
  reference: string;
  designation: string;
  unite: string;
  prixAchat: number;
}

interface Variante {
  id: string;
  reference: string;
  marque: string;
  prixAchat: number;
}

interface Composition {
  id: string;
  quantite: number;
  unite: string;
  notes: string | null;
  ordre: number;
  matiere: Matiere | null;
  variante: Variante | null;
}

interface GammeEtape {
  id: string;
  ordre: number;
  operation: string;
  poste: string;
  tempsMn: number;
  tauxHoraire: number;
}

interface StockEntry {
  id: string;
  quantite: number;
  emplacement: string | null;
  mouvements: { id: string; date: string; quantite: number; type: string; notes: string | null }[];
}

interface Compose {
  id: string;
  reference: string;
  nom: string;
  description: string | null;
  categorie: string | null;
  unite: string;
  prix: number;
  cout: number | null;
  tva: number;
  stockActuel: number;
  stockMin: number;
  actif: boolean;
  imageUrl: string | null;
  stockTotal: number;
  enAlerte: boolean;
  compositions: Composition[];
  gamme: GammeEtape[];
  stocks: StockEntry[];
}

type Tab = "bom" | "gamme" | "couts" | "stock";

const TABS: { key: Tab; label: string; icon: React.ElementType }[] = [
  { key: "bom",   label: "Nomenclature BOM",    icon: Layers },
  { key: "gamme", label: "Gamme opératoire",     icon: Settings },
  { key: "couts", label: "Récapitulatif coûts",  icon: DollarSign },
  { key: "stock", label: "Stock",                icon: Warehouse },
];

const TAUX_FG = 0.15;

function fmt(n: number | null | undefined, decimals = 2) {
  if (n == null) return "—";
  return new Intl.NumberFormat("fr-MA", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(n);
}

function fmtDate(d: string) {
  return new Date(d).toLocaleDateString("fr-MA", { day: "2-digit", month: "2-digit", year: "numeric" });
}

function calcCouts(compositions: Composition[], gamme: GammeEtape[]) {
  const coutMatieres = compositions.reduce((acc, c) => {
    const prix = Number(c.variante?.prixAchat ?? c.matiere?.prixAchat ?? 0);
    return acc + prix * Number(c.quantite);
  }, 0);
  const coutMO = gamme.reduce((acc, e) => acc + (Number(e.tempsMn) / 60) * Number(e.tauxHoraire), 0);
  const fg = (coutMatieres + coutMO) * TAUX_FG;
  const total = coutMatieres + coutMO + fg;
  return { coutMatieres, coutMO, fg, total };
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function ComposeFichePage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<Tab>("bom");

  const { data: compose, isLoading, error } = useQuery<Compose>({
    queryKey: ["compose", id],
    queryFn: () => apiGet<Compose>(`/api/produits/${id}`),
    enabled: !!id,
  });

  if (isLoading) return <PageLoader />;
  if (error || !compose) return (
    <ErrorState
      message="Impossible de charger la fiche composé."
      onRetry={() => queryClient.invalidateQueries({ queryKey: ["compose", id] })}
    />
  );

  const { coutMatieres, coutMO, fg, total: coutTotal } = calcCouts(compose.compositions, compose.gamme);
  const marge = compose.prix > 0 ? ((compose.prix - coutTotal) / compose.prix) * 100 : 0;
  const allMouvements = compose.stocks.flatMap(s => s.mouvements).sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
  );

  return (
    <div>
      {/* Header */}
      <div className="module-header">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate("/stock/composes")}
            className="p-1.5 rounded-lg hover:bg-muted transition-colors text-muted-foreground"
          >
            <ArrowLeft size={16} />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="module-title mb-0">{compose.nom}</h1>
              <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${compose.actif ? "bg-emerald-100 text-emerald-700" : "bg-muted text-muted-foreground"}`}>
                {compose.actif ? "Actif" : "Inactif"}
              </span>
              {compose.enAlerte && (
                <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-red-100 text-red-700">
                  ⚠ Alerte stock
                </span>
              )}
            </div>
            <p className="text-xs text-muted-foreground font-mono">{compose.reference}</p>
          </div>
        </div>
        <Button size="sm" variant="outline" className="gap-1.5 h-8"
          onClick={() => navigate(`/stock/produits/${id}/edit`)}>
          <Edit2 size={13} /> Modifier
        </Button>
      </div>

      {/* KPI strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
        <div className="bg-card border rounded-xl p-3">
          <p className="text-xs text-muted-foreground mb-1">Prix de vente</p>
          <p className="text-lg font-bold">{fmt(compose.prix)} <span className="text-xs font-normal text-muted-foreground">DH</span></p>
        </div>
        <div className="bg-card border rounded-xl p-3">
          <p className="text-xs text-muted-foreground mb-1">Coût de revient</p>
          <p className="text-lg font-bold">{fmt(coutTotal)} <span className="text-xs font-normal text-muted-foreground">DH</span></p>
        </div>
        <div className="bg-card border rounded-xl p-3">
          <p className="text-xs text-muted-foreground mb-1">Marge brute</p>
          <p className={`text-lg font-bold ${marge >= 0 ? "text-emerald-600" : "text-red-600"}`}>
            {fmt(marge, 1)}%
          </p>
        </div>
        <div className="bg-card border rounded-xl p-3">
          <p className="text-xs text-muted-foreground mb-1">Stock</p>
          <p className={`text-lg font-bold ${compose.enAlerte ? "text-red-600" : ""}`}>
            {fmt(compose.stockTotal, 0)} <span className="text-xs font-normal text-muted-foreground">{compose.unite}</span>
          </p>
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

      {/* ── Tab: Nomenclature BOM ── */}
      {tab === "bom" && (
        <div className="bg-card border rounded-xl">
          {compose.compositions.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground text-sm">
              Aucune nomenclature BOM définie pour ce composé.
            </div>
          ) : (
            <>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Matière / Variante</th>
                    <th>Référence</th>
                    <th>Quantité</th>
                    <th>Unité</th>
                    <th>Prix unitaire</th>
                    <th>Coût ligne</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {compose.compositions.map((c, idx) => {
                    const label = c.variante
                      ? `${c.matiere?.designation ?? ""} — ${c.variante.marque}`
                      : c.matiere?.designation ?? "—";
                    const ref = c.variante?.reference ?? c.matiere?.reference ?? "—";
                    const prix = Number(c.variante?.prixAchat ?? c.matiere?.prixAchat ?? 0);
                    const coutLigne = prix * Number(c.quantite);
                    return (
                      <tr key={c.id}>
                        <td className="text-xs text-muted-foreground">{idx + 1}</td>
                        <td>
                          <p className="font-medium">{label}</p>
                          {c.notes && <p className="text-xs text-muted-foreground">{c.notes}</p>}
                        </td>
                        <td className="font-mono text-xs">{ref}</td>
                        <td className="font-bold">{fmt(Number(c.quantite))}</td>
                        <td className="text-muted-foreground text-sm">{c.unite}</td>
                        <td>{fmt(prix)} DH</td>
                        <td className="font-medium">{fmt(coutLigne)} DH</td>
                        <td>
                          {c.matiere && (
                            <button
                              onClick={() => navigate(`/stock/matieres/${c.matiere!.id}`)}
                              className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground"
                              title="Fiche matière"
                            >
                              <ChevronRight size={14} />
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <div className="p-4 border-t flex items-center justify-between bg-muted/20">
                <span className="text-sm font-medium text-muted-foreground">Total matières</span>
                <span className="font-bold">{fmt(coutMatieres)} DH</span>
              </div>
            </>
          )}
        </div>
      )}

      {/* ── Tab: Gamme opératoire ── */}
      {tab === "gamme" && (
        <div className="bg-card border rounded-xl">
          {compose.gamme.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground text-sm">
              Aucune gamme opératoire définie pour ce composé.
            </div>
          ) : (
            <>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Opération</th>
                    <th>Poste</th>
                    <th>Temps (min)</th>
                    <th>Taux horaire</th>
                    <th>Coût MO</th>
                  </tr>
                </thead>
                <tbody>
                  {compose.gamme.map((e, idx) => {
                    const coutMoLigne = (Number(e.tempsMn) / 60) * Number(e.tauxHoraire);
                    return (
                      <tr key={e.id}>
                        <td className="text-xs text-muted-foreground">{idx + 1}</td>
                        <td className="font-medium">{e.operation}</td>
                        <td>
                          <span className="badge-primary text-xs">{e.poste}</span>
                        </td>
                        <td>{fmt(Number(e.tempsMn), 1)} mn</td>
                        <td>{fmt(Number(e.tauxHoraire))} DH/h</td>
                        <td className="font-medium">{fmt(coutMoLigne)} DH</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <div className="p-4 border-t flex items-center justify-between bg-muted/20">
                <span className="text-sm font-medium text-muted-foreground">Total main d'œuvre</span>
                <span className="font-bold">{fmt(coutMO)} DH</span>
              </div>
            </>
          )}
        </div>
      )}

      {/* ── Tab: Récapitulatif coûts ── */}
      {tab === "couts" && (
        <div className="space-y-4">
          <div className="bg-card border rounded-xl p-5">
            <h3 className="font-semibold text-sm mb-4">Structure de coût</h3>
            <div className="space-y-3">
              {[
                { label: "Matières premières (BOM)",  value: coutMatieres, icon: Layers,      color: "text-blue-600" },
                { label: "Main d'œuvre (Gamme)",      value: coutMO,       icon: Settings,    color: "text-purple-600" },
                { label: `Frais généraux (${TAUX_FG * 100}%)`, value: fg, icon: DollarSign,  color: "text-amber-600" },
              ].map(({ label, value, icon: Icon, color }) => (
                <div key={label} className="flex items-center justify-between p-3 bg-muted/30 rounded-lg">
                  <div className="flex items-center gap-2">
                    <Icon size={15} className={color} />
                    <span className="text-sm">{label}</span>
                  </div>
                  <div className="text-right">
                    <p className="font-bold">{fmt(value)} DH</p>
                    <p className="text-xs text-muted-foreground">
                      {coutTotal > 0 ? fmt((value / coutTotal) * 100, 1) : "0.00"}%
                    </p>
                  </div>
                </div>
              ))}
              <div className="flex items-center justify-between p-3 border-2 border-primary/20 bg-primary/5 rounded-lg">
                <span className="font-semibold text-sm">Coût de revient total</span>
                <span className="font-bold text-lg">{fmt(coutTotal)} DH</span>
              </div>
            </div>
          </div>

          <div className="bg-card border rounded-xl p-5">
            <h3 className="font-semibold text-sm mb-4">Rentabilité</h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-xs text-muted-foreground mb-1">Prix de vente</p>
                <p className="text-xl font-bold">{fmt(compose.prix)} DH</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground mb-1">Marge brute</p>
                <p className={`text-xl font-bold flex items-center gap-1 ${marge >= 0 ? "text-emerald-600" : "text-red-600"}`}>
                  {marge >= 0 ? <TrendingUp size={16} /> : <TrendingDown size={16} />}
                  {fmt(marge, 1)}%
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground mb-1">Marge absolue</p>
                <p className={`text-lg font-bold ${compose.prix - coutTotal >= 0 ? "text-emerald-600" : "text-red-600"}`}>
                  {fmt(compose.prix - coutTotal)} DH
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground mb-1">Coefficient</p>
                <p className="text-lg font-bold">
                  {coutTotal > 0 ? fmt(compose.prix / coutTotal, 2) : "—"}x
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Tab: Stock ── */}
      {tab === "stock" && (
        <div className="space-y-4">
          <div className="bg-card border rounded-xl p-5">
            <h3 className="font-semibold text-sm mb-4">Emplacements</h3>
            {compose.stocks.length === 0 ? (
              <p className="text-sm text-muted-foreground">Aucun stock enregistré.</p>
            ) : (
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Emplacement</th>
                    <th>Quantité</th>
                    <th>Valeur stock</th>
                  </tr>
                </thead>
                <tbody>
                  {compose.stocks.map(s => (
                    <tr key={s.id}>
                      <td>{s.emplacement ?? "Principal"}</td>
                      <td className="font-bold">{fmt(s.quantite, 0)} {compose.unite}</td>
                      <td>{fmt(Number(s.quantite) * compose.prix)} DH</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div className="bg-card border rounded-xl">
            <div className="p-4 border-b">
              <h3 className="font-semibold text-sm">Derniers mouvements</h3>
            </div>
            {allMouvements.length === 0 ? (
              <div className="p-6 text-center text-muted-foreground text-sm">Aucun mouvement.</div>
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
                  {allMouvements.slice(0, 20).map(m => (
                    <tr key={m.id}>
                      <td className="text-xs text-muted-foreground">{fmtDate(m.date)}</td>
                      <td>
                        <span className="badge-primary text-xs">{m.type}</span>
                      </td>
                      <td className="font-bold">{fmt(m.quantite, 0)} {compose.unite}</td>
                      <td className="text-xs text-muted-foreground">{m.notes ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
