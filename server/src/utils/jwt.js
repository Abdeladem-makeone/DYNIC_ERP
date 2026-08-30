import jwt from 'jsonwebtoken';

const ACCESS_SECRET  = process.env.JWT_SECRET        || 'dynic_access_secret_change_me';
const REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'dynic_refresh_secret_change_me';

export const signAccess = (payload) =>
  jwt.sign(payload, ACCESS_SECRET, { expiresIn: '15m' });

export const signRefresh = (payload) =>
  jwt.sign(payload, REFRESH_SECRET, { expiresIn: '7d' });

export const verifyAccess = (token) =>
  jwt.verify(token, ACCESS_SECRET);

export const verifyRefresh = (token) =>
  jwt.verify(token, REFRESH_SECRET);
