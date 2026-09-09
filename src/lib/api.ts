// En développement : "" → Vite proxy vers localhost:3000
// En production    : VITE_API_URL = https://dynic-backend.up.railway.app
export const API_BASE = (import.meta.env.VITE_API_URL ?? "").replace(/\/$/, "");

function getToken(): string | null {
  return sessionStorage.getItem("accessToken");
}

/** Erreur réseau (serveur injoignable) — distincte d'un 4xx/5xx applicatif. */
export class NetworkError extends Error {
  code = "NETWORK" as const;
  constructor() {
    super("Connexion au serveur perdue — vérifiez votre réseau puis réessayez.");
    this.name = "NetworkError";
  }
}

/** Signale une session expirée sans redirection brutale (UX-1). */
function notifySessionExpired() {
  sessionStorage.removeItem("accessToken");
  window.dispatchEvent(new CustomEvent("dynic:session-expired"));
}

// ─── Refresh silencieux (évite les doublons de requête) ──────────────────────

let _refreshing: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  if (_refreshing) return _refreshing;
  _refreshing = fetch(`${API_BASE}/api/auth/refresh`, { method: "POST", credentials: "include" })
    .then(async (res) => {
      if (!res.ok) {
        notifySessionExpired();
        return null;
      }
      const { accessToken } = await res.json();
      sessionStorage.setItem("accessToken", accessToken);
      return accessToken as string;
    })
    .catch(() => {
      notifySessionExpired();
      return null;
    })
    .finally(() => { _refreshing = null; });
  return _refreshing;
}

// ─── Fetch de base avec Bearer token + retry automatique sur 401 ─────────────

export const apiFetch = async (path: string, init?: RequestInit): Promise<Response> => {
  const token = getToken();
  const buildHeaders = (t: string | null): Record<string, string> => ({
    ...(init?.headers as Record<string, string> | undefined),
    ...(t ? { Authorization: `Bearer ${t}` } : {}),
  });

  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      credentials: "include",
      ...init,
      headers: buildHeaders(token),
    });
  } catch {
    // fetch ne rejette que sur erreur réseau/CORS, jamais sur un statut HTTP.
    window.dispatchEvent(new CustomEvent("dynic:network-error"));
    throw new NetworkError();
  }

  // Token expiré → refresh silencieux puis retry
  if (res.status === 401) {
    const newToken = await refreshAccessToken();
    if (!newToken) return res; // modale de reconnexion déjà déclenchée
    try {
      return await fetch(`${API_BASE}${path}`, {
        credentials: "include",
        ...init,
        headers: buildHeaders(newToken),
      });
    } catch {
      window.dispatchEvent(new CustomEvent("dynic:network-error"));
      throw new NetworkError();
    }
  }

  return res;
};

/**
 * Helper typé : fetch + parse JSON + gestion d'erreur.
 * Lance une Error si la réponse n'est pas ok.
 */
export async function apiGet<T = unknown>(path: string): Promise<T> {
  const res = await apiFetch(path);
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error((err as { error?: string }).error || `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export async function apiPost<T = unknown>(path: string, body: unknown): Promise<T> {
  const res = await apiFetch(path, {
    method:  "POST",
    headers: { "Content-Type": "application/json" },
    body:    JSON.stringify(body),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error((err as { error?: string }).error || `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export async function apiPut<T = unknown>(path: string, body: unknown): Promise<T> {
  const res = await apiFetch(path, {
    method:  "PUT",
    headers: { "Content-Type": "application/json" },
    body:    JSON.stringify(body),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error((err as { error?: string }).error || `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export async function apiPatch<T = unknown>(path: string, body: unknown): Promise<T> {
  const res = await apiFetch(path, {
    method:  "PATCH",
    headers: { "Content-Type": "application/json" },
    body:    JSON.stringify(body),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error((err as { error?: string }).error || `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export async function apiDelete(path: string): Promise<void> {
  const res = await apiFetch(path, { method: "DELETE" });
  if (!res.ok && res.status !== 204) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error((err as { error?: string }).error || `HTTP ${res.status}`);
  }
}
