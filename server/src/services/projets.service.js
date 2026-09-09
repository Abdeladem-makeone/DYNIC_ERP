import { prisma } from '../db.js';
import { createNotif } from '../utils/notif.js';

export const projetsService = {
  async findAll({ page = 1, limit = 20, statut, clientId, search } = {}) {
    const skip  = (page - 1) * limit;
    const where = {
      ...(statut   ? { statut }           : {}),
      ...(clientId ? { clientId }          : {}),
      ...(search   ? { nom: { contains: search, mode: 'insensitive' } } : {}),
    };

    const [items, total] = await Promise.all([
      prisma.projet.findMany({
        where, skip, take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          client:      { select: { id: true, nom: true } },
          responsable: { select: { id: true, nom: true, prenom: true } },
          _count:      { select: { taches: true } },
        },
      }),
      prisma.projet.count({ where }),
    ]);

    return { items, total, page, limit, pages: Math.ceil(total / limit) };
  },

  async findOne(id) {
    return prisma.projet.findUniqueOrThrow({
      where: { id },
      include: {
        client:      true,
        responsable: { select: { id: true, nom: true, prenom: true, email: true } },
        taches: {
          orderBy: { createdAt: 'asc' },
          include: { employe: { select: { id: true, nom: true, prenom: true } } },
        },
        depenses: { orderBy: { date: 'desc' } },
        factures: { select: { id: true, numero: true, total: true, statut: true } },
      },
    });
  },

  async create(data) {
    const parseDate    = (d) => d ? new Date(d.length === 10 ? `${d}T00:00:00.000Z` : d) : undefined;
    const numero       = `PRJ-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}`;
    const dateDebutVal = parseDate(data.dateDebut);
    const dateFinVal   = parseDate(data.dateFin);
    return prisma.projet.create({
      data: { ...data, numero, dateDebut: dateDebutVal, dateFin: dateFinVal },
      include: { client: { select: { id: true, nom: true } } },
    });
  },

  async update(id, data) {
    const parseDate = (d) => d ? new Date(d.length === 10 ? `${d}T00:00:00.000Z` : d) : undefined;
    const { dateDebut, dateFin, ...rest } = data;
    return prisma.projet.update({
      where: { id },
      data: {
        ...rest,
        ...(dateDebut !== undefined && { dateDebut: parseDate(dateDebut) }),
        ...(dateFin   !== undefined && { dateFin:   parseDate(dateFin)   }),
      },
      include: { client: { select: { id: true, nom: true } } },
    });
  },

  async remove(id) {
    return prisma.projet.delete({ where: { id } });
  },
};
