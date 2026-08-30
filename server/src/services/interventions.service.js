import { prisma } from '../db.js';
import { createNotif } from '../utils/notif.js';

export const interventionsService = {
  async findAll({ page = 1, limit = 20, statut, type, clientId, employeId, search } = {}) {
    const skip  = (page - 1) * limit;
    const where = {
      ...(statut    ? { statut }    : {}),
      ...(type      ? { type }      : {}),
      ...(clientId  ? { clientId }  : {}),
      ...(employeId ? { employeId } : {}),
      ...(search ? {
        OR: [
          { numero:      { contains: search, mode: 'insensitive' } },
          { description: { contains: search, mode: 'insensitive' } },
        ],
      } : {}),
    };

    const [items, total] = await Promise.all([
      prisma.intervention.findMany({
        where, skip, take: limit,
        orderBy: { date: 'desc' },
        include: {
          client:  { select: { id: true, nom: true, telephone: true } },
          employe: { select: { id: true, nom: true, prenom: true } },
        },
      }),
      prisma.intervention.count({ where }),
    ]);

    return { items, total, page, limit, pages: Math.ceil(total / limit) };
  },

  async findOne(id) {
    return prisma.intervention.findUniqueOrThrow({
      where: { id },
      include: {
        client:  true,
        employe: { select: { id: true, nom: true, prenom: true, email: true } },
        ticket:  true,
      },
    });
  },

  async create(data) {
    const parseDate = (d) => d ? new Date(d.length === 10 ? `${d}T00:00:00.000Z` : d) : undefined;
    const numero    = `INT-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}`;
    const dateVal   = parseDate(data.date) ?? new Date();

    // ── Auto-affectation technicien si aucun fourni ───────────────────────────
    let employeId = data.employeId ?? null;
    if (!employeId) {
      const technicien = await prisma.employe.findFirst({
        where: {
          actif: true,
          role: { nom: { in: ['technicien', 'Technicien', 'TECHNICIEN'] } },
        },
        select: { id: true, nom: true, prenom: true, userId: true },
      });
      if (technicien) {
        employeId = technicien.id;
        // Notifier le technicien si lié à un compte user
        if (technicien.userId) {
          await createNotif(technicien.userId, {
            type:    'info',
            titre:   'Nouvelle intervention assignée',
            message: `Intervention ${numero} vous a été affectée automatiquement.`,
            lien:    '/interventions',
          });
        }
      }
    }

    const intervention = await prisma.intervention.create({
      data: { ...data, employeId, numero, date: dateVal },
      include: {
        client:  { select: { id: true, nom: true } },
        employe: { select: { id: true, nom: true, prenom: true } },
      },
    });
    return intervention;
  },

  async update(id, data) {
    return prisma.intervention.update({
      where: { id },
      data,
      include: {
        client:  { select: { id: true, nom: true } },
        employe: { select: { id: true, nom: true, prenom: true } },
      },
    });
  },

  async remove(id) {
    return prisma.intervention.delete({ where: { id } });
  },

  // Tickets SAV
  async findTickets({ page = 1, limit = 20, statut, priorite, clientId } = {}) {
    const skip  = (page - 1) * limit;
    const where = {
      ...(statut   ? { statut }   : {}),
      ...(priorite ? { priorite } : {}),
      ...(clientId ? { clientId } : {}),
    };

    const [items, total] = await Promise.all([
      prisma.supportTicket.findMany({
        where, skip, take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          client:  { select: { id: true, nom: true } },
          employe: { select: { id: true, nom: true, prenom: true } },
        },
      }),
      prisma.supportTicket.count({ where }),
    ]);

    return { items, total, page, limit };
  },

  async createTicket(data) {
    const numero = `TKT-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}`;
    return prisma.supportTicket.create({
      data: { ...data, numero },
      include: { client: { select: { id: true, nom: true } } },
    });
  },

  async updateTicket(id, data) {
    return prisma.supportTicket.update({
      where: { id },
      data,
    });
  },
};
