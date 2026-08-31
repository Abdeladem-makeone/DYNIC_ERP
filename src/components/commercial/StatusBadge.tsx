/**
 * Pastilles statut + type de document, reprises du prototype
 * « DYNIC — Gestion commerciale » (StatusBadge / TypePill).
 *
 * `StatusBadge` accepte la valeur d'enum brute de la base (DevisStatut,
 * CommandeStatut, FactureStatut, AchatStatut) et la mappe vers un libellé + ton.
 */

type Tone =
  | "draft" | "sent" | "accepted" | "paid"
  | "partial" | "canceled" | "delivered" | "warning";

const STATUS_META: Record<string, { label: string; tone: Tone }> = {
  // Devis
  BROUILLON:            { label: "Brouillon", tone: "draft" },
  ENVOYE:               { label: "Envoyé",    tone: "sent" },
  ENVOYEE:              { label: "Envoyée",   tone: "sent" },
  ACCEPTE:              { label: "Accepté",   tone: "accepted" },
  REFUSE:               { label: "Refusé",    tone: "canceled" },
  EXPIRE:               { label: "Expiré",    tone: "warning" },
  // Commande
  EN_ATTENTE:           { label: "En attente", tone: "warning" },
  CONFIRMEE:            { label: "Confirmée",  tone: "accepted" },
  EN_COURS:             { label: "En cours",   tone: "sent" },
  LIVREE:               { label: "Livrée",     tone: "delivered" },
  ANNULEE:              { label: "Annulée",    tone: "canceled" },
  ANNULE:               { label: "Annulé",     tone: "canceled" },
  // Facture
  PARTIELLEMENT_PAYEE:  { label: "Partiel",    tone: "partial" },
  PAYEE:                { label: "Payée",      tone: "paid" },
  EN_RETARD:            { label: "En retard",  tone: "canceled" },
  // Avoir
  EMIS:                 { label: "Émis",       tone: "accepted" },
  // Achat
  COMMANDE:             { label: "Commandé",   tone: "sent" },
  PARTIELLEMENT_RECU:   { label: "Partiel reçu", tone: "partial" },
  RECU:                 { label: "Reçu",       tone: "delivered" },
};

const TONE_CLS: Record<Tone, string> = {
  draft:     "bg-muted text-muted-foreground",
  sent:      "bg-info/10 text-info",
  accepted:  "bg-accent text-accent-foreground",
  paid:      "bg-success/15 text-success",
  partial:   "bg-warning/15 text-warning",
  canceled:  "bg-destructive/10 text-destructive",
  delivered: "bg-accent text-accent-foreground",
  warning:   "bg-warning/15 text-warning",
};

export function StatusBadge({ status, label }: { status: string; label?: string }) {
  const meta = STATUS_META[status] ?? { label: label ?? status, tone: "draft" as Tone };
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium whitespace-nowrap ${TONE_CLS[meta.tone]}`}
    >
      <span className="w-1.5 h-1.5 rounded-full bg-current" />
      {label ?? meta.label}
    </span>
  );
}

// ─── TypePill ────────────────────────────────────────────────────────────────

const TYPE_CLS: Record<string, string> = {
  devis:    "bg-indigo-50 text-indigo-700",
  commande: "bg-amber-50 text-amber-700",
  bl:       "bg-amber-50 text-amber-700",
  facture:  "bg-accent text-accent-foreground",
  proforma: "bg-violet-50 text-violet-700",
  avoir:    "bg-destructive/10 text-destructive",
  bdc:      "bg-violet-50 text-violet-700",
  achat:    "bg-violet-50 text-violet-700",
};

const TYPE_LABEL: Record<string, string> = {
  devis: "Devis", commande: "Commande", bl: "BL", facture: "Facture",
  proforma: "Proforma", avoir: "Avoir", bdc: "BC", achat: "Achat",
};

export function TypePill({ type, label }: { type: string; label?: string }) {
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold tracking-[0.02em] ${TYPE_CLS[type] ?? "bg-muted text-muted-foreground"}`}
    >
      {label ?? TYPE_LABEL[type] ?? type}
    </span>
  );
}
