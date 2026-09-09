import { Router }                  from 'express';
import { preferencesController }   from '../controllers/preferences.controller.js';
import { verifyJWT }               from '../middleware/verifyJWT.js';

const router = Router();
router.use(verifyJWT);

router.get('/',  preferencesController.get);
router.put('/',  preferencesController.update);

export default router;
