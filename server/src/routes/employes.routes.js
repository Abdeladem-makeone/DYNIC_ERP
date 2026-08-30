import { Router } from 'express';
import { employesController } from '../controllers/employes.controller.js';
import { verifyJWT }          from '../middleware/verifyJWT.js';
import { checkRole }          from '../middleware/checkRole.js';

const router = Router();
router.use(verifyJWT);

router.get('/presences',        checkRole('equipe', 'read'),  employesController.presences);
router.post('/presences',       checkRole('equipe', 'write'), employesController.savePresence);
router.delete('/presences/:id', checkRole('equipe', 'write'), employesController.deletePresence);
router.get('/',             checkRole('equipe', 'read'),  employesController.index);
router.get('/:id',          checkRole('equipe', 'read'),  employesController.show);
router.post('/',            checkRole('equipe', 'write'), employesController.create);
router.put('/:id',          checkRole('equipe', 'write'), employesController.update);
router.delete('/:id',       checkRole('equipe', 'full'),  employesController.destroy);

export default router;
