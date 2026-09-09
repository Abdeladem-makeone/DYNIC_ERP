/**
 * Vercel Cron — relances de factures échues (J+7 / J+15).
 * Remplace le setInterval de server/index.js (impossible en serverless).
 * Planifié dans vercel.json ("crons"). Vercel appelle ce endpoint avec
 * `Authorization: Bearer <CRON_SECRET>` si la variable CRON_SECRET est définie.
 */
import { runRelances } from '../../server/src/jobs/relances.js';

export default async function handler(req, res) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.authorization !== `Bearer ${secret}`) {
    return res.status(401).json({ error: 'Non autorisé' });
  }
  try {
    const result = await runRelances();
    return res.status(200).json({ ok: true, ...result });
  } catch (e) {
    return res.status(500).json({ ok: false, error: e?.message ?? String(e) });
  }
}
