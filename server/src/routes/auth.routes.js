import { Router } from 'express';
import { authController } from '../controllers/auth.controller.js';
import { verifyJWT }       from '../middleware/verifyJWT.js';
import { rateLimit }       from '../middleware/rateLimit.js';

const router = Router();

// Anti brute-force sur le login : 10 tentatives / 15 min / IP.
const loginLimiter = rateLimit({
  windowMs: 15 * 60_000,
  max: 10,
  message: 'Trop de tentatives de connexion. Réessayez dans quelques minutes.',
});
// Refresh : plus permissif (token expire toutes les 15 min, plusieurs onglets).
const refreshLimiter = rateLimit({ windowMs: 15 * 60_000, max: 120 });

// GET  /api/auth/roles  (public — pour le formulaire d'inscription)
router.get('/roles', authController.roles);

// POST /api/auth/register — désactivé : seul l'admin crée des comptes via /api/users
router.post('/register', (_req, res) =>
  res.status(403).json({ error: "L'auto-inscription est désactivée. Contactez votre administrateur." })
);

// POST /api/auth/login
router.post('/login', loginLimiter, authController.login);

// POST /api/auth/refresh
router.post('/refresh', refreshLimiter, authController.refresh);

// POST /api/auth/logout
router.post('/logout', authController.logout);

// GET  /api/auth/me  (protégé)
router.get('/me', verifyJWT, authController.me);

// PUT  /api/auth/me  (protégé) — modifier nom/prenom/mot de passe
router.put('/me', verifyJWT, authController.updateMe);

export default router;
