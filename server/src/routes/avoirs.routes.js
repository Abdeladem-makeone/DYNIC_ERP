import { Router } from 'express';
import { avoirsController } from '../controllers/avoirs.controller.js';
import { verifyJWT }        from '../middleware/verifyJWT.js';
import { checkRole }        from '../middleware/checkRole.js';
import { validate }         from '../middleware/validate.js';
import { avoirCreateSchema, avoirUpdateSchema } from '../schemas.js';

const router = Router();

router.use(verifyJWT);

router.get('/',       checkRole('finance', 'read'),  avoirsController.index);
router.get('/:id',    checkRole('finance', 'read'),  avoirsController.show);
router.post('/',      checkRole('finance', 'write'), validate(avoirCreateSchema), avoirsController.create);
router.put('/:id',    checkRole('finance', 'write'), validate(avoirUpdateSchema), avoirsController.update);
router.post('/:id/emettre', checkRole('finance', 'write'), avoirsController.emettre);
router.delete('/:id', checkRole('finance', 'write'), avoirsController.remove);

export default router;
