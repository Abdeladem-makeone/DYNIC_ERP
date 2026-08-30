import { prisma } from '../db.js';

export const clientsService = {

  async findAll({ search, statut, type, page = 1, limit = 20 }) {
    const skip = (page - 1) * limit;
    const where = {
      ...(statut && { statut }),
      ...(type   && { type }),
      ...(search && {
        OR: [
          { nom:       { contains: search, mode: 'insensitive' } },
          { email:     { contains: search, mode: 'insensitive' } },
          { telephone: { contains: search } },
          { ville:     { contains: search, mode: 'insensitive' } },
        ],
      }),
    };

    const [items, total] = await Promise.all([
      prisma.client.findMany({
        where, skip, take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          _count: { select: { factures: true, projets: true, commandes: true } },
        },
      }),
      prisma.client.count({ where }),
    ]);

    return { items, total, page, pages: Math.ceil(total / limit) };
  },

  async findOne(id) {
    const client = await prisma.client.findUnique({
      where: { id },
      include: {
        devis:     { orderBy: { date: 'desc' }, take: 5 },
        commandes: { orderBy: { date: 'desc' }, take: 5 },
        factures:  { orderBy: { date: 'desc' }, take: 5 },
        projets:   { orderBy: { createdAt: 'desc' }, take: 5 },
      },
    });
    if (!client) throw Object.assign(new Error('Client introuvable'), { status: 404 });
    return client;
  },

  async create(data) {
    return prisma.client.create({ data });
  },

  async update(id, data) {
    return prisma.client.update({ where: { id }, data });
  },

  async remove(id) {
    return prisma.client.delete({ where: { id } });
  },
};
