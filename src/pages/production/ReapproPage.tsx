import { useState } from "react";
import {
  RefreshCw, CheckCircle, CheckCheck, AlertTriangle, XCircle,
  Package, Truck, TrendingDown, ChevronDown, ChevronUp, Trash2,
  RotateCcw, ShieldAlert,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { fmt } from "@/data/catalogue";
import { useReapproBrouillons, CommandeReappro, LigneReappro } from "@/hooks/useReapproBrouillons";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function urgenceBadge(l: LigneReappro) {
  const stock = l.stockTotal ?? 0;
  const min = Number(l.matiere.stockMinAlerte ?? 0);
  if (stock <= 0) return <Badge variant="destructive" className="text-xs">Rupture</Badge>;
  const delai = l.matiere.delaiReappro ?? 7;
  const conso = stock / 30; // approx journalier
  const jours = conso > 0 ? Math.floor(stock / conso) : 999;
  if (jours <= delai + 2) return <Badge className="text-xs bg-orange-500">Critique</Badge>;
  return <Badge className="text-xs bg-yellow-500">Bas</Badge>;
}

// ─── Ligne individuelle ────────────────────────────────────────────────────────

function LigneItem({
  ligne,
  onQteChange,
  onExclure,
  disabled,
}: {
  ligne: LigneReappro;
  onQteChange: (id: string, qte: number) => void;
  onExclure: (id: string, exclue: boolean) => void;
  disabled?: boolean;
}) {
  const [qte, setQte] = useState(String(Number(ligne.quantite)));
  const stock = ligne.stockTotal ?? 0;
  const min = Number(ligne.matiere.stockMinAlerte ?? 0);

  if (ligne.exclue) {
    return (
      <tr className="opacity-50 bg-muted/30">
        <td className="py-2 px-3 text-sm">
          <span className="line-through text-muted-foreground">{ligne.matiere.designation}</span>
          <span className="ml-2 text-xs text-muted-foreground">({ligne.matiere.reference})</span>
        </td>
        <td className="py-2 px-3 text-center text-sm text-muted-foreground">{stock} {ligne.matiere.unite}</td>
        <td className="py-2 px-3 text-center" colSpan={3}>
          <Badge variant="outline" className="text-xs text-muted-foreground">Exclue</Badge>
        </td>
        <td className="py-2 px-3 text-center">
          <Button
            variant="ghost" size="sm"
            onClick={() => onExclure(ligne.id, false)}
            disabled={disabled}
            title="Remettre dans la commande"
          >
            <RotateCcw className="w-4 h-4" />
          </Button>
        </td>
      </tr>
    );
  }

  return (
    <tr className="border-b last:border-b-0 hover:bg-muted/20">
      <td className="py-2 px-3">
        <div className="font-medium text-sm">{ligne.matiere.designation}</div>
        <div className="text-xs text-muted-foreground">{ligne.matiere.reference}</div>
      </td>
      <td className="py-2 px-3 text-center">
        <div className="text-sm font-medium">{stock} <span className="text-xs text-muted-foreground">{ligne.matiere.unite}</span></div>
        <div className="text-xs text-muted-foreground">Min : {min}</div>
      </td>
      <td className="py-2 px-3 text-center">{urgenceBadge(ligne)}</td>
      <td className="py-2 px-3 text-center">
        <div className="text-xs text-muted-foreground mb-0.5">Suggéré : {Number(ligne.quantiteSuggere)}</div>
        <Input
          type="number"
          min={1}
          value={qte}
          onChange={(e) => setQte(e.target.value)}
          onBlur={() => {
            const val = parseFloat(qte);
            if (!isNaN(val) && val > 0 && val !== Number(ligne.quantite)) {
              onQteChange(ligne.id, val);
            }
          }}
          className="w-24 h-7 text-center text-sm mx-auto"
          disabled={disabled}
        />
      </td>
      <td className="py-2 px-3 text-right text-sm font-medium">
        {fmt(Number(ligne.quantite) * Number(ligne.prixUnitaire))}
      </td>
      <td className="py-2 px-3 text-center">
        <Button
          variant="ghost" size="sm"
          onClick={() => onExclure(ligne.id, true)}
          disabled={disabled}
          title="Exclure cette ligne"
          className="text-muted-foreground hover:text-destructive"
        >
          <XCircle className="w-4 h-4" />
        </Button>
      </td>
    </tr>
  );
}

// ─── Section par fournisseur ───────────────────────────────────────────────────

function SectionFournisseur({
  commande,
  onQteChange,
  onExclure,
  onValider,
  onSupprimer,
  isValidating,
  disabled,
}: {
  commande: CommandeReappro;
  onQteChange: (id: string, qte: number) => void;
  onExclure: (id: string, exclue: boolean) => void;
  onValider: (id: string) => void;
  onSupprimer: (id: string) => void;
  isValidating: boolean;
  disabled?: boolean;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const lignesActives = commande.lignes.filter((l) => !l.exclue);
  const totalCmd = lignesActives.reduce(
    (s, l) => s + Number(l.quantite) * Number(l.prixUnitaire),
    0
  );
  const nbExclues = commande.lignes.filter((l) => l.exclue).length;

  return (
    <Card className="mb-4">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-amber-500/10 flex items-center justify-center">
              <Truck className="w-5 h-5 text-amber-500" />
            </div>
            <div>
              <CardTitle className="text-base">{commande.fournisseur.nom}</CardTitle>
              <div className="flex items-center gap-2 mt-0.5">
                <span className="text-xs text-muted-foreground">{commande.numero}</span>
                {commande.source === "AUTO" && (
                  <Badge variant="outline" className="text-xs">Auto</Badge>
                )}
                {commande.fournisseur.delaiLivraison && (
                  <span className="text-xs text-muted-foreground">
                    Délai : {commande.fournisseur.delaiLivraison}j
                  </span>
                )}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold">{fmt(totalCmd)}</span>
            <Button
              variant="ghost" size="sm"
              onClick={() => setCollapsed((c) => !c)}
            >
              {collapsed ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
            </Button>
          </div>
        </div>
      </CardHeader>

      {!collapsed && (
        <CardContent className="pt-0">
          <div className="overflow-x-auto rounded border">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-muted/50 text-xs text-muted-foreground">
                  <th className="py-2 px-3 text-left font-medium">Matière</th>
                  <th className="py-2 px-3 text-center font-medium">Stock actuel</th>
                  <th className="py-2 px-3 text-center font-medium">Urgence</th>
                  <th className="py-2 px-3 text-center font-medium">Qté commandée</th>
                  <th className="py-2 px-3 text-right font-medium">Total HT</th>
                  <th className="py-2 px-3 text-center font-medium"></th>
                </tr>
              </thead>
              <tbody>
                {commande.lignes.map((l) => (
                  <LigneItem
                    key={l.id}
                    ligne={l}
                    onQteChange={onQteChange}
                    onExclure={onExclure}
                    disabled={disabled}
                  />
                ))}
              </tbody>
            </table>
          </div>

          {nbExclues > 0 && (
            <p className="text-xs text-muted-foreground mt-2">
              {nbExclues} ligne(s) exclue(s) — cliquez sur <RotateCcw className="w-3 h-3 inline" /> pour les remettre.
            </p>
          )}

          <Separator className="my-3" />

          <div className="flex items-center justify-between">
            <Button
              variant="ghost" size="sm"
              className="text-destructive hover:text-destructive"
              onClick={() => onSupprimer(commande.id)}
              disabled={disabled}
            >
              <Trash2 className="w-4 h-4 mr-1" />
              Supprimer le brouillon
            </Button>

            <div className="flex items-center gap-3">
              <div className="text-right">
                <div className="text-xs text-muted-foreground">{lignesActives.length} ligne(s) active(s)</div>
                <div className="font-semibold">{fmt(totalCmd)}</div>
              </div>
              <Button
                onClick={() => onValider(commande.id)}
                disabled={disabled || isValidating || lignesActives.length === 0}
                className="bg-green-600 hover:bg-green-700"
              >
                {isValidating ? (
                  <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                ) : (
                  <CheckCircle className="w-4 h-4 mr-2" />
                )}
                Valider & Confirmer
              </Button>
            </div>
          </div>
        </CardContent>
      )}
    </Card>
  );
}

// ─── Page principale ──────────────────────────────────────────────────────────

export default function ReapproPage() {
  const {
    brouillons, loading, scanning,
    grandTotal, nbRuptures, nbBas, nbFournisseurs,
    relancerScan, modifierQuantite, exclureLigne,
    validerCommande, validatingId,
    validerTout, validatingAll,
    supprimer,
  } = useReapproBrouillons();

  if (loading) {
    return (
      <div className="flex items-center justify-center h-48 text-muted-foreground">
        <RefreshCw className="w-5 h-5 animate-spin mr-2" />
        Chargement des brouillons…
      </div>
    );
  }

  return (
    <div className="p-6 max-w-5xl mx-auto">
      {/* ── En-tête ── */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <TrendingDown className="w-6 h-6 text-amber-500" />
            Réapprovisionnement
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Suggestions générées automatiquement — validation humaine obligatoire avant envoi.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            onClick={relancerScan}
            disabled={scanning}
          >
            {scanning
              ? <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
              : <RefreshCw className="w-4 h-4 mr-2" />
            }
            Relancer le scan
          </Button>

          {brouillons.length > 1 && (
            <Button
              onClick={validerTout}
              disabled={validatingAll || brouillons.length === 0}
              className="bg-green-600 hover:bg-green-700"
            >
              {validatingAll
                ? <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                : <CheckCheck className="w-4 h-4 mr-2" />
              }
              Valider tout ({brouillons.length})
            </Button>
          )}
        </div>
      </div>

      {/* ── Bannière règle absolue ── */}
      <div className="flex items-start gap-3 p-3 mb-5 bg-amber-50 border border-amber-200 rounded-lg text-sm text-amber-800">
        <ShieldAlert className="w-5 h-5 mt-0.5 shrink-0 text-amber-600" />
        <span>
          <strong>Aucune commande n'est envoyée automatiquement.</strong>{" "}
          Vérifiez les quantités, excluez les lignes inutiles, puis cliquez sur "Valider & Confirmer" pour chaque commande.
        </span>
      </div>

      {/* ── KPI cards ── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <Card>
          <CardContent className="pt-4 pb-3">
            <div className="flex items-center gap-2 text-muted-foreground text-xs mb-1">
              <XCircle className="w-4 h-4 text-red-500" /> Ruptures
            </div>
            <div className="text-2xl font-bold text-red-600">{nbRuptures}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3">
            <div className="flex items-center gap-2 text-muted-foreground text-xs mb-1">
              <AlertTriangle className="w-4 h-4 text-yellow-500" /> Stock bas
            </div>
            <div className="text-2xl font-bold text-yellow-600">{nbBas}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3">
            <div className="flex items-center gap-2 text-muted-foreground text-xs mb-1">
              <Truck className="w-4 h-4 text-blue-500" /> Fournisseurs
            </div>
            <div className="text-2xl font-bold">{nbFournisseurs}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3">
            <div className="flex items-center gap-2 text-muted-foreground text-xs mb-1">
              <Package className="w-4 h-4 text-green-500" /> Total estimé
            </div>
            <div className="text-2xl font-bold">{fmt(grandTotal)}</div>
          </CardContent>
        </Card>
      </div>

      {/* ── Contenu ── */}
      {brouillons.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <div className="w-16 h-16 rounded-full bg-green-500/10 flex items-center justify-center mb-4">
            <CheckCircle className="w-8 h-8 text-green-500" />
          </div>
          <h3 className="text-lg font-semibold mb-1">Tout est à niveau</h3>
          <p className="text-sm text-muted-foreground max-w-sm">
            Aucune matière première n'est sous le seuil d'alerte en ce moment.
            Cliquez sur "Relancer le scan" pour vérifier à nouveau.
          </p>
        </div>
      ) : (
        <>
          <p className="text-sm text-muted-foreground mb-4">
            {brouillons.length} commande(s) fournisseur en attente de validation
          </p>
          {brouillons.map((cmd) => (
            <SectionFournisseur
              key={cmd.id}
              commande={cmd}
              onQteChange={modifierQuantite}
              onExclure={exclureLigne}
              onValider={validerCommande}
              onSupprimer={supprimer}
              isValidating={validatingId === cmd.id}
              disabled={validatingAll}
            />
          ))}
        </>
      )}
    </div>
  );
}
