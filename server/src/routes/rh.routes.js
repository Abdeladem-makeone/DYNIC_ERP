import { Router } from 'express';
import { rhService } from '../services/rh.service.js';
import { verifyJWT } from '../middleware/verifyJWT.js';
import { checkRole } from '../middleware/checkRole.js';
import { validate }  from '../middleware/validate.js';
import { congeCreateSchema, congeDecisionSchema, contratCreateSchema } from '../schemas.js';

const router = Router();
router.use(verifyJWT);

const R = checkRole('equipe', 'read');
const W = checkRole('equipe', 'write');
const wrap = (fn) => async (req, res, next) => { try { res.json(await fn(req)); } catch (e) { next(e); } };

// ── Congés ──────────────────────────────────────────────────────────────────
router.get('/conges', R, wrap((req) => rhService.congesList({
  employeId: req.query.employeId, statut: req.query.statut, annee: req.query.annee,
})));
router.post('/conges', W, validate(congeCreateSchema), async (req, res, next) => {
  try { res.status(201).json(await rhService.demanderConge(req.body)); } catch (e) { next(e); }
});
router.post('/conges/:id/decision', W, validate(congeDecisionSchema), wrap((req) =>
  rhService.deciderConge(req.params.id, { ...req.body, decidePar: req.user?.id })));
router.post('/conges/:id/annuler', W, wrap((req) =>
  rhService.annulerConge(req.params.id, { par: req.user?.id })));

// ── Soldes ──────────────────────────────────────────────────────────────────
router.get('/soldes', R, wrap((req) => rhService.soldesAnnee({ annee: req.query.annee })));
router.get('/soldes/:employeId', R, wrap((req) =>
  rhService.soldeGet({ employeId: req.params.employeId, annee: req.query.annee })));
router.put('/soldes/:employeId', W, wrap((req) =>
  rhService.soldeSet({ employeId: req.params.employeId, ...req.body })));

// ── Contrats ────────────────────────────────────────────────────────────────
router.get('/contrats', R, wrap((req) => rhService.contratsList(req.query.employeId)));
router.post('/contrats', W, validate(contratCreateSchema), async (req, res, next) => {
  try { res.status(201).json(await rhService.contratCreate(req.body)); } catch (e) { next(e); }
});
router.put('/contrats/:id', W, wrap((req) => rhService.contratUpdate(req.params.id, req.body)));
router.delete('/contrats/:id', W, async (req, res, next) => {
  try { await rhService.contratRemove(req.params.id); res.status(204).end(); } catch (e) { next(e); }
});

// ── Heures sup / paie ───────────────────────────────────────────────────────
router.get('/heures-sup', R, wrap((req) => rhService.heuresSup({
  debut: req.query.debut, fin: req.query.fin, employeId: req.query.employeId,
})));
router.get('/paie', checkRole('finance', 'read'), wrap((req) => rhService.paie({ mois: req.query.mois })));

export default router;
