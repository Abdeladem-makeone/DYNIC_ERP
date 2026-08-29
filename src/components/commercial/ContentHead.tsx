import { ReactNode } from "react";

/**
 * En-tête de section repris du prototype « DYNIC — Gestion commerciale » (.content-head).
 * Titre + sous-titre optionnel à gauche, zone d'actions à droite.
 */
export function ContentHead({
  title,
  subtitle,
  back,
  children,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  /** lien / bouton retour affiché au-dessus du titre */
  back?: ReactNode;
  /** actions (boutons) alignées à droite */
  children?: ReactNode;
}) {
  return (
    <div className="flex items-end justify-between gap-4 mb-4 flex-wrap">
      <div className="min-w-0">
        {back && <div className="mb-1">{back}</div>}
        <h2 className="text-[22px] font-semibold tracking-[-0.015em] text-foreground leading-tight">
          {title}
        </h2>
        {subtitle && (
          <p className="mt-1 text-[13px] text-muted-foreground">{subtitle}</p>
        )}
      </div>
      {children && <div className="flex items-center gap-2 flex-wrap">{children}</div>}
    </div>
  );
}
