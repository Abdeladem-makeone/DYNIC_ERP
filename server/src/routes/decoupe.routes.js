import { Router } from 'express';
import { decoupeController } from '../controllers/decoupe.controller.js';
import { verifyJWT } from '../middleware/verifyJWT.js';
import { checkRole } from '../middleware/checkRole.js';
import { validate } from '../middleware/validate.js';
import { decoupeCreateSchema, decoupeUpdateSchema } from '../schemas.js';

const router = Router();
router.use(verifyJWT);

// /api/decoupe — recettes de découpe (ParametreDecoupe)
router.get('/',       checkRole('stock', 'read'),  decoupeController.index);
router.post('/',      checkRole('stock', 'write'), validate(decoupeCreateSchema), decoupeController.create);
router.put('/:id',    checkRole('stock', 'write'), validate(decoupeUpdateSchema), decoupeController.update);
router.delete('/:id', checkRole('stock', 'write'), decoupeController.destroy);

export default router;
