import { Router } from 'express';
import { prisma }    from '../db.js';
import { verifyJWT } from '../middleware/verifyJWT.js';
import { checkRole } from '../middleware/checkRole.js';

const router = Router();
router.use(verifyJWT);

router.get('/', checkRole('services', 'read'), async (req, res, next) => {
  try {
    const { date, page = 1, limit = 100 } = req.query;
    const skip = (Number(page) - 1) * Number(limit);
    let where = {};
    if (date) {
      const d = new Date(date);
      const start = new Date(d); start.setHours(0, 0, 0, 0);
      const end   = new Date(d); end.setHours(23, 59, 59, 999);
      where = { date: { gte: start, lte: end } };
    }
    const [items, total] = await Promise.all([
      prisma.rendezVous.findMany({ where, skip, take: Number(limit), orderBy: { date: 'asc' } }),
      prisma.rendezVous.count({ where }),
    ]);
    res.json({ items, total });
  } catch (e) { next(e); }
});

router.post('/', checkRole('services', 'write'), async (req, res, next) => {
  try {
    const { titre, date, duree, lieu, contact, type, notes } = req.body;
    if (!titre || !date) return res.status(400).json({ error: 'titre et date requis' });
    const rdv = await prisma.rendezVous.create({
      data: { titre, date: new Date(date), duree: duree ?? '1h', lieu, contact, type: type ?? 'Client', notes },
    });
    res.status(201).json(rdv);
  } catch (e) { next(e); }
});

router.put('/:id', checkRole('services', 'write'), async (req, res, next) => {
  try {
    const { titre, date, duree, lieu, contact, type, notes } = req.body;
    const rdv = await prisma.rendezVous.update({
      where: { id: req.params.id },
      data: {
        ...(titre   !== undefined && { titre }),
        ...(date    !== undefined && { date: new Date(date) }),
        ...(duree   !== undefined && { duree }),
        ...(lieu    !== undefined && { lieu }),
        ...(contact !== undefined && { contact }),
        ...(type    !== undefined && { type }),
        ...(notes   !== undefined && { notes }),
      },
    });
    res.json(rdv);
  } catch (e) { next(e); }
});

router.delete('/:id', checkRole('services', 'write'), async (req, res, next) => {
  try {
    await prisma.rendezVous.delete({ where: { id: req.params.id } });
    res.status(204).end();
  } catch (e) { next(e); }
});

export default router;
