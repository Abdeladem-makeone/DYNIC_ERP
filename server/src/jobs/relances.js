import { prisma } from '../db.js';
import { createNotif, getAdminUserIds } from '../utils/notif.js';
import { envoiService } from '../services/envoi.service.js';

// Paliers de relance : nombre de jours après l'échéance.
const PALIERS = (process.env.RELANCE_PALIERS || '7,15')
  .split(',').map((n) => parseInt(n.trim(), 10)).filter(Boolean);

const STATUTS_RELANCABLES = ['ENVOYEE', 'EN_ATTENTE', 'PARTIELLEMENT_PAYEE', 'EN_RETARD'];

const memeJour = (a, b) => a && b && new Date(a).toDateString() === new Date(b).toDateString();

/**
 * Parcourt les factures échues non soldées ; à J+7 et J+15 crée une notification
 * admin + (si possible) un email de relance, et marque la facture EN_RETARD.
 * @returns {Promise<{ examinees:number, relancees:number }>}
 */
export async function runRelances(now = new Date()) {
  const factures = await prisma.facture.findMany({
    where: {
      statut:   { in: STATUTS_RELANCABLES },
      echeance: { lt: now },
    },
    include: { client: { select: { nom: true, email: true, telephone: true } } },
  });

  const adminIds = await getAdminUserIds();
  let relancees = 0;

  for (const f of factures) {
    const joursRetard = Math.floor((now - new Date(f.echeance)) / 86400000);
    if (!PALIERS.includes(joursRetard)) continue;
    if (memeJour(f.derniereRelance, now)) continue;

    const reste = Number(f.total) - Number(f.montantPaye);

    await createNotif(adminIds, {
      type:    'warning',
      titre:   `Relance facture ${f.numero}`,
      message: `${f.client?.nom ?? ''} — ${joursRetard} j de retard, ${reste.toLocaleString('fr-MA')} MAD dus.`,
      lien:    '/finance/facturation',
    });

    if (f.client?.email) {
      try { await envoiService.relancerFacture(f.id); } catch { /* email best-effort */ }
    }
    if (f.client?.telephone) {
      try { await envoiService.relancerFactureWhatsApp(f.id); } catch { /* WhatsApp best-effort (non configuré, etc.) */ }
    }

    await prisma.facture.update({
      where: { id: f.id },
      data:  {
        derniereRelance: now,
        ...(f.statut === 'PARTIELLEMENT_PAYEE' ? {} : { statut: 'EN_RETARD' }),
      },
    });
    relancees++;
  }

  return { examinees: factures.length, relancees };
}

/** Planificateur simple : 1er passage 30 s après le boot, puis toutes les 24 h. */
export function startRelancesScheduler() {
  if (process.env.NODE_ENV === 'test') return;
  const JOUR = 24 * 3600 * 1000;
  const tick = () => {
    runRelances()
      .then((r) => r.relancees && console.log(`[relances] ${r.relancees} facture(s) relancée(s)`))
      .catch((e) => console.error('[relances]', e.message));
    setTimeout(tick, JOUR);
  };
  setTimeout(tick, 30_000).unref?.();
}
