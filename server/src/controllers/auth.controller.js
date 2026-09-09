import { authService } from '../services/auth.service.js';

// Déploiement recommandé : le frontend Vercel proxifie /api/* vers le backend
// Railway → tout est same-origin, SameSite=Strict fonctionne.
// Si vous exposez le backend sur un domaine distinct SANS proxy (appels
// cross-site), mettez COOKIE_SAMESITE=none (implique Secure, donc HTTPS).
const IS_PROD   = process.env.NODE_ENV === 'production';
const SAME_SITE = process.env.COOKIE_SAMESITE || 'strict';
const REFRESH_COOKIE = {
  httpOnly: true,
  secure:   IS_PROD || SAME_SITE === 'none',
  sameSite: SAME_SITE,
  maxAge:   7 * 24 * 60 * 60 * 1000,
};

export const authController = {

  async roles(req, res, next) {
    try {
      const roles = await authService.listRoles();
      res.json(roles);
    } catch (e) { next(e); }
  },

  async register(req, res, next) {
    try {
      const user = await authService.register(req.body);
      res.status(201).json({ user });
    } catch (e) { next(e); }
  },

  async login(req, res, next) {
    try {
      const { accessToken, refreshToken, user } = await authService.login({
        ...req.body,
        ip:        req.ip,
        userAgent: req.headers['user-agent'],
      });

      // Refresh token en cookie httpOnly (plus sécurisé que le body)
      res.cookie('refreshToken', refreshToken, REFRESH_COOKIE);

      res.json({ accessToken, user });
    } catch (e) { next(e); }
  },

  async refresh(req, res, next) {
    try {
      const token = req.cookies?.refreshToken;
      if (!token) return res.status(401).json({ error: 'Refresh token manquant' });
      // SEC-7 — rotation : le service renvoie un nouveau refresh token à reposer en cookie.
      const { accessToken, refreshToken } = await authService.refresh(token);
      if (refreshToken) res.cookie('refreshToken', refreshToken, REFRESH_COOKIE);
      res.json({ accessToken });
    } catch (e) { next(e); }
  },

  async logout(req, res, next) {
    try {
      const token = req.cookies?.refreshToken;
      if (token) await authService.logout(token);
      res.clearCookie('refreshToken');
      res.json({ message: 'Déconnecté' });
    } catch (e) { next(e); }
  },

  async logoutAll(req, res, next) {
    try {
      const result = await authService.logoutAll(req.user.id);
      res.clearCookie('refreshToken');
      res.json({ message: 'Toutes les sessions ont été révoquées', ...result });
    } catch (e) { next(e); }
  },

  async me(req, res, next) {
    try {
      const user = await authService.me(req.user.id);
      res.json({ user });
    } catch (e) { next(e); }
  },

  async updateMe(req, res, next) {
    try {
      const { nom, prenom, avatar, passwordActuel, passwordNouveau } = req.body;
      const user = await authService.updateMe(req.user.id, { nom, prenom, avatar, passwordActuel, passwordNouveau });
      res.json({ user });
    } catch (e) { next(e); }
  },

  async forgotPassword(req, res, next) {
    try {
      const origin = req.headers.origin || (req.headers.referer ? new URL(req.headers.referer).origin : undefined);
      const r = await authService.requestPasswordReset({ email: req.body?.email, origin });
      // Toujours 200 : ne pas révéler si l'email existe.
      res.json({
        ok: true,
        message: 'Si un compte correspond à cet email, un lien de réinitialisation vient d\'être envoyé.',
        ...(r?._token ? { _token: r._token } : {}),
      });
    } catch (e) { next(e); }
  },

  async resetPassword(req, res, next) {
    try {
      await authService.resetPassword({ token: req.body?.token, password: req.body?.password });
      res.json({ ok: true, message: 'Mot de passe réinitialisé. Vous pouvez vous connecter.' });
    } catch (e) { next(e); }
  },
};
