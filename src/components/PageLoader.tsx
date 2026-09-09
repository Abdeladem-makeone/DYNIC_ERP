import { Skeleton } from "@/components/ui/skeleton";

interface Props {
  rows?:    number;
  columns?: number;
  text?:    string;
}

/**
 * Loader générique — spinner centré ou skeleton table selon l'usage.
 * Utilisation :
 *   <PageLoader />                    — spinner centré
 *   <PageLoader rows={5} columns={4} /> — skeleton table
 */
export function PageLoader({ rows, columns, text = "Chargement…" }: Props) {
  if (rows && columns) {
    return (
      <div className="space-y-2 p-6">
        {/* Header skeleton */}
        <div className="flex gap-3 mb-4">
          <Skeleton className="h-9 w-40" />
          <Skeleton className="h-9 w-28" />
          <Skeleton className="h-9 w-28" />
        </div>
        {/* Table rows */}
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="flex gap-3">
            {Array.from({ length: columns }).map((_, j) => (
              <Skeleton key={j} className="h-11 flex-1 rounded-lg" />
            ))}
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center min-h-[300px] gap-3 text-muted-foreground">
      <div className="w-9 h-9 border-[3px] border-primary border-t-transparent rounded-full animate-spin" />
      <span className="text-sm">{text}</span>
    </div>
  );
}

/** Loader de page entière (plein écran) */
export function FullPageLoader() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-3 text-muted-foreground bg-background">
      <div className="w-10 h-10 border-[3px] border-primary border-t-transparent rounded-full animate-spin" />
      <span className="text-sm">Chargement…</span>
    </div>
  );
}

/** Skeleton pour une grille de cards */
export function CardGridLoader({ count = 6 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 p-6">
      {Array.from({ length: count }).map((_, i) => (
        <Skeleton key={i} className="h-36 rounded-xl" />
      ))}
    </div>
  );
}

/** Skeleton pour les KPI cards */
export function KpiLoader({ count = 4 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {Array.from({ length: count }).map((_, i) => (
        <Skeleton key={i} className="h-24 rounded-xl" />
      ))}
    </div>
  );
}
