// En développement : "" → Vite proxy vers localhost:3000
// En production    : VITE_API_URL = https://dynic-backend.up.railway.app
export const API_BASE = (import.meta.env.VITE_API_URL ?? "").replace(/\/$/, "");

export const apiFetch = (path: string, init?: RequestInit) =>
  fetch(`${API_BASE}${path}`, init);
