import { useState, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { apiGet, apiFetch } from "@/lib/api";
import { Eye, Ban, CreditCard, CheckCircle, Clock } from "lucide-react";
import { PageLoader } from "@/components/PageLoader";
import { ErrorState } from "@/components/ErrorState";
import { EmptyState } from "@/components/EmptyState";
import { StatCard } from "@/components/StatCard";
import { ContentHead, FilterBar, StatusBadge, DocumentA4 } from "@/components/commercial";
import type { Chip } from "@/components/commercial";
import { Ligne, fmt } from "@/data/catalogue";
import { toast } from "@/components/ui/sonner";

// ─── Types ────────────────────────────────────────────────────────────────────

interface LigneDB {
  produitId: string | null;
  designation: string;
  description: string | null;
  quantite: string | number;
  unite: string | null;
  prixUnitaire: string | number;
  remise: string | number;
  tva: string | number;
}

interface Avoir {
  id: string;
  numero: string;
  statut: "BROUILLON" | "EMIS" | "ANNULE";
  motif: string | null;
  date: string | null;
  sousTotal: string | number;
  montantTva: string | number;
  total: string | number;
  montantImpute: string | number;
  client: { id: string; nom: string; adresse?: string | null; ville?: string | null; ice?: string | null; if_fiscal?: string | null; telephone?: string | null };
  facture: { id: string; numero: string; total: string | number } | null;
  lignes?: LigneDB[];
}

const STATUS_CHIPS: Chip[] = [
  { value: "", label: "Tous" },
  { value: "EMIS", label: "Émis" },
  { value: "BROUILLON", label: "Brouillon" },
  { value: "ANNULE", label: "Annulé" },
];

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

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function AvoirsPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [filterStatut, setFilterStatut] = useState("");
  const [apercuId, setApercuId] = useState<string | null>(null);

  const { data, isLoading, error, refetch } = useQuery<{ data: Avoir[] }>({
    queryKey: ["avoirs"],
    queryFn: () => apiGet("/api/avoirs?limit=200"),
  });
  const avoirs = data?.data ?? [];

  const { data: apercu } = useQuery<Avoir>({
    queryKey: ["avoir", apercuId],
    queryFn: () => apiGet(`/api/avoirs/${apercuId}`),
    enabled: !!apercuId,
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return avoirs.filter((a) => {
      if (filterStatut && a.statut !== filterStatut) return false;
      if (!q) return true;
      return (
        a.numero.toLowerCase().includes(q) ||
        a.client.nom.toLowerCase().includes(q) ||
        (a.facture?.numero ?? "").toLowerCase().includes(q) ||
        (a.motif ?? "").toLowerCase().includes(q)
      );
    });
  }, [avoirs, search, filterStatut]);

  const totalEmis = avoirs.filter((a) => a.statut === "EMIS").reduce((s, a) => s + Number(a.total), 0);
  const totalImpute = avoirs.reduce((s, a) => s + Number(a.montantImpute), 0);
  const countEmis = avoirs.filter((a) => a.statut === "EMIS").length;

  const annuler = async (id: string, numero: string) => {
    if (!confirm(`Annuler l'avoir ${numero} ?\nLe stock restitué sera repris et l'imputation sur la facture annulée.`)) return;
    const res = await apiFetch(`/api/avoirs/${id}`, {
      method: "PUT",
      body: JSON.stringify({ statut: "ANNULE" }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) { toast.error(body.error ?? "Impossible d'annuler l'avoir"); return; }
    toast.success(`Avoir ${numero} annulé`);
    queryClient.invalidateQueries({ queryKey: ["avoirs"] });
    queryClient.invalidateQueries({ queryKey: ["factures"] });
  };

  return (
    <div>
      <ContentHead
        title="Avoirs / notes de crédit"
        subtitle={`${filtered.length} avoir${filtered.length > 1 ? "s" : ""} — émis depuis une facture (bouton « Émettre un avoir » de la Facturation)`}
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <StatCard title="Total avoirs émis" value={`${(totalEmis / 1000).toFixed(0)}K MAD`} icon={<CreditCard size={20} />} />
        <StatCard title="Imputé sur factures" value={`${(totalImpute / 1000).toFixed(0)}K MAD`} icon={<CheckCircle size={20} />} />
        <StatCard title="Avoirs actifs" value={`${countEmis}`} icon={<Clock size={20} />} />
      </div>

      {isLoading ? (
        <div className="rounded-lg border bg-card shadow-card"><PageLoader rows={5} columns={6} /></div>
      ) : error ? (
        <ErrorState message={(error as Error).message} onRetry={refetch} />
      ) : avoirs.length === 0 ? (
        <EmptyState
          module="factures"
          title="Aucun avoir"
          description="Émettez un avoir depuis une facture pour créditer un client (retour, geste commercial, erreur de facturation)."
        />
      ) : (
        <div className="rounded-lg border bg-card shadow-card overflow-hidden">
          <FilterBar
            search={search} onSearch={setSearch}
            placeholder="Réf., client, facture, motif…"
            chips={STATUS_CHIPS} active={filterStatut} onChip={setFilterStatut}
          />
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Réf.</th><th>Client</th><th>Facture</th>
                  <th className="text-right">Montant TTC</th>
                  <th className="text-right">Imputé</th>
                  <th>Date</th><th>Statut</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((a) => (
                  <tr key={a.id}>
                    <td className="font-mono font-semibold text-foreground">{a.numero}</td>
                    <td>
                      <p className="font-medium text-sm">{a.client.nom}</p>
                      {a.motif && <p className="text-xs text-muted-foreground truncate max-w-[160px]">{a.motif}</p>}
                    </td>
                    <td className="font-mono text-sm text-muted-foreground">{a.facture?.numero ?? "—"}</td>
                    <td className="text-right font-mono tabular-nums font-semibold">{fmt(Number(a.total))} MAD</td>
                    <td className="text-right font-mono tabular-nums text-muted-foreground">{fmt(Number(a.montantImpute))} MAD</td>
                    <td className="text-muted-foreground text-sm">{a.date?.slice(0, 10) ?? "—"}</td>
                    <td><StatusBadge status={a.statut} /></td>
                    <td>
                      <div className="flex items-center justify-end gap-1">
                        <button onClick={() => setApercuId(a.id)} className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors" title="Aperçu">
                          <Eye size={14} />
                        </button>
                        {a.statut !== "ANNULE" && (
                          <button onClick={() => annuler(a.id, a.numero)} className="p-1.5 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors" title="Annuler l'avoir">
                            <Ban size={14} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {apercuId && apercu && (
        <DocumentA4
          open={!!apercuId}
          onClose={() => setApercuId(null)}
          header={{
            type: "avoir",
            numero: apercu.numero,
            date: apercu.date,
            statut: apercu.statut,
            notes: apercu.motif ?? undefined,
            reference: apercu.facture?.numero ?? undefined,
          }}
          party={{
            nom: apercu.client.nom,
            adresse: apercu.client.adresse,
            ville: apercu.client.ville,
            ice: apercu.client.ice,
            if_fiscal: apercu.client.if_fiscal,
            telephone: apercu.client.telephone,
          }}
          lignes={(apercu.lignes ?? []).map(ligneDbToLigne)}
        />
      )}
    </div>
  );
}
