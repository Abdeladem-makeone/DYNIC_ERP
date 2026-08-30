import { Router } from 'express';
import { prisma }    from '../db.js';
import { verifyJWT } from '../middleware/verifyJWT.js';
import { checkRole } from '../middleware/checkRole.js';

const router = Router();
router.use(verifyJWT);

// GET /api/temps?projetId=&employeId=&dateDebut=&dateFin=&limit=
router.get('/', checkRole('projets', 'read'), async (req, res, next) => {
  try {
    const { projetId, employeId, dateDebut, dateFin, limit = 200 } = req.query;
    const where = {
      ...(employeId ? { employeId } : {}),
      ...(projetId  ? { tache: { projetId } } : {}),
      ...((dateDebut || dateFin) ? {
        date: {
          ...(dateDebut ? { gte: new Date(dateDebut) } : {}),
          ...(dateFin   ? { lte: new Date(dateFin)   } : {}),
        },
      } : {}),
    };
    const items = await prisma.temps.findMany({
      where,
      take: parseInt(limit),
      orderBy: { date: 'desc' },
      include: {
        employe: { select: { id: true, nom: true, prenom: true, salaireHoraire: true } },
        tache:   { select: { id: true, nom: true, projet: { select: { id: true, nom: true, numero: true } } } },
      },
    });
    res.json({ items, total: items.length });
  } catch (e) { next(e); }
});

// POST /api/temps
router.post('/', checkRole('projets', 'write'), async (req, res, next) => {
  try {
    const { date, ...rest } = req.body;
    const item = await prisma.temps.create({
      data: {
        ...rest,
        date: date ? new Date(date.length === 10 ? `${date}T00:00:00.000Z` : date) : new Date(),
      },
      include: {
        employe: { select: { id: true, nom: true, prenom: true, salaireHoraire: true } },
        tache:   { select: { id: true, nom: true, projet: { select: { id: true, nom: true, numero: true } } } },
      },
    });
    res.status(201).json(item);
  } catch (e) { next(e); }
});

// DELETE /api/temps/:id
router.delete('/:id', checkRole('projets', 'write'), async (req, res, next) => {
  try {
    await prisma.temps.delete({ where: { id: req.params.id } });
    res.status(204).end();
  } catch (e) { next(e); }
});

export default router;
