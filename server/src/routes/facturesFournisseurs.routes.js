import { Router } from 'express';
import { facturesFournisseursController as ctrl } from '../controllers/facturesFournisseurs.controller.js';
import { verifyJWT } from '../middleware/verifyJWT.js';
import { checkRole } from '../middleware/checkRole.js';
import { validate }  from '../middleware/validate.js';
import {
  factureFournisseurCreateSchema, factureFournisseurUpdateSchema, paiementFournisseurSchema,
} from '../schemas.js';

const router = Router();
router.use(verifyJWT);

router.get('/',            checkRole('finance', 'read'),  ctrl.index);
router.get('/stats',       checkRole('finance', 'read'),  ctrl.stats);
router.get('/echeancier',  checkRole('finance', 'read'),  ctrl.echeancier);
router.get('/:id',         checkRole('finance', 'read'),  ctrl.show);

router.post('/',           checkRole('finance', 'write'), validate(factureFournisseurCreateSchema), ctrl.create);
router.put('/:id',         checkRole('finance', 'write'), validate(factureFournisseurUpdateSchema), ctrl.update);
router.delete('/:id',      checkRole('finance', 'write'), ctrl.remove);

router.post('/:id/rapprocher',      checkRole('finance', 'write'), ctrl.rapprocher);
router.post('/:id/resoudre-litige', checkRole('finance', 'write'), ctrl.resoudreLitige);

router.post('/:id/paiements', checkRole('finance', 'write'), validate(paiementFournisseurSchema), ctrl.addPaiement);
router.delete('/:id/paiements/:paiementId', checkRole('finance', 'write'), ctrl.deletePaiement);

export default router;
