import {
  createContext, useContext, useState, useEffect, useCallback,
  type ReactNode,
} from 'react';

// ─── Types ────────────────────────────────────────────────────────────────────

interface UserRole {
  id:          string;
  nom:         string;
  permissions: Record<string, string>;
}

export interface AuthUser {
  id:     string;
  email:  string;
  nom:    string;
  prenom: string | null;
  avatar: string | null;
  role:   UserRole;
}

interface AuthState {
  user:        AuthUser | null;
  accessToken: string | null;
  loading:     boolean;
}

interface AuthContextValue extends AuthState {
  login:       (email: string, password: string) => Promise<void>;
  register:    (data: RegisterData) => Promise<void>;
  logout:      () => Promise<void>;
  refreshUser: () => Promise<void>;
  hasPermission: (module: string, level?: 'read' | 'write' | 'full') => boolean;
}

interface RegisterData {
  email:    string;
  password: string;
  nom:      string;
  prenom?:  string;
  roleId?:  string;
}

// ─── Context ──────────────────────────────────────────────────────────────────

const AuthContext = createContext<AuthContextValue | null>(null);

const LEVELS: Record<string, number> = { none: 0, read: 1, write: 2, full: 3 };

// ─── Provider ─────────────────────────────────────────────────────────────────

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({
    user:        null,
    accessToken: sessionStorage.getItem('accessToken'),
    loading:     true,
  });

  // ── Refresh silencieux via cookie httpOnly ─────────────────────────────────

  const tryRefresh = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/refresh', {
        method:      'POST',
        credentials: 'include',
      });
      if (!res.ok) throw new Error('refresh failed');

      const { accessToken } = await res.json();
      sessionStorage.setItem('accessToken', accessToken);

      const meRes = await fetch('/api/auth/me', {
        headers:     { Authorization: `Bearer ${accessToken}` },
        credentials: 'include',
      });
      if (meRes.ok) {
        const { user } = await meRes.json();
        setState({ user, accessToken, loading: false });
      } else {
        setState({ user: null, accessToken: null, loading: false });
      }
    } catch {
      sessionStorage.removeItem('accessToken');
      setState({ user: null, accessToken: null, loading: false });
    }
  }, []);

  // ── Restaurer la session au montage ───────────────────────────────────────

  useEffect(() => {
    const restore = async () => {
      const token = sessionStorage.getItem('accessToken');
      if (!token) { setState(s => ({ ...s, loading: false })); return; }

      try {
        const res = await fetch('/api/auth/me', {
          headers:     { Authorization: `Bearer ${token}` },
          credentials: 'include',
        });
        if (res.ok) {
          const { user } = await res.json();
          setState({ user, accessToken: token, loading: false });
        } else {
          await tryRefresh();
        }
      } catch {
        setState(s => ({ ...s, loading: false }));
      }
    };
    restore();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Login ──────────────────────────────────────────────────────────────────

  const login = useCallback(async (email: string, password: string) => {
    const res = await fetch('/api/auth/login', {
      method:      'POST',
      headers:     { 'Content-Type': 'application/json' },
      body:        JSON.stringify({ email, password }),
      credentials: 'include',
    });

    const contentType = res.headers.get('content-type') ?? '';
    if (!contentType.includes('application/json')) {
      throw new Error('Serveur indisponible — lance `npm run dev:full`');
    }

    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Identifiants invalides');

    sessionStorage.setItem('accessToken', data.accessToken);
    try { localStorage.setItem('dynic:lastEmail', email); } catch { /* quota / private mode */ }
    setState({ user: data.user, accessToken: data.accessToken, loading: false });
  }, []);

  // ── Register (puis auto-login) ─────────────────────────────────────────────

  const register = useCallback(async (data: RegisterData) => {
    const res = await fetch('/api/auth/register', {
      method:      'POST',
      headers:     { 'Content-Type': 'application/json' },
      body:        JSON.stringify(data),
      credentials: 'include',
    });

    const contentType = res.headers.get('content-type') ?? '';
    if (!contentType.includes('application/json')) {
      throw new Error('Serveur indisponible — lance `npm run dev:full`');
    }

    const json = await res.json();
    if (!res.ok) throw new Error(json.error || "Erreur lors de l'inscription");

    // Auto-login après inscription réussie
    await login(data.email, data.password);
  }, [login]);

  // ── Logout ─────────────────────────────────────────────────────────────────

  const logout = useCallback(async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
    } catch { /* ignore */ }
    sessionStorage.removeItem('accessToken');
    setState({ user: null, accessToken: null, loading: false });
  }, []);

  // ── refreshUser — re-fetch /api/auth/me et met à jour le state ─────────────

  const refreshUser = useCallback(async () => {
    const token = sessionStorage.getItem('accessToken');
    if (!token) return;
    try {
      const res = await fetch('/api/auth/me', {
        headers:     { Authorization: `Bearer ${token}` },
        credentials: 'include',
      });
      if (res.ok) {
        const { user } = await res.json();
        setState(s => ({ ...s, user }));
      }
    } catch { /* ignore */ }
  }, []);

  // ── hasPermission ──────────────────────────────────────────────────────────

  const hasPermission = useCallback(
    (module: string, level: 'read' | 'write' | 'full' = 'read') => {
      if (!state.user) return false;
      const perms     = state.user.role.permissions ?? {};
      const userLevel = LEVELS[perms[module] ?? 'none'] ?? 0;
      return userLevel >= (LEVELS[level] ?? 1);
    },
    [state.user],
  );

  return (
    <AuthContext.Provider value={{ ...state, login, register, logout, refreshUser, hasPermission }}>
      {children}
    </AuthContext.Provider>
  );
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

export const useAuth = (): AuthContextValue => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth doit être utilisé dans <AuthProvider>');
  return ctx;
};
