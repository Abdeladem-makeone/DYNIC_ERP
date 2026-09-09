import { Router }        from 'express';
import { prisma }        from '../db.js';
import { facturesService } from '../services/factures.service.js';
import { verifyJWT }     from '../middleware/verifyJWT.js';
import { checkRole }     from '../middleware/checkRole.js';

const router = Router();
router.use(verifyJWT);

// ─── GET /api/paiements ───────────────────────────────────────────────────────
// Liste tous les paiements (vue globale Finance > Paiements)

router.get('/', checkRole('finance', 'read'), async (req, res, next) => {
  try {
    const page   = parseInt(req.query.page)   || 1;
    const limit  = parseInt(req.query.limit)  || 20;
    const skip   = (page - 1) * limit;
    const mode   = req.query.mode;     // filtre optionnel ex: VIREMENT
    const debut  = req.query.debut;    // date ISO
    const fin    = req.query.fin;

    const where = {
      ...(mode  && { mode }),
      ...(debut || fin ? {
        date: {
          ...(debut && { gte: new Date(debut) }),
          ...(fin   && { lte: new Date(fin + 'T23:59:59') }),
        },
      } : {}),
    };

    const [data, total] = await Promise.all([
      prisma.paiement.findMany({
        where,
        skip, take: limit,
        orderBy: { date: 'desc' },
        include: {
          facture: {
            select: {
              id:     true,
              numero: true,
              client: { select: { id: true, nom: true } },
            },
          },
        },
      }),
      prisma.paiement.count({ where }),
    ]);

    res.json({ data, total, page, pages: Math.ceil(total / limit) });
  } catch (e) { next(e); }
});

// ─── POST /api/paiements ──────────────────────────────────────────────────────
// Enregistre un paiement sur une facture — délègue à facturesService.addPaiement

router.post('/', checkRole('finance', 'write'), async (req, res, next) => {
  try {
    const { factureId, montant, mode, date, reference, notes } = req.body;
    if (!factureId) {
      return res.status(400).json({ error: 'factureId est requis' });
    }
    const result = await facturesService.addPaiement(factureId, { montant, mode, date, reference, notes });
    res.status(201).json(result);
  } catch (e) { next(e); }
});

// ─── DELETE /api/paiements/:id ────────────────────────────────────────────────
// Supprime un paiement et recalcule le statut de la facture

router.delete('/:id', checkRole('finance', 'write'), async (req, res, next) => {
  try {
    await facturesService.deletePaiement(req.params.id);
    res.status(204).end();
  } catch (e) { next(e); }
});

export default router;
