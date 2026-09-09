import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight } from "lucide-react";

/**
 * UX-2 — pagination serveur partagée.
 * `page` est 1-indexé. `pages` = nombre total de pages renvoyé par l'API.
 */
export function Pagination({
  page,
  pages,
  total,
  onPage,
  className = "",
}: {
  page: number;
  pages: number;
  total?: number;
  onPage: (p: number) => void;
  className?: string;
}) {
  if (pages <= 1) return null;

  const go = (p: number) => onPage(Math.min(Math.max(1, p), pages));

  return (
    <nav
      aria-label="Pagination"
      className={`flex items-center justify-between gap-3 px-4 py-3 border-t text-sm ${className}`}
    >
      <span className="text-muted-foreground">
        Page {page} / {pages}
        {typeof total === "number" && <span className="hidden sm:inline"> · {total} éléments</span>}
      </span>
      <div className="flex items-center gap-1.5">
        <Button variant="outline" size="sm" className="gap-1" onClick={() => go(page - 1)} disabled={page <= 1}>
          <ChevronLeft size={14} /> Précédent
        </Button>
        <Button variant="outline" size="sm" className="gap-1" onClick={() => go(page + 1)} disabled={page >= pages}>
          Suivant <ChevronRight size={14} />
        </Button>
      </div>
    </nav>
  );
}
