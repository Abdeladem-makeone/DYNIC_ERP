import { Router } from 'express';
import { dashboardController } from '../controllers/dashboard.controller.js';
import { verifyJWT }           from '../middleware/verifyJWT.js';

const router = Router();
router.use(verifyJWT);

router.get('/kpis',     dashboardController.kpis);
router.get('/chart',    dashboardController.chart);
router.get('/activity', dashboardController.activity);

export default router;
