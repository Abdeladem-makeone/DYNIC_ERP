import { prisma } from '../db.js';

// ═════════════════════════════════════════════════════════════════════════════
// WhatsApp — Meta Cloud API (graph.facebook.com). Config dans Company.
// En NODE_ENV=test ou WHATSAPP_DRY_RUN=1 : aucun appel réseau (ids simulés).
// ═════════════════════════════════════════════════════════════════════════════

const GRAPH = 'https://graph.facebook.com/v21.0';
const err = (message, status) => Object.assign(new Error(message), { status });

/**
 * Normalise un numéro marocain / international vers le format E.164 sans « + ».
 *  "0612-34 56 78" → "212612345678" ; "+212612345678" → "212612345678"
 */
export function normaliserNumero(tel) {
  if (!tel) return null;
  let d = String(tel).replace(/[^\d+]/g, '');
  if (d.startsWith('+')) d = d.slice(1);
  else if (d.startsWith('00')) d = d.slice(2);
  else if (d.startsWith('0')) d = `212${d.slice(1)}`;      // national MA → +212
  else if (d.length === 9) d = `212${d}`;                   // 9 chiffres sans indicatif
  return /^\d{8,15}$/.test(d) ? d : null;
}

/** Lien click-to-chat — toujours disponible, sans configuration. */
export function lienClicToChat(tel, texte = '') {
  const num = normaliserNumero(tel);
  if (!num) throw err('Numéro de téléphone invalide.', 422);
  return `https://wa.me/${num}${texte ? `?text=${encodeURIComponent(texte)}` : ''}`;
}

async function config() {
  const c = await prisma.company.findFirst();
  const ok = c?.whatsappActif && c?.whatsappPhoneId && c?.whatsappToken;
  if (!ok) throw err('WhatsApp non configuré — renseignez l’API Cloud dans Paramètres → Société.', 422);
  return { phoneId: c.whatsappPhoneId, token: c.whatsappToken, nom: c.nom || 'DYNIC' };
}

const dryRun = () => process.env.NODE_ENV === 'test' || process.env.WHATSAPP_DRY_RUN === '1';

async function graph(path, { token, body, method = 'POST' }) {
  const res = await fetch(`${GRAPH}/${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw err(`WhatsApp API : ${data?.error?.message || res.statusText}`, res.status === 401 ? 422 : 502);
  }
  return data;
}

/** Envoie un message texte simple. */
export async function envoyerTexte({ to, texte }) {
  const num = normaliserNumero(to);
  if (!num) throw err('Numéro de téléphone destinataire invalide.', 422);
  const cfg = await config();

  if (dryRun()) return { dryRun: true, to: num, messageId: `wamid.DRYRUN.${Date.now()}` };

  const data = await graph(`${cfg.phoneId}/messages`, {
    token: cfg.token,
    body: { messaging_product: 'whatsapp', to: num, type: 'text', text: { preview_url: true, body: texte } },
  });
  return { dryRun: false, to: num, messageId: data?.messages?.[0]?.id ?? null };
}

/** Téléverse un média puis envoie un message document (PDF). */
export async function envoyerDocument({ to, buffer, filename, legende }) {
  const num = normaliserNumero(to);
  if (!num) throw err('Numéro de téléphone destinataire invalide.', 422);
  const cfg = await config();

  if (dryRun()) return { dryRun: true, to: num, mediaId: 'MEDIA_DRYRUN', messageId: `wamid.DRYRUN.${Date.now()}` };

  // 1) upload média (multipart)
  const form = new FormData();
  form.append('messaging_product', 'whatsapp');
  form.append('type', 'application/pdf');
  form.append('file', new Blob([buffer], { type: 'application/pdf' }), filename);
  const up = await fetch(`${GRAPH}/${cfg.phoneId}/media`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${cfg.token}` },
    body: form,
  });
  const upData = await up.json().catch(() => ({}));
  if (!up.ok) throw err(`WhatsApp média : ${upData?.error?.message || up.statusText}`, 502);

  // 2) message document
  const data = await graph(`${cfg.phoneId}/messages`, {
    token: cfg.token,
    body: {
      messaging_product: 'whatsapp',
      to: num,
      type: 'document',
      document: { id: upData.id, filename, caption: legende || undefined },
    },
  });
  return { dryRun: false, to: num, mediaId: upData.id, messageId: data?.messages?.[0]?.id ?? null };
}
