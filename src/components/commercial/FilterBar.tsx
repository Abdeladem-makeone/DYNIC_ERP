import { ReactNode } from "react";
import { Search } from "lucide-react";

export interface Chip {
  value: string;
  label: string;
}

/**
 * Barre de filtres reprise du prototype « DYNIC — Gestion commerciale »
 * (.filter-bar + .chip) : champ de recherche + puces de statut.
 */
export function FilterBar({
  search,
  onSearch,
  placeholder = "Rechercher…",
  chips,
  active,
  onChip,
  right,
}: {
  search: string;
  onSearch: (v: string) => void;
  placeholder?: string;
  chips?: Chip[];
  active?: string;
  onChip?: (value: string) => void;
  right?: ReactNode;
}) {
  return (
    <div className="flex items-center gap-2 px-3.5 py-3 border-b bg-card rounded-t-lg flex-wrap">
      <div className="relative flex-1 min-w-[180px] max-w-[320px]">
        <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <input
          value={search}
          onChange={(e) => onSearch(e.target.value)}
          placeholder={placeholder}
          className="w-full h-8 pl-8 pr-2.5 rounded-md border bg-background text-sm outline-none focus:border-primary focus:bg-card"
        />
      </div>

      {chips?.map((c) => (
        <button
          key={c.value}
          type="button"
          onClick={() => onChip?.(c.value)}
          className={`px-2.5 py-1 rounded-full border text-xs font-medium transition-colors ${
            active === c.value
              ? "bg-foreground border-foreground text-background"
              : "bg-card text-muted-foreground hover:border-muted-foreground/40"
          }`}
        >
          {c.label}
        </button>
      ))}

      {right && <div className="ml-auto flex items-center gap-2">{right}</div>}
    </div>
  );
}
