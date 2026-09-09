import { useState, useMemo } from "react";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import {
  ClipboardList, Plus, ChevronLeft, AlertTriangle, CheckCircle2,
  Clock, Ban, Search, X, Check, TriangleAlert,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { PageLoader } from "@/components/PageLoader";
import { apiGet, apiPost } from "@/lib/api";
import { apiPatch } from "@/lib/api";
import { toast } from "@/components/ui/sonner";

// ═════════════════════════════════════════════════════════════════════════════
// TYPES
// ═════════════════════════════════════════════════════════════════════════════

interface LigneInventaire {
  id: string;
  produitId: string;
  stockTheorique: number;
  stockReel: number | null;
  ecart: number | null;
  valide: boolean;
  notes: string | null;
  produit: {
    id: string;
    nom: string;
    reference: string;
    categorie: string | null;
    unite: string;
    stockMin: number;
  };
}

interface Inventaire {
  id: string;
  numero: string;
  statut: "EN_COURS" | "VALIDE" | "ANNULE";
  perimetre: string | null;
  notes: string | null;
  dateDebut: string;
  dateFin: string | null;
  lignes: LigneInventaire[];
  _count?: { lignes: number };
}

// ═════════════════════════════════════════════════════════════════════════════
// HELPERS
// ═════════════════════════════════════════════════════════════════════════════

function fmt(n: number) {
  return n.toLocaleString("fr-MA", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
function fmtDate(d: string) {
  return new Date(d).toLocaleDateString("fr-MA", { day: "2-digit", month: "short", year: "numeric" });
}

function ecartColor(ecart: number): string {
  if (ecart === 0) return "text-muted-foreground";
  return ecart > 0 ? "text-emerald-700 font-semibold" : "text-red-700 font-semibold";
}

const STATUT_BADGE: Record<string, JSX.Element> = {
  EN_COURS: <Badge className="bg-blue-100 text-blue-700 border-blue-200"><Clock className="w-3 h-3 mr-1" />En cours</Badge>,
  VALIDE:   <Badge className="bg-emerald-100 text-emerald-700 border-emerald-200"><CheckCircle2 className="w-3 h-3 mr-1" />Validé</Badge>,
  ANNULE:   <Badge className="bg-gray-100 text-gray-600 border-gray-200"><Ban className="w-3 h-3 mr-1" />Annulé</Badge>,
};

// ═════════════════════════════════════════════════════════════════════════════
// SOUS-COMPOSANTS
// ═════════════════════════════════════════════════════════════════════════════

// ── Formulaire de création ─────────────────────────────────────────────────

function FormCreation({ onSuccess, onCancel }: { onSuccess: (inv: Inventaire) => void; onCancel: () => void }) {
  const [perimetre, setPerimetre] = useState("TOUT");
  const [notes, setNotes]         = useState("");
  const [loading, setLoading]     = useState(false);

  const handleCreate = async () => {
    setLoading(true);
    try {
      const result = await apiPost<Inventaire>("/api/stock/inventaires", {
        perimetre, notes: notes || undefined,
      });
      toast.success(`Inventaire ${result.numero} créé — ${result.lignes.length} produit(s) à compter`);
      onSuccess(result);
    } catch (err: any) {
      toast.error(err.message ?? "Erreur lors de la création");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-lg mx-auto space-y-5 p-6">
      <div>
        <h2 className="text-xl font-semibold">Nouvel inventaire physique</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Un snapshot du stock théorique sera pris à la création. Saisissez ensuite les quantités réelles.
        </p>
      </div>
      <div className="space-y-1.5">
        <Label>Périmètre</Label>
        <Select value={perimetre} onValueChange={setPerimetre}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="TOUT">Tout le stock (tous produits actifs)</SelectItem>
            <SelectItem value="CATEGORIE">Par catégorie (bientôt)</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1.5">
        <Label>Notes / Instructions</Label>
        <Textarea value={notes} onChange={e => setNotes(e.target.value)} rows={3}
          placeholder="Ex: Comptage à effectuer avant 18h, vérifier les étagères A et B..." />
      </div>
      <div className="flex gap-3">
        <Button variant="outline" onClick={onCancel} className="flex-1">Annuler</Button>
        <Button onClick={handleCreate} disabled={loading} className="flex-1">
          {loading ? "Création en cours..." : "Créer l'inventaire"}
        </Button>
      </div>
    </div>
  );
}

// ── Ligne de saisie ────────────────────────────────────────────────────────

function LigneSaisie({
  ligne,
  onSave,
}: {
  ligne: LigneInventaire;
  onSave: (ligneId: string, stockReel: number) => void;
}) {
  const [val, setVal] = useState(
    ligne.stockReel !== null ? String(ligne.stockReel) : ""
  );
  const [dirty, setDirty] = useState(false);

  const num = parseFloat(val);
  const ecart = !isNaN(num) ? num - Number(ligne.stockTheorique) : null;

  const handleBlur = () => {
    if (dirty && !isNaN(num) && num >= 0) {
      onSave(ligne.id, num);
      setDirty(false);
    }
  };

  return (
    <tr className={`border-b text-sm hover:bg-muted/20 transition-colors ${ligne.valide ? "opacity-60" : ""}`}>
      <td className="px-3 py-2 font-mono text-xs text-muted-foreground">{ligne.produit.reference}</td>
      <td className="px-3 py-2">
        <p className="font-medium text-sm">{ligne.produit.nom}</p>
        {ligne.produit.categorie && (
          <p className="text-xs text-muted-foreground">{ligne.produit.categorie}</p>
        )}
      </td>
      <td className="px-3 py-2 text-muted-foreground text-xs">{ligne.produit.unite}</td>
      <td className="px-3 py-2 text-right">{fmt(Number(ligne.stockTheorique))}</td>
      <td className="px-3 py-2 w-28">
        <Input
          type="number" min={0} step="any"
          value={val}
          onChange={e => { setVal(e.target.value); setDirty(true); }}
          onBlur={handleBlur}
          disabled={ligne.valide}
          placeholder="—"
          className="h-8 text-right text-sm"
        />
      </td>
      <td className={`px-3 py-2 text-right tabular-nums ${ecart !== null ? ecartColor(ecart) : "text-muted-foreground"}`}>
        {ecart !== null
          ? `${ecart >= 0 ? "+" : ""}${fmt(ecart)}`
          : "—"}
      </td>
      <td className="px-3 py-2 text-center">
        {ligne.valide
          ? <Check className="w-4 h-4 text-emerald-600 mx-auto" />
          : ligne.stockReel !== null
          ? <div className="w-2 h-2 rounded-full bg-blue-400 mx-auto" />
          : <div className="w-2 h-2 rounded-full bg-muted mx-auto" />}
      </td>
    </tr>
  );
}

// ── Vue saisie inventaire ──────────────────────────────────────────────────

function VueSaisie({
  inventaire,
  onBack,
  onRefresh,
}: {
  inventaire: Inventaire;
  onBack: () => void;
  onRefresh: () => void;
}) {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [filterEcart, setFilterEcart] = useState("tous");
  const [validating, setValidating] = useState(false);

  const saisirMutation = useMutation({
    mutationFn: ({ ligneId, stockReel }: { ligneId: string; stockReel: number }) =>
      apiPatch(`/api/stock/inventaires/${inventaire.id}/lignes/${ligneId}`, { stockReel }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["inventaire", inventaire.id] });
    },
    onError: (err: any) => toast.error(err.message ?? "Erreur de saisie"),
  });

  const lignes = useMemo(() => {
    let result = inventaire.lignes;
    if (search) {
      const q = search.toLowerCase();
      result = result.filter(l =>
        l.produit.nom.toLowerCase().includes(q) ||
        l.produit.reference.toLowerCase().includes(q)
      );
    }
    if (filterEcart === "avec_ecart") {
      result = result.filter(l => l.ecart !== null && Number(l.ecart) !== 0);
    } else if (filterEcart === "non_saisi") {
      result = result.filter(l => l.stockReel === null);
    }
    return result;
  }, [inventaire.lignes, search, filterEcart]);

  const nbSaisis = inventaire.lignes.filter(l => l.stockReel !== null).length;
  const nbEcarts = inventaire.lignes.filter(l => l.ecart !== null && Number(l.ecart) !== 0).length;
  const totalEcart = inventaire.lignes.reduce((acc, l) => acc + (l.ecart ? Number(l.ecart) : 0), 0);
  const progression = inventaire.lignes.length > 0
    ? Math.round((nbSaisis / inventaire.lignes.length) * 100)
    : 0;

  const handleValider = async () => {
    if (!confirm(`Valider l'inventaire ${inventaire.numero} ? Cette action créera ${nbEcarts} mouvement(s) d'ajustement et est irréversible.`)) return;
    setValidating(true);
    try {
      const result = await apiPost<{ success: boolean; ajustementsCreees: number }>(`/api/stock/inventaires/${inventaire.id}/valider`, {});
      toast.success(`Inventaire validé — ${result.ajustementsCreees} ajustement(s) créé(s)`);
      onRefresh();
      onBack();
    } catch (err: any) {
      toast.error(err.message ?? "Erreur de validation");
    } finally {
      setValidating(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          <button onClick={onBack} className="p-1.5 rounded-lg hover:bg-muted">
            <ChevronLeft className="w-5 h-5" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-semibold">{inventaire.numero}</h2>
              {STATUT_BADGE[inventaire.statut]}
            </div>
            <p className="text-sm text-muted-foreground">
              Créé le {fmtDate(inventaire.dateDebut)} · {inventaire.lignes.length} produit(s)
            </p>
          </div>
        </div>
        {inventaire.statut === "EN_COURS" && (
          <Button onClick={handleValider} disabled={validating || nbSaisis === 0}
            className="gap-1.5">
            <CheckCircle2 className="w-4 h-4" />
            {validating ? "Validation..." : "Valider l'inventaire"}
          </Button>
        )}
      </div>

      {/* Progression */}
      {inventaire.statut === "EN_COURS" && (
        <div className="rounded-xl border bg-card p-4 space-y-2">
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">Progression</span>
            <span className="font-medium">{nbSaisis} / {inventaire.lignes.length} saisis ({progression}%)</span>
          </div>
          <div className="h-2 rounded-full bg-muted overflow-hidden">
            <div className="h-full rounded-full bg-blue-500 transition-all" style={{ width: `${progression}%` }} />
          </div>
          <div className="grid grid-cols-3 gap-3 mt-2 text-center">
            <div>
              <p className="text-lg font-bold text-amber-600">{nbEcarts}</p>
              <p className="text-xs text-muted-foreground">Écarts constatés</p>
            </div>
            <div>
              <p className={`text-lg font-bold ${totalEcart >= 0 ? "text-emerald-600" : "text-red-600"}`}>
                {totalEcart >= 0 ? "+" : ""}{fmt(totalEcart)}
              </p>
              <p className="text-xs text-muted-foreground">Écart net total</p>
            </div>
            <div>
              <p className="text-lg font-bold text-muted-foreground">
                {inventaire.lignes.length - nbSaisis}
              </p>
              <p className="text-xs text-muted-foreground">Restant à saisir</p>
            </div>
          </div>
        </div>
      )}

      {/* Avertissement avant validation */}
      {inventaire.statut === "EN_COURS" && nbEcarts > 0 && nbSaisis === inventaire.lignes.length && (
        <div className="flex gap-3 items-start rounded-lg bg-amber-50 border border-amber-200 px-4 py-3">
          <TriangleAlert className="w-4 h-4 text-amber-600 mt-0.5 flex-shrink-0" />
          <div className="text-sm text-amber-800">
            <strong>Prêt à valider</strong> — {nbEcarts} écart(s) seront appliqués au stock.
            Cette action est irréversible.
          </div>
        </div>
      )}

      {/* Filtres */}
      <div className="flex gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input className="pl-9" placeholder="Rechercher un produit..." value={search}
            onChange={e => setSearch(e.target.value)} />
          {search && <button onClick={() => setSearch("")} className="absolute right-3 top-1/2 -translate-y-1/2"><X className="w-4 h-4 text-muted-foreground" /></button>}
        </div>
        <Select value={filterEcart} onValueChange={setFilterEcart}>
          <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="tous">Tous</SelectItem>
            <SelectItem value="avec_ecart">Avec écart</SelectItem>
            <SelectItem value="non_saisi">Non saisi</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Tableau de saisie */}
      <div className="rounded-xl border overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-muted/50 border-b">
              <tr>
                <th className="text-left px-3 py-2.5 text-xs font-medium text-muted-foreground">Réf.</th>
                <th className="text-left px-3 py-2.5 text-xs font-medium text-muted-foreground">Désignation</th>
                <th className="text-left px-3 py-2.5 text-xs font-medium text-muted-foreground">Unité</th>
                <th className="text-right px-3 py-2.5 text-xs font-medium text-muted-foreground">Théorique</th>
                <th className="text-right px-3 py-2.5 text-xs font-medium text-muted-foreground">Réel compté</th>
                <th className="text-right px-3 py-2.5 text-xs font-medium text-muted-foreground">Écart</th>
                <th className="text-center px-3 py-2.5 text-xs font-medium text-muted-foreground">État</th>
              </tr>
            </thead>
            <tbody>
              {lignes.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-muted-foreground text-sm">
                    Aucun produit trouvé
                  </td>
                </tr>
              ) : lignes.map(ligne => (
                <LigneSaisie
                  key={ligne.id}
                  ligne={ligne}
                  onSave={(ligneId, stockReel) => saisirMutation.mutate({ ligneId, stockReel })}
                />
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {inventaire.statut !== "EN_COURS" && inventaire.dateFin && (
        <p className="text-xs text-center text-muted-foreground">
          Inventaire clôturé le {fmtDate(inventaire.dateFin)}
        </p>
      )}
    </div>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
// PAGE PRINCIPALE
// ═════════════════════════════════════════════════════════════════════════════

export default function InventairePhysiquePage() {
  const queryClient = useQueryClient();

  const [view, setView]                         = useState<"list" | "create" | "detail">("list");
  const [selectedInventaire, setSelectedInventaire] = useState<Inventaire | null>(null);

  const { data, isLoading } = useQuery<{ items: Inventaire[]; total: number }>({
    queryKey: ["inventaires"],
    queryFn: () => apiGet<{ items: Inventaire[]; total: number }>("/api/stock/inventaires"),
  });

  const { data: detailData, refetch: refetchDetail } = useQuery<Inventaire>({
    queryKey: ["inventaire", selectedInventaire?.id],
    queryFn: () => apiGet<Inventaire>(`/api/stock/inventaires/${selectedInventaire!.id}`),
    enabled: !!selectedInventaire && view === "detail",
  });

  const inventaires = data?.items ?? [];

  const openDetail = (inv: Inventaire) => {
    setSelectedInventaire(inv);
    setView("detail");
  };

  const handleCreated = (inv: Inventaire) => {
    queryClient.invalidateQueries({ queryKey: ["inventaires"] });
    setSelectedInventaire(inv);
    setView("detail");
  };

  if (isLoading && view === "list") return <PageLoader />;

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      {view === "list" && (
        <>
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold">Inventaire physique</h1>
              <p className="text-sm text-muted-foreground mt-1">
                Comptage physique et ajustement du stock théorique
              </p>
            </div>
            <Button onClick={() => setView("create")} className="gap-1.5">
              <Plus className="w-4 h-4" />
              Nouvel inventaire
            </Button>
          </div>

          {inventaires.length === 0 ? (
            <div className="text-center py-20 text-muted-foreground">
              <ClipboardList className="w-12 h-12 mx-auto mb-4 opacity-30" />
              <p className="text-lg font-medium">Aucun inventaire</p>
              <p className="text-sm mt-1">Lancez votre premier inventaire physique pour démarrer</p>
              <Button className="mt-6 gap-1.5" onClick={() => setView("create")}>
                <Plus className="w-4 h-4" />
                Créer l'inventaire
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              {inventaires.map(inv => {
                const lignesCount = inv._count?.lignes ?? 0;
                return (
                  <button
                    key={inv.id}
                    onClick={() => openDetail(inv)}
                    className="w-full text-left rounded-xl border bg-card p-4 hover:shadow-sm transition-shadow"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <ClipboardList className="w-5 h-5 text-muted-foreground" />
                        <div>
                          <p className="font-semibold">{inv.numero}</p>
                          <p className="text-xs text-muted-foreground">
                            {fmtDate(inv.dateDebut)} · {lignesCount} produit(s)
                            {inv.perimetre && ` · ${inv.perimetre}`}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        {STATUT_BADGE[inv.statut]}
                        {inv.dateFin && (
                          <span className="text-xs text-muted-foreground">
                            Clôturé le {fmtDate(inv.dateFin)}
                          </span>
                        )}
                      </div>
                    </div>
                    {inv.notes && (
                      <p className="text-xs text-muted-foreground mt-2 pl-8">{inv.notes}</p>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </>
      )}

      {view === "create" && (
        <FormCreation onSuccess={handleCreated} onCancel={() => setView("list")} />
      )}

      {view === "detail" && (detailData ?? selectedInventaire) && (
        <VueSaisie
          inventaire={detailData ?? selectedInventaire!}
          onBack={() => { setView("list"); setSelectedInventaire(null); }}
          onRefresh={() => {
            refetchDetail();
            queryClient.invalidateQueries({ queryKey: ["inventaires"] });
          }}
        />
      )}
    </div>
  );
}
