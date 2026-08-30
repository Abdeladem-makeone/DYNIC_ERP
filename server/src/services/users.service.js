import { prisma }        from '../db.js';
import { hashPassword } from '../utils/hash.js';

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

  async update(id, { isActive, roleId, nom, prenom }) {
    const data = {};
    if (isActive  !== undefined) data.isActive = isActive;
    if (roleId    !== undefined) data.roleId   = roleId;
    if (nom       !== undefined) data.nom      = nom;
    if (prenom    !== undefined) data.prenom   = prenom;

    return prisma.user.update({
      where: { id },
      data,
      select: {
        id: true, email: true, nom: true, prenom: true, isActive: true,
        role: { select: { id: true, nom: true } },
      },
    });
  },

  async create({ email, nom, prenom, roleId, password }) {
    const exists = await prisma.user.findUnique({ where: { email } });
    if (exists) throw Object.assign(new Error('Email déjà utilisé'), { status: 409 });

    const hashed = await hashPassword(password);
    return prisma.user.create({
      data: { email, nom, prenom: prenom ?? '', roleId, password: hashed },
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
