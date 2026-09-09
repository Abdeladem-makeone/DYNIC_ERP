/**
 * Point d'entrée serverless Vercel — catch-all pour TOUTES les routes /api/*.
 *
 * `[...path].js` (catch-all requis) est routé par Vercel pour n'importe quelle
 * profondeur : /api/x, /api/x/y, /api/x/y/z. On délègue à l'app Express
 * existante (une instance Express est un handler `(req, res)` valide).
 * `req.url` arrive préfixé `/api/...` ; filet de sécurité si la plateforme
 * le retirait un jour.
 *
 * Le job de relances est porté sur un Vercel Cron → api/cron/relances.js.
 */
import { createApp } from '../server/src/app.js';

const app = createApp();

export default function handler(req, res) {
  if (!req.url || req.url === '/') {
    req.url = '/api';
  } else if (!req.url.startsWith('/api')) {
    req.url = '/api' + (req.url.startsWith('/') ? '' : '/') + req.url;
  }
  return app(req, res);
}
