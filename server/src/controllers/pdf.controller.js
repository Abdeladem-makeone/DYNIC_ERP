import { prisma }        from '../db.js';
import { generatePdf }  from '../utils/pdf.js';
import { companyService } from '../services/company.service.js';

// Champs communs à inclure pour la génération PDF
const INCLUDE_LIGNES = { orderBy: { ordre: 'asc' } };

export const pdfController = {

  async facture(req, res, next) {
    try {
      const doc = await prisma.facture.findUnique({
        where:   { id: req.params.id },
        include: {
          client: true,
          lignes: INCLUDE_LIGNES,
        },
      });
      if (!doc) return res.status(404).json({ error: 'Facture introuvable' });

      const company = await companyService.get();
      const buffer  = await generatePdf({ type: 'facture', doc, company });

      res.setHeader('Content-Type',        'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="Facture-${doc.numero}.pdf"`);
      res.setHeader('Content-Length',       buffer.length);
      res.end(buffer);
    } catch (e) { next(e); }
  },

  async devis(req, res, next) {
    try {
      const doc = await prisma.devis.findUnique({
        where:   { id: req.params.id },
        include: {
          client: true,
          lignes: INCLUDE_LIGNES,
        },
      });
      if (!doc) return res.status(404).json({ error: 'Devis introuvable' });

      const company = await companyService.get();
      const buffer  = await generatePdf({ type: 'devis', doc, company });

      res.setHeader('Content-Type',        'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="Devis-${doc.numero}.pdf"`);
      res.setHeader('Content-Length',       buffer.length);
      res.end(buffer);
    } catch (e) { next(e); }
  },
};
