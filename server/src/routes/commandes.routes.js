import { Router } from 'express';
import { commandesController } from '../controllers/commandes.controller.js';
import { verifyJWT }           from '../middleware/verifyJWT.js';
import { checkRole }           from '../middleware/checkRole.js';
import { validate }            from '../middleware/validate.js';
import { commandeCreateSchema, commandeUpdateSchema } from '../schemas.js';

const router = Router();

router.use(verifyJWT);

router.get('/',    checkRole('crm', 'read'),  commandesController.index);
router.get('/:id', checkRole('crm', 'read'),  commandesController.show);
router.post('/',   checkRole('crm', 'write'), validate(commandeCreateSchema),  commandesController.create);
router.put('/:id', checkRole('crm', 'write'), validate(commandeUpdateSchema),  commandesController.update);
router.delete('/:id', checkRole('crm', 'write'), commandesController.remove);

// POST /api/commandes/:id/facturer → crée une facture
router.post('/:id/facturer', checkRole('finance', 'write'), commandesController.convertToFacture);

export default router;
