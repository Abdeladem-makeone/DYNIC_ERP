import { prisma } from '../db.js';
import { generatePdf } from '../utils/pdf.js';
import { companyService } from './company.service.js';
import { facturesService } from './factures.service.js';
import { envoyerEmail } from './email.service.js';
import { envoyerDocument as waDocument, envoyerTexte as waTexte, lienClicToChat } from './whatsapp.service.js';

const err = (message, status) => Object.assign(new Error(message), { status });

const fmtMad = (n) => Number(n ?? 0).toLocaleString('fr-MA', { minimumFractionDigits: 2 });

export const envoiService = {

  /** Envoie le devis par email + passe BROUILLON → ENVOYE, trace `envoyeLe`. */
  async envoyerDevis(id) {
    const doc = await prisma.devis.findUnique({
      where:   { id },
      include: { client: true, lignes: { orderBy: { ordre: 'asc' } } },
    });
    if (!doc) throw err('Devis introuvable', 404);
    if (!doc.client?.email) throw err('Le client n\'a pas d\'adresse email — renseignez-la dans sa fiche.', 422);

    const company = await companyService.get();
    const pdf = await generatePdf({ type: 'devis', doc, company });

    const res = await envoyerEmail({
      destinataire: doc.client.email,
      sujet: `Devis ${doc.numero} — ${company.nom || 'DYNIC'}`,
      corps:
        `Bonjour,\n\n` +
        `Veuillez trouver ci-joint notre devis ${doc.numero} d'un montant de ${fmtMad(doc.total)} ${company.devise || 'MAD'} TTC.\n` +
        `${company.mentionsDevis || ''}\n\n` +
        `Cordialement,\n${company.nom || 'DYNIC'}`,
      pieceJointe: { filename: `Devis-${doc.numero}.pdf`, content: pdf },
    });

    const updated = await prisma.devis.update({
      where: { id },
      data:  { envoyeLe: new Date(), ...(doc.statut === 'BROUILLON' ? { statut: 'ENVOYE' } : {}) },
    });
    return { ...updated, _email: res };
  },

  /** Envoie la facture par email ; BROUILLON → ENVOYEE via le service (stock + compta). */
  async envoyerFacture(id) {
    const doc = await prisma.facture.findUnique({
      where:   { id },
      include: { client: true, lignes: { orderBy: { ordre: 'asc' } } },
    });
    if (!doc) throw err('Facture introuvable', 404);
    if (!doc.client?.email) throw err('Le client n\'a pas d\'adresse email — renseignez-la dans sa fiche.', 422);

    const company = await companyService.get();
    const pdf = await generatePdf({ type: 'facture', doc, company });

    const res = await envoyerEmail({
      destinataire: doc.client.email,
      sujet: `Facture ${doc.numero} — ${company.nom || 'DYNIC'}`,
      corps:
        `Bonjour,\n\n` +
        `Veuillez trouver ci-joint la facture ${doc.numero} d'un montant de ${fmtMad(doc.total)} ${company.devise || 'MAD'} TTC` +
        `${doc.echeance ? `, à régler avant le ${new Date(doc.echeance).toLocaleDateString('fr-FR')}` : ''}.\n\n` +
        `Cordialement,\n${company.nom || 'DYNIC'}`,
      pieceJointe: { filename: `Facture-${doc.numero}.pdf`, content: pdf },
    });

    if (doc.statut === 'BROUILLON') {
      await facturesService.update(id, { statut: 'ENVOYEE' });
    }
    const updated = await prisma.facture.update({ where: { id }, data: { envoyeLe: new Date() } });
    return { ...updated, _email: res };
  },

  // ── WhatsApp ─────────────────────────────────────────────────────────────

  /** Envoie le devis par WhatsApp (PDF + message), trace `envoyeLe`. */
  async envoyerDevisWhatsApp(id) {
    const doc = await prisma.devis.findUnique({
      where: { id }, include: { client: true, lignes: { orderBy: { ordre: 'asc' } } },
    });
    if (!doc) throw err('Devis introuvable', 404);
    if (!doc.client?.telephone) throw err('Le client n\'a pas de numéro de téléphone.', 422);

    const company = await companyService.get();
    const pdf = await generatePdf({ type: 'devis', doc, company });
    const res = await waDocument({
      to: doc.client.telephone,
      buffer: pdf,
      filename: `Devis-${doc.numero}.pdf`,
      legende: `Devis ${doc.numero} — ${fmtMad(doc.total)} ${company.devise || 'MAD'} TTC. ${company.nom || 'DYNIC'}`,
    });

    const updated = await prisma.devis.update({
      where: { id },
      data:  { envoyeLe: new Date(), ...(doc.statut === 'BROUILLON' ? { statut: 'ENVOYE' } : {}) },
    });
    return { ...updated, _whatsapp: res };
  },

  /** Envoie la facture par WhatsApp ; BROUILLON → ENVOYEE via le service. */
  async envoyerFactureWhatsApp(id) {
    const doc = await prisma.facture.findUnique({
      where: { id }, include: { client: true, lignes: { orderBy: { ordre: 'asc' } } },
    });
    if (!doc) throw err('Facture introuvable', 404);
    if (!doc.client?.telephone) throw err('Le client n\'a pas de numéro de téléphone.', 422);

    const company = await companyService.get();
    const pdf = await generatePdf({ type: 'facture', doc, company });
    const echeance = doc.echeance ? `, à régler avant le ${new Date(doc.echeance).toLocaleDateString('fr-FR')}` : '';
    const res = await waDocument({
      to: doc.client.telephone,
      buffer: pdf,
      filename: `Facture-${doc.numero}.pdf`,
      legende: `Facture ${doc.numero} — ${fmtMad(doc.total)} ${company.devise || 'MAD'} TTC${echeance}. ${company.nom || 'DYNIC'}`,
    });

    if (doc.statut === 'BROUILLON') {
      await facturesService.update(id, { statut: 'ENVOYEE' });
    }
    const updated = await prisma.facture.update({ where: { id }, data: { envoyeLe: new Date() } });
    return { ...updated, _whatsapp: res };
  },

  /** Lien wa.me pré-rempli pour un document (aucune configuration requise). */
  async lienWhatsApp(type, id) {
    const model = type === 'devis' ? prisma.devis : prisma.facture;
    const doc = await model.findUnique({ where: { id }, include: { client: true } });
    if (!doc) throw err('Document introuvable', 404);
    if (!doc.client?.telephone) throw err('Le client n\'a pas de numéro de téléphone.', 422);
    const company = await companyService.get();
    const label = type === 'devis' ? 'devis' : 'facture';
    const texte = `Bonjour, voici votre ${label} ${doc.numero} d'un montant de ${fmtMad(doc.total)} ${company.devise || 'MAD'} TTC. ${company.nom || 'DYNIC'}`;
    return { lien: lienClicToChat(doc.client.telephone, texte), numero: doc.client.telephone };
  },

  /** Relance email d'une facture échue (n'altère pas le statut). */
  async relancerFacture(id) {
    const doc = await prisma.facture.findUnique({ where: { id }, include: { client: true, lignes: { orderBy: { ordre: 'asc' } } } });
    if (!doc?.client?.email) throw err('Client sans email', 422);

    const company = await companyService.get();
    const pdf = await generatePdf({ type: 'facture', doc, company });
    const reste = Number(doc.total) - Number(doc.montantPaye);
    const joursRetard = doc.echeance ? Math.floor((Date.now() - new Date(doc.echeance)) / 86400000) : 0;

    return envoyerEmail({
      destinataire: doc.client.email,
      sujet: `Relance — Facture ${doc.numero} en retard de ${joursRetard} j`,
      corps:
        `Bonjour,\n\n` +
        `Sauf erreur de notre part, la facture ${doc.numero} (${fmtMad(reste)} ${company.devise || 'MAD'} restant dû) ` +
        `est échue depuis ${joursRetard} jours. Merci de procéder au règlement dans les meilleurs délais.\n\n` +
        `Cordialement,\n${company.nom || 'DYNIC'}`,
      pieceJointe: { filename: `Facture-${doc.numero}.pdf`, content: pdf },
    });
  },

  /** Relance WhatsApp (texte) d'une facture échue. */
  async relancerFactureWhatsApp(id) {
    const doc = await prisma.facture.findUnique({ where: { id }, include: { client: true } });
    if (!doc?.client?.telephone) throw err('Client sans numéro de téléphone', 422);
    const company = await companyService.get();
    const reste = Number(doc.total) - Number(doc.montantPaye);
    const joursRetard = doc.echeance ? Math.floor((Date.now() - new Date(doc.echeance)) / 86400000) : 0;
    return waTexte({
      to: doc.client.telephone,
      texte:
        `Bonjour, la facture ${doc.numero} (${fmtMad(reste)} ${company.devise || 'MAD'} restant dû) ` +
        `est échue depuis ${joursRetard} jours. Merci de régulariser. — ${company.nom || 'DYNIC'}`,
    });
  },
};
