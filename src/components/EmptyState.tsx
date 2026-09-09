import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import {
  Users, FileText, Package, FolderOpen, Wrench,
  ShoppingCart, BarChart2, Receipt, Inbox,
} from "lucide-react";

// ─── Icônes prédéfinies par module ────────────────────────────────────────────

const ICONS: Record<string, ReactNode> = {
  clients:      <Users       size={40} strokeWidth={1.2} />,
  factures:     <Receipt     size={40} strokeWidth={1.2} />,
  devis:        <FileText    size={40} strokeWidth={1.2} />,
  commandes:    <ShoppingCart size={40} strokeWidth={1.2} />,
  produits:     <Package     size={40} strokeWidth={1.2} />,
  stock:        <Package     size={40} strokeWidth={1.2} />,
  projets:      <FolderOpen  size={40} strokeWidth={1.2} />,
  interventions:<Wrench      size={40} strokeWidth={1.2} />,
  rapports:     <BarChart2   size={40} strokeWidth={1.2} />,
  default:      <Inbox       size={40} strokeWidth={1.2} />,
};

// ─── Composant ────────────────────────────────────────────────────────────────

interface Props {
  /** Clé module pour icône automatique OU passer icon directement */
  module?:      keyof typeof ICONS;
  icon?:        ReactNode;
  title:        string;
  description?: string;
  actionLabel?: string;
  onAction?:    () => void;
  /** Classe CSS supplémentaire */
  className?:   string;
}

export function EmptyState({
  module, icon, title, description, actionLabel, onAction, className = "",
}: Props) {
  const ico = icon ?? ICONS[module ?? "default"] ?? ICONS.default;

  return (
    <div className={`flex flex-col items-center justify-center min-h-[320px] py-16 px-6 text-center ${className}`}>
      <div className="w-20 h-20 rounded-2xl bg-muted flex items-center justify-center text-muted-foreground mb-5">
        {ico}
      </div>

      <h3 className="text-base font-semibold text-foreground mb-1.5">{title}</h3>

      {description && (
        <p className="text-sm text-muted-foreground max-w-xs mb-6">{description}</p>
      )}

      {actionLabel && onAction && (
        <Button onClick={onAction} size="sm" className="gap-1.5">
          <span>+</span> {actionLabel}
        </Button>
      )}
    </div>
  );
}

/** Version compacte pour l'intérieur d'une table / card */
export function EmptyRow({
  colSpan = 6, message = "Aucune donnée",
}: { colSpan?: number; message?: string }) {
  return (
    <tr>
      <td colSpan={colSpan} className="text-center py-12 text-sm text-muted-foreground">
        <div className="flex flex-col items-center gap-2">
          <Inbox size={28} strokeWidth={1.2} className="text-muted-foreground/50" />
          {message}
        </div>
      </td>
    </tr>
  );
}
