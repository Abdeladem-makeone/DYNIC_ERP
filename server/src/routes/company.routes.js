import { Router }             from 'express';
import { companyController }  from '../controllers/company.controller.js';
import { verifyJWT }          from '../middleware/verifyJWT.js';
import { checkRole }          from '../middleware/checkRole.js';

const router = Router();
router.use(verifyJWT);

// GET — tous les utilisateurs authentifiés peuvent lire les infos entreprise
router.get('/', companyController.get);

// PUT — réservé aux administrateurs (module 'parametres')
router.put('/', checkRole('parametres', 'write'), companyController.update);

export default router;
