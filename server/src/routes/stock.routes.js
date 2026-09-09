import { Router } from 'express';
import { stockController } from '../controllers/stock.controller.js';
import { verifyJWT }       from '../middleware/verifyJWT.js';
import { checkRole }       from '../middleware/checkRole.js';

const router = Router();
router.use(verifyJWT);

// ── Lecture ────────────────────────────────────────────────────────────────
router.get('/',             checkRole('stock', 'read'), stockController.index);
router.get('/kpis',         checkRole('stock', 'read'), stockController.kpis);
router.get('/mouvements',   checkRole('stock', 'read'), stockController.mouvements);

// ── Mouvements manuels ─────────────────────────────────────────────────────
router.post('/entree',      checkRole('stock', 'write'), stockController.entree);
router.post('/sortie',      checkRole('stock', 'write'), stockController.sortie);
router.post('/transfert',   checkRole('stock', 'write'), stockController.transfert);
router.post('/ajustement',  checkRole('stock', 'write'), stockController.ajustement);

// ── Ajuster (legacy — utilisé par InventairePage existante) ───────────────
router.post('/ajuster',     checkRole('stock', 'write'), stockController.ajuster);

// ── Inventaire physique ────────────────────────────────────────────────────
router.get('/inventaires',              checkRole('stock', 'read'),  stockController.inventairesList);
router.post('/inventaires',             checkRole('stock', 'write'), stockController.inventaireCreate);
router.get('/inventaires/:id',          checkRole('stock', 'read'),  stockController.inventaireShow);
router.patch('/inventaires/:id/lignes/:ligneId', checkRole('stock', 'write'), stockController.inventaireLigneSaisir);
router.post('/inventaires/:id/lignes/:ligneId/valider', checkRole('stock', 'write'), stockController.inventaireLigneValider);
router.post('/inventaires/:id/valider', checkRole('stock', 'write'), stockController.inventaireValider);
router.post('/inventaires/:id/annuler', checkRole('stock', 'write'), stockController.inventaireAnnuler);

export default router;
