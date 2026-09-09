import { AlertTriangle, RefreshCw, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";

// ─── Composant principal ──────────────────────────────────────────────────────

interface Props {
  /** Message d'erreur à afficher */
  message?:   string;
  /** Callback pour réessayer */
  onRetry?:   () => void;
  /** Mode compact (dans une card, pas en plein écran) */
  compact?:   boolean;
}

export function ErrorState({
  message = "Une erreur est survenue lors du chargement des données.",
  onRetry,
  compact = false,
}: Props) {
  const isNetwork = message.toLowerCase().includes("network") ||
                    message.toLowerCase().includes("fetch") ||
                    message.toLowerCase().includes("econnrefused");

  const Icon = isNetwork ? WifiOff : AlertTriangle;

  if (compact) {
    return (
      <div className="flex items-center gap-3 p-4 bg-destructive/5 border border-destructive/20 rounded-lg text-destructive text-sm">
        <Icon size={16} className="shrink-0" />
        <span className="flex-1">{message}</span>
        {onRetry && (
          <button onClick={onRetry} className="text-xs underline hover:no-underline shrink-0">
            Réessayer
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center min-h-[320px] py-16 px-6 text-center">
      <div className="w-20 h-20 rounded-2xl bg-destructive/10 flex items-center justify-center text-destructive mb-5">
        <Icon size={40} strokeWidth={1.2} />
      </div>

      <h3 className="text-base font-semibold text-foreground mb-1.5">
        {isNetwork ? "Connexion impossible" : "Erreur de chargement"}
      </h3>

      <p className="text-sm text-muted-foreground max-w-sm mb-6">
        {isNetwork
          ? "Impossible de contacter le serveur. Vérifie que le backend est démarré avec `npm run dev:full`."
          : message}
      </p>

      {onRetry && (
        <Button variant="outline" size="sm" onClick={onRetry} className="gap-2">
          <RefreshCw size={14} /> Réessayer
        </Button>
      )}
    </div>
  );
}

/** Bannière d'erreur inline (pour remplacer les toast d'erreur) */
export function ErrorBanner({ message, onDismiss }: { message: string; onDismiss?: () => void }) {
  return (
    <div className="flex items-center gap-2.5 bg-red-50 border border-red-200 text-red-700 rounded-lg px-4 py-3 text-sm">
      <AlertTriangle size={15} className="shrink-0" />
      <span className="flex-1">{message}</span>
      {onDismiss && (
        <button onClick={onDismiss} className="text-red-500 hover:text-red-700 text-lg leading-none">×</button>
      )}
    </div>
  );
}
