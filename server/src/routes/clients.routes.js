import { Router } from 'express';
import { clientsController } from '../controllers/clients.controller.js';
import { verifyJWT }          from '../middleware/verifyJWT.js';
import { checkRole }          from '../middleware/checkRole.js';
import { validate }           from '../middleware/validate.js';
import { clientCreateSchema, clientUpdateSchema } from '../schemas.js';

const router = Router();

router.use(verifyJWT);

router.get('/',    checkRole('crm', 'read'),  clientsController.index);
router.get('/:id', checkRole('crm', 'read'),  clientsController.show);
router.post('/',   checkRole('crm', 'write'), validate(clientCreateSchema),  clientsController.create);
router.put('/:id', checkRole('crm', 'write'), validate(clientUpdateSchema),  clientsController.update);
router.delete('/:id', checkRole('crm', 'full'), clientsController.destroy);

export default router;
