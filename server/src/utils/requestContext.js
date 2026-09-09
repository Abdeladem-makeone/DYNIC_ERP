import { AsyncLocalStorage } from 'node:async_hooks';

/**
 * Contexte de requête propagé implicitement (userId, ip, userAgent).
 * Alimenté par `contextMiddleware` (ip/userAgent) puis complété par
 * `verifyJWT` (userId). Lu par l'extension d'audit Prisma dans `db.js`.
 */
export const requestContext = new AsyncLocalStorage();

/** Ouvre un store pour toute la durée de la requête. À monter tôt dans app.js. */
export function contextMiddleware(req, _res, next) {
  const store = {
    userId:    null,
    ip:        req.ip ?? null,
    userAgent: req.headers['user-agent'] ?? null,
  };
  requestContext.run(store, () => next());
}

/** Retourne le store courant (ou un objet vide hors requête / tâche planifiée). */
export const getContext = () => requestContext.getStore() ?? {};
