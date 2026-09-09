/**
 * Point d'entrée serverless Vercel pour toute l'API.
 *
 * Vercel route TOUT `/api/*` (et `/api`) vers cette fonction catch-all.
 * On réutilise l'application Express existante telle quelle : une instance
 * Express est un handler `(req, res)` valide pour le runtime Node de Vercel.
 *
 * Le job de relances automatiques (ex-setInterval de server/index.js) est
 * porté sur un Vercel Cron → voir api/cron/relances.js + vercel.json.
 */
import { createApp } from '../server/src/app.js';

export default createApp();
