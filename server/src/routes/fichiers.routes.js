import { Router } from 'express';
import { fichiersController } from '../controllers/fichiers.controller.js';
import { verifyJWT }          from '../middleware/verifyJWT.js';
import { validate }           from '../middleware/validate.js';
import { fichierCreateSchema } from '../schemas.js';

const router = Router();

router.use(verifyJWT);

// GET /api/fichiers?entityType=&entityId= — pièces jointes d'une entité
router.get('/', fichiersController.index);
router.get('/:id', fichiersController.show);
router.post('/', validate(fichierCreateSchema), fichiersController.create);
router.delete('/:id', fichiersController.remove);

export default router;
