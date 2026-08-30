/**
 * Limiteur de débit minimaliste en mémoire (sans dépendance).
 * Suffisant pour un mono-process. Pour un déploiement multi-instances,
 * remplacer par un store partagé (Redis) ou `express-rate-limit`.
 */

const buckets = new Map(); // clé -> { count, resetAt }

/**
 * @param {object} opts
 * @param {number} opts.windowMs  fenêtre glissante (ms)
 * @param {number} opts.max       requêtes autorisées par fenêtre et par clé
 * @param {string} [opts.message] message d'erreur 429
 * @param {(req) => string} [opts.keyGenerator]
 */
export const rateLimit = ({
  windowMs,
  max,
  message = 'Trop de tentatives. Réessayez plus tard.',
  keyGenerator = (req) => req.ip,
} = {}) => {
  return (req, res, next) => {
    // Désactivé en test : les suites se connectent en boucle.
    if (process.env.NODE_ENV === 'test') return next();

    const now = Date.now();
    const key = `${req.baseUrl}${req.path}:${keyGenerator(req)}`;

    let b = buckets.get(key);
    if (!b || b.resetAt <= now) {
      b = { count: 0, resetAt: now + windowMs };
      buckets.set(key, b);
    }
    b.count += 1;

    const remaining = Math.max(0, max - b.count);
    res.setHeader('X-RateLimit-Limit', max);
    res.setHeader('X-RateLimit-Remaining', remaining);
    res.setHeader('X-RateLimit-Reset', Math.ceil(b.resetAt / 1000));

    if (b.count > max) {
      res.setHeader('Retry-After', Math.ceil((b.resetAt - now) / 1000));
      return res.status(429).json({ error: message });
    }
    next();
  };
};

// Purge périodique des buckets expirés (évite une fuite mémoire).
setInterval(() => {
  const now = Date.now();
  for (const [k, b] of buckets) if (b.resetAt <= now) buckets.delete(k);
}, 5 * 60_000).unref();
