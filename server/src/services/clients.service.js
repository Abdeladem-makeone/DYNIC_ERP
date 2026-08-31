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
    // LOG-10 — refuser la suppression d'un client rattaché à des documents.
    const client = await prisma.client.findUnique({
      where:  { id },
      select: {
        _count: {
          select: { devis: true, commandes: true, factures: true, projets: true, interventions: true, tickets: true },
        },
      },
    });
    if (!client) throw Object.assign(new Error('Client introuvable'), { status: 404 });

    const c = client._count;
    const liens = [
      c.devis        && `${c.devis} devis`,
      c.commandes    && `${c.commandes} commande(s)`,
      c.factures     && `${c.factures} facture(s)`,
      c.projets      && `${c.projets} projet(s)`,
      c.interventions && `${c.interventions} intervention(s)`,
      c.tickets      && `${c.tickets} ticket(s) SAV`,
    ].filter(Boolean);

    if (liens.length > 0) {
      throw Object.assign(
        new Error(
          `Ce client est rattaché à ${liens.join(', ')} — suppression impossible. ` +
          `Passez-le plutôt en statut « Inactif ».`,
        ),
        { status: 409 },
      );
    }
    return prisma.client.delete({ where: { id } });
  },
};
