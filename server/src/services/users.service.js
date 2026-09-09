import { prisma }        from '../db.js';
import { hashPassword } from '../utils/hash.js';

const err = (m, s) => Object.assign(new Error(m), { status: s });

export const usersService = {
  async list() {
    return prisma.user.findMany({
      select: {
        id:         true,
        email:      true,
        nom:        true,
        prenom:     true,
        isActive:   true,
        lastLoginAt:true,
        createdAt:  true,
        role: { select: { id: true, nom: true } },
      },
      orderBy: { createdAt: 'asc' },
    });
  },

  async update(id, { isActive, roleId, nom, prenom, password }) {
    const target = await prisma.user.findUnique({ where: { id }, select: { id: true } });
    if (!target) throw err('Utilisateur introuvable', 404);

    const data = {};
    if (isActive  !== undefined) data.isActive = isActive;
    if (roleId    !== undefined) data.roleId   = roleId;
    if (nom       !== undefined) data.nom      = nom;
    if (prenom    !== undefined) data.prenom   = prenom;
    if (password) data.password = await hashPassword(password);

    const updated = await prisma.user.update({
      where: { id },
      data,
      select: {
        id: true, email: true, nom: true, prenom: true, isActive: true,
        role: { select: { id: true, nom: true } },
      },
    });

    // Nouveau mot de passe → on invalide les sessions actives de ce compte.
    if (password) await prisma.session.deleteMany({ where: { userId: id } });

    return updated;
  },

  async create({ email, nom, prenom, roleId, password }) {
    const normalizedEmail = String(email || '').trim().toLowerCase();
    const exists = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (exists) throw Object.assign(new Error('Email déjà utilisé'), { status: 409 });

    const hashed = await hashPassword(password);
    return prisma.user.create({
      data: { email: normalizedEmail, nom, prenom: prenom ?? '', roleId, password: hashed },
      select: {
        id: true, email: true, nom: true, prenom: true, isActive: true,
        role: { select: { id: true, nom: true } },
      },
    });
  },

  /** Soft-delete: désactiver plutôt que supprimer */
  async deactivate(id) {
    return prisma.user.update({
      where: { id },
      data:  { isActive: false },
      select: { id: true, email: true, isActive: true },
    });
  },
};
