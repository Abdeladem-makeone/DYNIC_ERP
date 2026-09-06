import nodemailer from 'nodemailer';
import { prisma } from '../db.js';

// ═════════════════════════════════════════════════════════════════════════════
// Envoi email (M6) — transport SMTP configuré dans Company.
// ═════════════════════════════════════════════════════════════════════════════

const err = (message, status) => Object.assign(new Error(message), { status });

/** Retourne { transport, from, dryRun } ou lève 422 si SMTP non configuré. */
async function buildTransport() {
  const company = await prisma.company.findFirst();
  const actif = company?.smtpActif && company?.smtpHost && company?.smtpUser;
  if (!actif) {
    throw err('SMTP non configuré — renseignez le serveur d\'envoi dans Paramètres → Société.', 422);
  }

  const from = `"${company.nom || 'DYNIC'}" <${company.smtpUser}>`;

  // En test (ou dry-run explicite) : on ne contacte aucun serveur réel.
  if (process.env.NODE_ENV === 'test' || process.env.SMTP_DRY_RUN === '1') {
    return { transport: nodemailer.createTransport({ jsonTransport: true }), from, dryRun: true };
  }

  const port = Number(company.smtpPort) || 587;
  return {
    transport: nodemailer.createTransport({
      host:   company.smtpHost,
      port,
      secure: port === 465,
      auth:   { user: company.smtpUser, pass: company.smtpPass || undefined },
    }),
    from,
    dryRun: false,
  };
}

/**
 * Envoie un document (devis/facture) en pièce jointe PDF.
 * @param {{ destinataire:string, sujet:string, corps:string,
 *           pieceJointe:{ filename:string, content:Buffer } }} p
 */
export async function envoyerEmail({ destinataire, sujet, corps, pieceJointe }) {
  if (!destinataire) throw err('Aucune adresse email destinataire.', 422);
  const { transport, from, dryRun } = await buildTransport();

  const info = await transport.sendMail({
    from,
    to:      destinataire,
    subject: sujet,
    text:    corps,
    attachments: pieceJointe
      ? [{ filename: pieceJointe.filename, content: pieceJointe.content, contentType: 'application/pdf' }]
      : [],
  });

  return { messageId: info.messageId, dryRun };
}
