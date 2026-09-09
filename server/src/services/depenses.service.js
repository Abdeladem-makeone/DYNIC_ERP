import { prisma } from '../db.js';
import { comptabiliserDepense, extourneSource } from './compta.service.js';

export const depensesService = {

  async findAll({ statut, categorie, employeId, page = 1, limit = 20 }) {
    const skip  = (page - 1) * limit;
    const where = {
      ...(statut    && { statut }),
      ...(categorie && { categorie }),
      ...(employeId && { employeId }),
    };
    const [data, total] = await Promise.all([
      prisma.depense.findMany({
        where, skip, take: limit,
        orderBy: { date: 'desc' },
        include: {
          employe: { select: { id: true, nom: true, prenom: true } },
          projet:  { select: { id: true, nom: true } },
        },
      }),
      prisma.depense.count({ where }),
    ]);
    return { data, total, page, pages: Math.ceil(total / limit) };
  },

  async findOne(id) {
    const d = await prisma.depense.findUnique({
      where: { id },
      include: {
        employe: { select: { id: true, nom: true, prenom: true } },
        projet:  { select: { id: true, nom: true } },
      },
    });
    if (!d) throw Object.assign(new Error('Dépense introuvable'), { status: 404 });
    return d;
  },

  async create(data) {
    const parseDate = (d) => d ? new Date(d.length === 10 ? `${d}T00:00:00.000Z` : d) : undefined;
    return prisma.depense.create({
      data: { ...data, ...(data.date && { date: parseDate(data.date) }) },
    });
  },

  async update(id, data) {
    const parseDate = (d) => d ? new Date(d.length === 10 ? `${d}T00:00:00.000Z` : d) : undefined;
    return prisma.depense.update({
      where: { id },
      data: { ...data, ...(data.date && { date: parseDate(data.date) }) },
    });
  },

  async remove(id) {
    await prisma.$transaction(async (tx) => {
      await extourneSource(tx, 'DEPENSE', id, { libelle: 'Suppression dépense' });
      await tx.depense.delete({ where: { id } });
    });
  },

  async approve(id) {
    return prisma.$transaction(async (tx) => {
      const d = await tx.depense.findUnique({ where: { id } });
      if (!d) throw Object.assign(new Error('Dépense introuvable'), { status: 404 });
      const updated = await tx.depense.update({ where: { id }, data: { statut: 'APPROUVEE' } });
      await comptabiliserDepense(tx, d);
      return updated;
    });
  },

  async reject(id) {
    return prisma.$transaction(async (tx) => {
      const updated = await tx.depense.update({ where: { id }, data: { statut: 'REJETEE' } });
      await extourneSource(tx, 'DEPENSE', id, { libelle: 'Rejet dépense' });
      return updated;
    });
  },
};
