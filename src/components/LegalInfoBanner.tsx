import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { apiGet } from "@/lib/api";
import { AlertTriangle } from "lucide-react";

interface CompanyInfo {
  ice?: string | null;
  if_fiscal?: string | null;
  rc?: string | null;
}

const CHAMPS: { key: keyof CompanyInfo; label: string }[] = [
  { key: "ice", label: "ICE" },
  { key: "if_fiscal", label: "IF" },
  { key: "rc", label: "RC" },
];

/**
 * UX-4 — bandeau d'avertissement tant que les mentions légales de la société
 * sont incomplètes (obligatoires sur un document commercial marocain).
 */
export function LegalInfoBanner() {
  const { data } = useQuery<CompanyInfo>({
    queryKey: ["company"],
    queryFn: () => apiGet("/api/company"),
    staleTime: 5 * 60_000,
  });

  if (!data) return null;
  const manquants = CHAMPS.filter(({ key }) => !String(data[key] ?? "").trim());
  if (manquants.length === 0) return null;

  return (
    <div
      role="alert"
      className="mb-4 flex items-start gap-3 rounded-lg border border-warning/40 bg-warning/10 px-4 py-3 text-sm text-warning"
    >
      <AlertTriangle size={16} className="mt-0.5 shrink-0" />
      <div>
        <p className="font-medium">Informations légales incomplètes</p>
        <p className="text-warning/90">
          Renseignez {manquants.map((m) => m.label).join(", ")} dans{" "}
          <Link to="/parametres" className="underline underline-offset-2 font-medium">
            Paramètres → Société
          </Link>{" "}
          avant d'émettre un devis ou une facture.
        </p>
      </div>
    </div>
  );
}
