import { verifyAccess } from '../utils/jwt.js';

/**
 * Vérifie le JWT Access Token dans le header Authorization.
 * Injecte `req.user = { id, email, roleId }` si valide.
 */
export const verifyJWT = (req, res, next) => {
  const header = req.headers['authorization'];
  if (!header?.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Token manquant' });
  }

  const token = header.slice(7);
  try {
    req.user = verifyAccess(token);
    next();
  } catch (err) {
    const msg = err.name === 'TokenExpiredError' ? 'Token expiré' : 'Token invalide';
    res.status(401).json({ error: msg });
  }
};
