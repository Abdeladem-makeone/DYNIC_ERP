import { Router } from 'express';
import { interventionsController } from '../controllers/interventions.controller.js';
import { verifyJWT }               from '../middleware/verifyJWT.js';
import { checkRole }               from '../middleware/checkRole.js';

const router = Router();
router.use(verifyJWT);

// Tickets SAV
router.get('/tickets',        checkRole('services', 'read'),  interventionsController.tickets);
router.post('/tickets',       checkRole('services', 'write'), interventionsController.createTicket);
router.put('/tickets/:id',    checkRole('services', 'write'), interventionsController.updateTicket);

// Interventions
router.get('/',    checkRole('services', 'read'),  interventionsController.index);
router.get('/:id', checkRole('services', 'read'),  interventionsController.show);
router.post('/',   checkRole('services', 'write'), interventionsController.create);
router.put('/:id', checkRole('services', 'write'), interventionsController.update);
router.delete('/:id', checkRole('services', 'full'), interventionsController.destroy);

export default router;
