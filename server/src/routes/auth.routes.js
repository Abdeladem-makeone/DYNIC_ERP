import { Router } from 'express';
import { authController } from '../controllers/auth.controller.js';
import { verifyJWT }       from '../middleware/verifyJWT.js';

const router = Router();

// GET  /api/auth/roles  (public — pour le formulaire d'inscription)
router.get('/roles', authController.roles);

// POST /api/auth/register — désactivé : seul l'admin crée des comptes via /api/users
router.post('/register', (_req, res) =>
  res.status(403).json({ error: "L'auto-inscription est désactivée. Contactez votre administrateur." })
);

// POST /api/auth/login
router.post('/login', authController.login);

// POST /api/auth/refresh
router.post('/refresh', authController.refresh);

// POST /api/auth/logout
router.post('/logout', authController.logout);

// GET  /api/auth/me  (protégé)
router.get('/me', verifyJWT, authController.me);

// PUT  /api/auth/me  (protégé) — modifier nom/prenom/mot de passe
router.put('/me', verifyJWT, authController.updateMe);

export default router;
