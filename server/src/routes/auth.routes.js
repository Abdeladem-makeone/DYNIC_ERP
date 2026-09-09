import { Router } from 'express';
import { authController } from '../controllers/auth.controller.js';
import { verifyJWT }       from '../middleware/verifyJWT.js';
import { rateLimit }       from '../middleware/rateLimit.js';

const router = Router();

// Anti brute-force ciblé compte : 20 tentatives / 15 min par (IP + email).
// Clé sur l'email → un bureau derrière une seule IP publique n'est pas bloqué
// collectivement ; c'est le forçage d'UN compte qui est limité.
const loginLimiter = rateLimit({
  windowMs: 15 * 60_000,
  max: 20,
  message: 'Trop de tentatives de connexion pour ce compte. Réessayez dans quelques minutes.',
  keyGenerator: (req) => `${req.ip}:${String(req.body?.email || '').toLowerCase()}`,
});
// Refresh : plus permissif (token expire toutes les 15 min, plusieurs onglets).
const refreshLimiter = rateLimit({ windowMs: 15 * 60_000, max: 240 });

// GET  /api/auth/roles  (protégé — l'auto-inscription est désactivée, SEC-10)
router.get('/roles', verifyJWT, authController.roles);

// POST /api/auth/register — désactivé : seul l'admin crée des comptes via /api/users
router.post('/register', (_req, res) =>
  res.status(403).json({ error: "L'auto-inscription est désactivée. Contactez votre administrateur." })
);

// POST /api/auth/login
router.post('/login', loginLimiter, authController.login);

// Mot de passe oublié — lien par email (1 h, usage unique). Rate-limité par (IP + email).
const forgotLimiter = rateLimit({
  windowMs: 15 * 60_000,
  max: 5,
  message: 'Trop de demandes de réinitialisation. Réessayez dans quelques minutes.',
  keyGenerator: (req) => `${req.ip}:${String(req.body?.email || '').toLowerCase()}`,
});
router.post('/forgot-password', forgotLimiter, authController.forgotPassword);
router.post('/reset-password',  authController.resetPassword);

// POST /api/auth/refresh
router.post('/refresh', refreshLimiter, authController.refresh);

// POST /api/auth/logout
router.post('/logout', authController.logout);

// POST /api/auth/logout-all  (protégé) — révoque toutes les sessions de l'utilisateur
router.post('/logout-all', verifyJWT, authController.logoutAll);

// GET  /api/auth/me  (protégé)
router.get('/me', verifyJWT, authController.me);

// PUT  /api/auth/me  (protégé) — modifier nom/prenom/mot de passe
router.put('/me', verifyJWT, authController.updateMe);

export default router;
