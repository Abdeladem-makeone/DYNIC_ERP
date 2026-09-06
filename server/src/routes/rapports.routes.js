import { Router } from 'express';
import { rapportsService } from '../services/rapports.service.js';
import { verifyJWT } from '../middleware/verifyJWT.js';
import { checkRole } from '../middleware/checkRole.js';

const router = Router();
router.use(verifyJWT);

// GET /api/rapports/journal-ventes?debut=&fin=
router.get('/journal-ventes', checkRole('finance', 'read'), async (req, res, next) => {
  try {
    res.json(await rapportsService.journalVentes({ debut: req.query.debut, fin: req.query.fin }));
  } catch (e) { next(e); }
});

// GET /api/rapports/aging-clients?date=
router.get('/aging-clients', checkRole('finance', 'read'), async (req, res, next) => {
  try {
    res.json(await rapportsService.agingClients({ date: req.query.date }));
  } catch (e) { next(e); }
});

// GET /api/rapports/ca?debut=&fin=&group=mois|client
router.get('/ca', checkRole('finance', 'read'), async (req, res, next) => {
  try {
    const group = req.query.group === 'client' ? 'client' : 'mois';
    res.json(await rapportsService.caParPeriode({ debut: req.query.debut, fin: req.query.fin, group }));
  } catch (e) { next(e); }
});

// GET /api/rapports/tva?annee=&mois=
router.get('/tva', checkRole('finance', 'read'), async (req, res, next) => {
  try {
    res.json(await rapportsService.tvaDeclaration({ annee: req.query.annee, mois: req.query.mois }));
  } catch (e) { next(e); }
});

export default router;
