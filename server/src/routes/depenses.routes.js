import { Router } from 'express';
import { depensesController } from '../controllers/depenses.controller.js';
import { verifyJWT }          from '../middleware/verifyJWT.js';
import { checkRole }          from '../middleware/checkRole.js';
import { validate }           from '../middleware/validate.js';
import { depenseCreateSchema } from '../schemas.js';

const router = Router();

router.use(verifyJWT);

router.get('/',    checkRole('finance', 'read'),  depensesController.index);
router.get('/:id', checkRole('finance', 'read'),  depensesController.show);
router.post('/',   checkRole('finance', 'write'), validate(depenseCreateSchema), depensesController.create);
router.put('/:id', checkRole('finance', 'write'), depensesController.update);
router.delete('/:id', checkRole('finance', 'write'), depensesController.remove);

router.post('/:id/approuver', checkRole('finance', 'write'), depensesController.approve);
router.post('/:id/rejeter',   checkRole('finance', 'write'), depensesController.reject);

export default router;
