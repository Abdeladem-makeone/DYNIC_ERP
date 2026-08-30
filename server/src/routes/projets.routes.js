import { Router } from 'express';
import { projetsController } from '../controllers/projets.controller.js';
import { verifyJWT }         from '../middleware/verifyJWT.js';
import { checkRole }         from '../middleware/checkRole.js';

const router = Router();
router.use(verifyJWT);

router.get('/',    checkRole('projets', 'read'),  projetsController.index);
router.get('/:id', checkRole('projets', 'read'),  projetsController.show);
router.post('/',   checkRole('projets', 'write'), projetsController.create);
router.put('/:id', checkRole('projets', 'write'), projetsController.update);
router.delete('/:id', checkRole('projets', 'full'), projetsController.destroy);

export default router;
