import { prisma } from '../db.js';
import { Prisma } from '@prisma/client';

export const stockService = {
  async findAll({ page = 1, limit = 50, search, alerte } = {}) {
    const skip = (page - 1) * limit;

    // Get produits with stock
    const produits = await prisma.produit.findMany({
      where: {
        actif: true,
        ...(search ? {
          OR: [
            { nom:       { contains: search, mode: 'insensitive' } },
            { reference: { contains: search, mode: 'insensitive' } },
          ],
        } : {}),
      },
      include: { stocks: { select: { id: true, quantite: true, emplacement: true } } },
      orderBy: { nom: 'asc' },
    });

    const enriched = produits.map(p => {
      const stockTotal = p.stocks.reduce((s, st) => s + Number(st.quantite), 0);
      return { ...p, stockTotal, enAlerte: Number(p.stockMin) > 0 && stockTotal < Number(p.stockMin) };
    });

    const filtered = alerte === 'true' ? enriched.filter(p => p.enAlerte) : enriched;
    const total    = filtered.length;
    const items    = filtered.slice(skip, skip + limit);

    return { items, total, page, limit, pages: Math.ceil(total / limit) };
  },

  async getMouvements({ page = 1, limit = 20, produitId } = {}) {
    const skip  = (page - 1) * limit;
    const where = produitId
      ? { stock: { produitId } }
      : {};

    const [items, total] = await Promise.all([
      prisma.mouvementStock.findMany({
        where, skip, take: limit,
        orderBy: { date: 'desc' },
        include: {
          stock: {
            include: { produit: { select: { id: true, nom: true, reference: true, unite: true } } },
          },
        },
      }),
      prisma.mouvementStock.count({ where }),
    ]);

    return { items, total, page, limit, pages: Math.ceil(total / limit) };
  },

  async ajusterStock({ produitId, emplacement = 'Principal', quantite, type, motif, reference }) {
    return prisma.$transaction(async tx => {
      // Upsert stock entry
      const stock = await tx.stock.upsert({
        where: { produitId_emplacement: { produitId, emplacement } },
        update: {},
        create: { produitId, emplacement, quantite: 0 },
      });

      // Compute new quantity
      const current = Number(stock.quantite);
      let newQty;
      if (type === 'ENTREE')      newQty = current + quantite;
      else if (type === 'SORTIE') newQty = current - quantite;
      else                         newQty = quantite; // AJUSTEMENT

      if (newQty < 0) throw Object.assign(new Error('Stock insuffisant'), { status: 400 });

      // Update stock + create movement
      const [updated] = await Promise.all([
        tx.stock.update({
          where: { id: stock.id },
          data:  { quantite: new Prisma.Decimal(newQty) },
        }),
        tx.mouvementStock.create({
          data: { stockId: stock.id, type, quantite, motif, reference },
        }),
      ]);

      return updated;
    });
  },
};
