import { Router } from 'express';
import { machinesController } from '../controllers/machines.controller.js';
import { verifyJWT } from '../middleware/verifyJWT.js';
import { checkRole } from '../middleware/checkRole.js';
import { validate } from '../middleware/validate.js';
import {
  machineCreateSchema, machineUpdateSchema,
  machineComposantSchema, jobProductionCreateSchema, jobProductionUpdateSchema,
} from '../schemas.js';

const router = Router();
router.use(verifyJWT);

// ── Jobs de production (avant /:id pour éviter la capture) ────────────────────
router.get('/jobs',           checkRole('stock', 'read'),  machinesController.listJobs);
router.post('/jobs',          checkRole('stock', 'write'), validate(jobProductionCreateSchema), machinesController.createJob);
router.put('/jobs/:jobId',    checkRole('stock', 'write'), validate(jobProductionUpdateSchema), machinesController.updateJob);
router.delete('/jobs/:jobId', checkRole('stock', 'full'),  machinesController.removeJob);

// ── Machines ─────────────────────────────────────────────────────────────────
router.get('/',    checkRole('stock', 'read'),  machinesController.index);
router.get('/:id', checkRole('stock', 'read'),  machinesController.show);
router.post('/',   checkRole('stock', 'write'), validate(machineCreateSchema), machinesController.create);
router.put('/:id', checkRole('stock', 'write'), validate(machineUpdateSchema), machinesController.update);
router.delete('/:id', checkRole('stock', 'full'), machinesController.destroy);

// ── Composants / consommables ────────────────────────────────────────────────
router.post('/:id/composants',                checkRole('stock', 'write'), validate(machineComposantSchema), machinesController.addComposant);
router.put('/:id/composants/:composantId',     checkRole('stock', 'write'), validate(machineComposantSchema), machinesController.updateComposant);
router.delete('/:id/composants/:composantId',  checkRole('stock', 'write'), machinesController.removeComposant);

export default router;
