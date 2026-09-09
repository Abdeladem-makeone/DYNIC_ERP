import jwt from 'jsonwebtoken';
import { randomUUID } from 'crypto';

const ACCESS_SECRET  = process.env.JWT_SECRET;
const REFRESH_SECRET = process.env.JWT_REFRESH_SECRET;

// ── Garde-fou : refuser de démarrer avec des secrets manquants ou par défaut ──
const WEAK = new Set([
  undefined, '', 'dynic_access_secret_change_me', 'dynic_refresh_secret_change_me',
  'dynic_jwt_secret_change_in_production_2026', 'dynic_refresh_secret_change_in_production_2026',
]);
if (WEAK.has(ACCESS_SECRET) || WEAK.has(REFRESH_SECRET) || String(ACCESS_SECRET).length < 32) {
  throw new Error(
    'JWT_SECRET / JWT_REFRESH_SECRET manquants, trop courts (<32) ou laissés à la valeur par défaut. ' +
    'Générez des secrets forts (ex: `openssl rand -base64 48`) et renseignez-les dans .env.'
  );
}
if (ACCESS_SECRET === REFRESH_SECRET) {
  throw new Error('JWT_SECRET et JWT_REFRESH_SECRET doivent être différents.');
}

export const signAccess = (payload) =>
  jwt.sign(payload, ACCESS_SECRET, { expiresIn: '15m' });

// `jti` aléatoire : deux refresh tokens émis dans la même seconde pour le même
// utilisateur ne sont plus identiques → plus de collision sur Session.token (@unique).
export const signRefresh = (payload) =>
  jwt.sign({ ...payload, jti: randomUUID() }, REFRESH_SECRET, { expiresIn: '7d' });

export const verifyAccess = (token) =>
  jwt.verify(token, ACCESS_SECRET);

export const verifyRefresh = (token) =>
  jwt.verify(token, REFRESH_SECRET);
