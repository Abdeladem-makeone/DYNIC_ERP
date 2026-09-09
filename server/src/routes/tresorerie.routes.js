import { Router } from 'express';
import { tresorerieController } from '../controllers/tresorerie.controller.js';
import { verifyJWT }            from '../middleware/verifyJWT.js';
import { checkRole }            from '../middleware/checkRole.js';

const router = Router();

router.use(verifyJWT);

router.get('/cashflow',      checkRole('finance', 'read'), tresorerieController.cashflow);
router.get('/solde',         checkRole('finance', 'read'), tresorerieController.solde);
router.get('/previsionnel',  checkRole('finance', 'read'), tresorerieController.previsionnel);
router.get('/transactions', checkRole('finance', 'read'), tresorerieController.transactions);

export default router;
