import { prisma } from '../db.js';

export const employesService = {
  async findAll({ page = 1, limit = 50, actif, equipe, roleId, search } = {}) {
    const skip  = (page - 1) * limit;
    const where = {
      ...(actif !== undefined ? { actif } : {}),
      ...(equipe  ? { equipe }  : {}),
      ...(roleId  ? { roleId }  : {}),
      ...(search  ? {
        OR: [
          { nom:    { contains: search, mode: 'insensitive' } },
          { prenom: { contains: search, mode: 'insensitive' } },
          { email:  { contains: search, mode: 'insensitive' } },
        ],
      } : {}),
    };

    const [items, total] = await Promise.all([
      prisma.employe.findMany({
        where, skip, take: limit,
        orderBy: [{ nom: 'asc' }, { prenom: 'asc' }],
        include: {
          role: { select: { id: true, nom: true } },
          _count: { select: { taches: true, interventions: true } },
        },
      }),
      prisma.employe.count({ where }),
    ]);

    return { items, total, page, limit, pages: Math.ceil(total / limit) };
  },

  async findOne(id) {
    return prisma.employe.findUniqueOrThrow({
      where: { id },
      include: {
        role:     true,
        presences: { orderBy: { date: 'desc' }, take: 30 },
        taches:   { where: { statut: { not: 'TERMINEE' } }, take: 10 },
      },
    });
  },

  async create(data) {
    const parseDate = (d) => d ? new Date(d.length === 10 ? `${d}T00:00:00.000Z` : d) : undefined;
    return prisma.employe.create({
      data: { ...data, ...(data.dateEmbauche && { dateEmbauche: parseDate(data.dateEmbauche) }) },
      include: { role: { select: { id: true, nom: true } } },
    });
  },

  async update(id, data) {
    const parseDate = (d) => d ? new Date(d.length === 10 ? `${d}T00:00:00.000Z` : d) : undefined;
    return prisma.employe.update({
      where: { id },
      data: { ...data, ...(data.dateEmbauche && { dateEmbauche: parseDate(data.dateEmbauche) }) },
      include: { role: { select: { id: true, nom: true } } },
    });
  },

  async remove(id) {
    return prisma.employe.delete({ where: { id } });
  },

  // Présences
  async getPresences({ employeId, dateDebut, dateFin } = {}) {
    const where = {
      ...(employeId ? { employeId } : {}),
      ...(dateDebut || dateFin ? {
        date: {
          ...(dateDebut ? { gte: new Date(dateDebut) } : {}),
          ...(dateFin   ? { lte: new Date(dateFin)   } : {}),
        },
      } : {}),
    };
    return prisma.presence.findMany({
      where,
      orderBy: { date: 'desc' },
      include: { employe: { select: { id: true, nom: true, prenom: true } } },
    });
  },

  async deletePresence(id) {
    return prisma.presence.delete({ where: { id } });
  },

  async savePresence({ employeId, date, statut, entree, sortie, notes }) {
    return prisma.presence.upsert({
      where:  { employeId_date: { employeId, date: new Date(date) } },
      create: { employeId, date: new Date(date), statut, entree, sortie, notes },
      update: { statut, entree, sortie, notes },
    });
  },
};
