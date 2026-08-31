import { prisma }          from '../db.js';
import { hashPassword, comparePassword } from '../utils/hash.js';
import { isStrongPassword } from '../utils/password.js';
import { signAccess, signRefresh, verifyRefresh } from '../utils/jwt.js';
import crypto from 'crypto';

// ── Helpers ───────────────────────────────────────────────────────────────────

const hashToken = (token) =>
  crypto.createHash('sha256').update(token).digest('hex');

const userPublic = (user) => ({
  id:     user.id,
  email:  user.email,
  nom:    user.nom,
  prenom: user.prenom,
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

  async updateMe(userId, { nom, prenom, passwordActuel, passwordNouveau }) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw Object.assign(new Error('Utilisateur introuvable'), { status: 404 });

    const data = {};

    if (nom    !== undefined) data.nom    = nom;
    if (prenom !== undefined) data.prenom = prenom;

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
};
