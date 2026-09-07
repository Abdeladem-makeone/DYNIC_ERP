import { prisma }          from '../db.js';
import { hashPassword, comparePassword } from '../utils/hash.js';
import { isStrongPassword, PASSWORD_RULE } from '../utils/password.js';
import { signAccess, signRefresh, verifyRefresh } from '../utils/jwt.js';
import { envoyerEmail } from './email.service.js';
import { companyService } from './company.service.js';
import crypto from 'crypto';

// ── Helpers ───────────────────────────────────────────────────────────────────

const hashToken = (token) =>
  crypto.createHash('sha256').update(token).digest('hex');

const userPublic = (user) => ({
  id:     user.id,
  email:  user.email,
  nom:    user.nom,
  prenom: user.prenom,
  avatar: user.avatar ?? null,
  role:   user.role,
});

// ── Service ───────────────────────────────────────────────────────────────────

export const authService = {

  async listRoles() {
    return prisma.role.findMany({
      select: { id: true, nom: true, description: true },
      orderBy: { nom: 'asc' },
    });
  },

  async register({ email, password, nom, prenom, roleId }) {
    email = String(email || '').trim().toLowerCase();
    const exists = await prisma.user.findUnique({ where: { email } });
    if (exists) throw Object.assign(new Error('Email déjà utilisé'), { status: 409 });

    // Si aucun roleId fourni, prendre le premier rôle disponible
    let resolvedRoleId = roleId;
    if (!resolvedRoleId) {
      const defaultRole = await prisma.role.findFirst({ orderBy: { createdAt: 'asc' } });
      if (!defaultRole)
        throw Object.assign(new Error('Aucun rôle disponible — exécute d\'abord : node prisma/seed-admin.js'), { status: 400 });
      resolvedRoleId = defaultRole.id;
    }

    const hashed = await hashPassword(password);
    const user = await prisma.user.create({
      data: { email, password: hashed, nom, prenom: prenom ?? '', roleId: resolvedRoleId },
      include: { role: { select: { id: true, nom: true, permissions: true } } },
    });

    return userPublic(user);
  },

  async login({ email, password, ip, userAgent }) {
    email = String(email || '').trim().toLowerCase();
    const user = await prisma.user.findUnique({
      where: { email },
      include: { role: { select: { id: true, nom: true, permissions: true } } },
    });

    if (!user || !user.isActive)
      throw Object.assign(new Error('Identifiants invalides'), { status: 401 });

    const ok = await comparePassword(password, user.password);
    if (!ok)
      throw Object.assign(new Error('Identifiants invalides'), { status: 401 });

    // Tokens
    const payload     = { id: user.id, email: user.email, roleId: user.roleId };
    const accessToken  = signAccess(payload);
    const refreshToken = signRefresh(payload);

    // Purge best-effort des sessions expirées de cet utilisateur (SEC-7).
    await prisma.session.deleteMany({
      where: { userId: user.id, expiresAt: { lt: new Date() } },
    });

    // Stocker refresh token hashé
    await prisma.session.create({
      data: {
        userId:    user.id,
        token:     hashToken(refreshToken),
        ipAddress: ip,
        userAgent,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });

    // Mettre à jour lastLoginAt
    await prisma.user.update({
      where: { id: user.id },
      data:  { lastLoginAt: new Date() },
    });

    // Log d'activité
    await prisma.activityLog.create({
      data: { userId: user.id, action: 'LOGIN', label: `Connexion depuis ${ip ?? 'IP inconnue'}` },
    });

    return { accessToken, refreshToken, user: userPublic(user) };
  },

  async refresh(refreshToken) {
    let payload;
    try {
      payload = verifyRefresh(refreshToken);
    } catch {
      throw Object.assign(new Error('Refresh token invalide'), { status: 401 });
    }

    const hashed  = hashToken(refreshToken);
    const session = await prisma.session.findUnique({ where: { token: hashed } });

    if (!session || session.expiresAt < new Date())
      throw Object.assign(new Error('Session expirée'), { status: 401 });

    // SEC-6 — l'utilisateur doit toujours exister et être actif.
    const user = await prisma.user.findUnique({
      where:   { id: payload.id },
      include: { role: { select: { id: true, nom: true, permissions: true } } },
    });
    if (!user || !user.isActive) {
      await prisma.session.delete({ where: { id: session.id } }).catch(() => {});
      throw Object.assign(new Error('Compte désactivé ou introuvable'), { status: 401 });
    }

    // SEC-7 — rotation : on révoque l'ancienne session et on en émet une nouvelle.
    const newPayload      = { id: user.id, email: user.email, roleId: user.roleId };
    const newAccessToken  = signAccess(newPayload);
    const newRefreshToken = signRefresh(newPayload);

    await prisma.$transaction([
      prisma.session.delete({ where: { id: session.id } }),
      prisma.session.create({
        data: {
          userId:    user.id,
          token:     hashToken(newRefreshToken),
          ipAddress: session.ipAddress,
          userAgent: session.userAgent,
          expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        },
      }),
    ]);

    return { accessToken: newAccessToken, refreshToken: newRefreshToken, user: userPublic(user) };
  },

  async logout(refreshToken) {
    const hashed = hashToken(refreshToken);
    await prisma.session.deleteMany({ where: { token: hashed } });
  },

  /** SEC-7 — révoque toutes les sessions de l'utilisateur (« déconnecter partout »). */
  async logoutAll(userId) {
    const { count } = await prisma.session.deleteMany({ where: { userId } });
    return { revoked: count };
  },

  async me(userId) {
    const user = await prisma.user.findUnique({
      where:   { id: userId },
      include: { role: { select: { id: true, nom: true, permissions: true } } },
    });
    if (!user) throw Object.assign(new Error('Utilisateur introuvable'), { status: 404 });
    return userPublic(user);
  },

  async updateMe(userId, { nom, prenom, avatar, passwordActuel, passwordNouveau }) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw Object.assign(new Error('Utilisateur introuvable'), { status: 404 });

    const data = {};

    if (nom    !== undefined) data.nom    = nom;
    if (prenom !== undefined) data.prenom = prenom;
    if (avatar !== undefined) data.avatar = avatar || null;

    if (passwordNouveau) {
      if (!passwordActuel)
        throw Object.assign(new Error('Mot de passe actuel requis'), { status: 422 });
      const ok = await comparePassword(passwordActuel, user.password);
      if (!ok)
        throw Object.assign(new Error('Mot de passe actuel incorrect'), { status: 422 });
      if (!isStrongPassword(passwordNouveau))
        throw Object.assign(new Error('Nouveau mot de passe trop faible : 12 caractères min., avec au moins une lettre et un chiffre.'), { status: 422 });
      data.password = await hashPassword(passwordNouveau);
    }

    const updated = await prisma.user.update({
      where:   { id: userId },
      data,
      include: { role: { select: { id: true, nom: true, permissions: true } } },
    });

    return userPublic(updated);
  },

  // ── Mot de passe oublié (lien par email, 1 h, usage unique) ───────────────

  /**
   * Génère un jeton de réinitialisation et envoie le lien par email.
   * Réponse volontairement identique que le compte existe ou non (anti-énumération).
   */
  async requestPasswordReset({ email, origin }) {
    const user = await prisma.user.findUnique({ where: { email: String(email || '').toLowerCase() } });
    if (!user || !user.isActive) return { ok: true };

    // Un seul jeton actif à la fois.
    await prisma.passwordResetToken.deleteMany({ where: { userId: user.id, usedAt: null } });

    const token = crypto.randomBytes(32).toString('hex');
    await prisma.passwordResetToken.create({
      data: {
        userId:    user.id,
        tokenHash: hashToken(token),
        expiresAt: new Date(Date.now() + 60 * 60_000), // 1 h
      },
    });

    const base = (origin || process.env.APP_URL || 'http://localhost:3001').replace(/\/$/, '');
    const lien = `${base}/reset-password?token=${token}`;
    const company = await companyService.get().catch(() => ({}));

    try {
      await envoyerEmail({
        destinataire: user.email,
        sujet: `Réinitialisation de votre mot de passe — ${company.nom || 'DYNIC ERP'}`,
        corps:
          `Bonjour,\n\n` +
          `Une réinitialisation de mot de passe a été demandée pour votre compte.\n` +
          `Ouvrez ce lien (valable 1 heure) pour choisir un nouveau mot de passe :\n\n${lien}\n\n` +
          `Si vous n'êtes pas à l'origine de cette demande, ignorez cet email.\n\n${company.nom || 'DYNIC ERP'}`,
      });
    } catch {
      // SMTP non configuré ou erreur d'envoi : on ne divulgue rien au client.
      // Le lien reste consultable dans les logs serveur pour un dépannage manuel.
      console.warn(`[reset-password] email non envoyé à ${user.email}. Lien : ${lien}`);
    }
    // En test uniquement : on renvoie le jeton pour permettre l'assertion e2e.
    return process.env.NODE_ENV === 'test' ? { ok: true, _token: token } : { ok: true };
  },

  async resetPassword({ token, password }) {
    if (!token) throw Object.assign(new Error('Jeton manquant'), { status: 400 });
    if (!isStrongPassword(password))
      throw Object.assign(new Error(`Mot de passe trop faible : ${PASSWORD_RULE}`), { status: 422 });

    const row = await prisma.passwordResetToken.findUnique({ where: { tokenHash: hashToken(token) } });
    if (!row || row.usedAt || row.expiresAt < new Date())
      throw Object.assign(new Error('Lien invalide ou expiré. Refaites une demande.'), { status: 400 });

    await prisma.$transaction([
      prisma.user.update({ where: { id: row.userId }, data: { password: await hashPassword(password) } }),
      prisma.passwordResetToken.update({ where: { id: row.id }, data: { usedAt: new Date() } }),
      prisma.session.deleteMany({ where: { userId: row.userId } }),
    ]);
    return { ok: true };
  },
};
