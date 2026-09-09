/**
 * Point d'entrée serverless Vercel pour toute l'API.
 *
 * `vercel.json` réécrit `/api/(.*)` → `/api` : Vercel invoque cette fonction
 * pour toutes les routes de l'API. Selon la version de la plateforme, `req.url`
 * arrive soit préfixé (`/api/auth/login`) soit sans préfixe (`/auth/login`) :
 * on rétablit le préfixe si besoin, puis on délègue à l'app Express existante
 * (une instance Express est un handler `(req, res)` valide).
 *
 * Le job de relances (ex-setInterval de server/index.js) est porté sur un
 * Vercel Cron → api/cron/relances.js + "crons" dans vercel.json.
 */
import { createApp } from '../server/src/app.js';

const app = createApp();

export default function handler(req, res) {
  if (req.url === '/' || req.url === '') {
    req.url = '/api';
  } else if (!req.url.startsWith('/api/') && req.url !== '/api') {
    req.url = '/api' + req.url;
  }
  return app(req, res);
}
