import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiGet, apiPost, apiPatch, apiDelete } from "@/lib/api";
import { toast } from "@/components/ui/sonner";

// ─── Types ────────────────────────────────────────────────────────────────────

export interface FournisseurReappro {
  id: string;
  nom: string;
  code: string;
  email?: string | null;
  delaiLivraison?: number | null;
}

export interface MatiereReappro {
  id: string;
  reference: string;
  designation: string;
  unite: string;
  stockMinAlerte?: number | null;
  qteMinCommande?: number | null;
  delaiReappro?: number | null;
  stockMatiere: { quantite: number | string }[];
}

export interface LigneReappro {
  id: string;
  commandeId: string;
  matiereId: string;
  matiere: MatiereReappro;
  quantiteSuggere: number | string;
  quantite: number | string;
  unite: string;
  prixUnitaire: number | string;
  total: number | string;
  exclue: boolean;
  stockTotal?: number; // enrichi côté client
}

export interface CommandeReappro {
  id: string;
  numero: string;
  fournisseurId: string;
  fournisseur: FournisseurReappro;
  statut: "BROUILLON" | "CONFIRMEE" | "PARTIELLEMENT_RECUE" | "RECUE" | "ANNULEE";
  source: "AUTO" | "MANUEL";
  dateConfirmation?: string | null;
  dateReceptionPrev?: string | null;
  notes?: string | null;
  lignes: LigneReappro[];
}

// ─── Hook principal ───────────────────────────────────────────────────────────

export function useReapproBrouillons() {
  const qc = useQueryClient();

  const { data: brouillons = [], isLoading: loading } = useQuery<CommandeReappro[]>({
    queryKey: ["reappro", "brouillons"],
    queryFn: () => apiGet<CommandeReappro[]>("/api/reappro/brouillons"),
  });

  const invalidate = () => qc.invalidateQueries({ queryKey: ["reappro", "brouillons"] });

  // ── Scan ──────────────────────────────────────────────────────────────────
  const scanMutation = useMutation({
    mutationFn: () => apiPost<{ matieresTrouvees: number; brouillonsCreees: number }>(
      "/api/reappro/scan", {}
    ),
    onSuccess: (data) => {
      invalidate();
      if (data.brouillonsCreees > 0) {
        toast.success(`Scan terminé — ${data.brouillonsCreees} brouillon(s) créé(s) pour ${data.matieresTrouvees} matière(s).`);
      } else {
        toast.info(`Scan terminé — aucune matière sous le seuil détectée.`);
      }
    },
    onError: () => toast.error("Erreur lors du scan de réapprovisionnement."),
  });

  // ── Modifier quantité d'une ligne ─────────────────────────────────────────
  const modifierQuantiteMutation = useMutation({
    mutationFn: ({ ligneId, quantite }: { ligneId: string; quantite: number }) =>
      apiPatch(`/api/reappro/lignes/${ligneId}`, { quantite }),
    onSuccess: () => invalidate(),
    onError: () => toast.error("Erreur lors de la modification de la quantité."),
  });

  // ── Exclure / remettre une ligne ──────────────────────────────────────────
  const exclureLigneMutation = useMutation({
    mutationFn: ({ ligneId, exclue }: { ligneId: string; exclue: boolean }) =>
      apiPatch(`/api/reappro/lignes/${ligneId}`, { exclue }),
    onSuccess: () => invalidate(),
    onError: () => toast.error("Erreur lors de l'exclusion de la ligne."),
  });

  // ── Valider une commande (action humaine obligatoire) ─────────────────────
  const validerCommandeMutation = useMutation({
    mutationFn: (commandeId: string) =>
      apiPost(`/api/reappro/valider/${commandeId}`, {}),
    onSuccess: (_, commandeId) => {
      invalidate();
      const cmd = brouillons.find((b) => b.id === commandeId);
      toast.success(`Commande ${cmd?.numero ?? ""} confirmée — stock en attente créé.`);
    },
    onError: () => toast.error("Erreur lors de la validation de la commande."),
  });

  // ── Valider tous les brouillons ───────────────────────────────────────────
  const validerToutMutation = useMutation({
    mutationFn: () => apiPost<{ success: number; errors: number; total: number }>(
      "/api/reappro/valider-tout", {}
    ),
    onSuccess: (data) => {
      invalidate();
      if (data.errors === 0) {
        toast.success(`${data.success} commande(s) confirmée(s).`);
      } else {
        toast.warning(`${data.success} confirmée(s), ${data.errors} erreur(s).`);
      }
    },
    onError: () => toast.error("Erreur lors de la validation globale."),
  });

  // ── Supprimer un brouillon ────────────────────────────────────────────────
  const supprimerMutation = useMutation({
    mutationFn: (commandeId: string) => apiDelete(`/api/reappro/${commandeId}`),
    onSuccess: () => {
      invalidate();
      toast.success("Brouillon supprimé.");
    },
    onError: () => toast.error("Erreur lors de la suppression."),
  });

  // ─── Calculs dérivés (jamais stockés) ─────────────────────────────────────

  const lignesActives = brouillons.flatMap((b) => b.lignes.filter((l) => !l.exclue));

  const grandTotal = lignesActives.reduce(
    (s, l) => s + Number(l.quantite) * Number(l.prixUnitaire),
    0
  );

  const nbRuptures = brouillons
    .flatMap((b) => b.lignes)
    .filter((l) => !l.exclue && (l.stockTotal ?? 0) <= 0).length;

  const nbBas = brouillons
    .flatMap((b) => b.lignes)
    .filter((l) => !l.exclue && (l.stockTotal ?? 0) > 0 && (l.stockTotal ?? 0) <= Number(l.matiere.stockMinAlerte ?? 0)).length;

  const nbFournisseurs = new Set(brouillons.map((b) => b.fournisseurId)).size;

  return {
    brouillons,
    loading,
    grandTotal,
    nbRuptures,
    nbBas,
    nbFournisseurs,

    scanning: scanMutation.isPending,
    relancerScan: () => scanMutation.mutate(),

    modifierQuantite: (ligneId: string, quantite: number) =>
      modifierQuantiteMutation.mutate({ ligneId, quantite }),

    exclureLigne: (ligneId: string, exclue: boolean) =>
      exclureLigneMutation.mutate({ ligneId, exclue }),

    validerCommande: (commandeId: string) =>
      validerCommandeMutation.mutate(commandeId),
    validatingId: validerCommandeMutation.isPending
      ? (validerCommandeMutation.variables as string)
      : null,

    validerTout: () => validerToutMutation.mutate(),
    validatingAll: validerToutMutation.isPending,

    supprimer: (commandeId: string) => supprimerMutation.mutate(commandeId),
  };
}
