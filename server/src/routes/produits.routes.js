import { Router } from 'express';
import { produitsController } from '../controllers/produits.controller.js';
import { verifyJWT }          from '../middleware/verifyJWT.js';
import { checkRole }          from '../middleware/checkRole.js';

const router = Router();
router.use(verifyJWT);

router.get('/catalogue',        produitsController.catalogue);  // léger, pour sélecteurs
router.get('/',                 checkRole('stock', 'read'),  produitsController.index);
router.get('/:id/prix-calcule', checkRole('stock', 'read'),  produitsController.prixCalcule); // BOM pour COMPOSE
router.get('/:id',              checkRole('stock', 'read'),  produitsController.show);
router.post('/',         checkRole('stock', 'write'), produitsController.create);
router.put('/:id',       checkRole('stock', 'write'), produitsController.update);
router.patch('/:id',     checkRole('stock', 'write'), produitsController.update);
router.delete('/:id',    checkRole('stock', 'full'),  produitsController.destroy);

export default router;
