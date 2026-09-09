import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';

interface Props {
  children: React.ReactNode;
  module?: string;
  level?: 'read' | 'write' | 'full';
}

/**
 * Redirige vers /login si non authentifié.
 * Optionnel : vérifie aussi la permission sur un module précis.
 */
export function ProtectedRoute({ children, module, level = 'read' }: Props) {
  const { user, loading } = useAuth();
  const location = useLocation();

  // Pendant la restauration de session
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3 text-muted-foreground">
          <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          <span className="text-sm">Chargement…</span>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (module && !hasModuleAccess(user, module, level)) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <p className="text-2xl font-bold text-destructive mb-2">Accès refusé</p>
          <p className="text-muted-foreground">
            Tu n'as pas la permission d'accéder à ce module.
          </p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}

// Fonction pure (pas un hook) — vérifie le niveau de permission sur un module.
function hasModuleAccess(
  user: NonNullable<ReturnType<typeof useAuth>['user']>,
  module: string,
  level: string,
) {
  const LEVELS: Record<string, number> = { none: 0, read: 1, write: 2, full: 3 };
  const perms     = user.role.permissions ?? {};
  const userLevel = LEVELS[perms[module] ?? 'none'] ?? 0;
  return userLevel >= (LEVELS[level] ?? 1);
}
