import { Router } from 'express';
import { prisma }    from '../db.js';
import { verifyJWT } from '../middleware/verifyJWT.js';
import { checkRole } from '../middleware/checkRole.js';

const router = Router();
router.use(verifyJWT);

// Auto-generate ref
async function nextRef() {
  const last = await prisma.ordreFabrication.findFirst({ orderBy: { createdAt: 'desc' }, select: { ref: true } });
  if (!last) return 'OF-2026-001';
  const m = last.ref.match(/(\d+)$/);
  const n = m ? parseInt(m[1]) + 1 : 1;
  return `OF-${new Date().getFullYear()}-${String(n).padStart(3, '0')}`;
}

router.get('/', checkRole('production', 'read'), async (req, res, next) => {
  try {
    const { statut, search, page = 1, limit = 50 } = req.query;
    const skip = (Number(page) - 1) * Number(limit);
    const where = {
      ...(statut && statut !== 'tous' ? { statut } : {}),
      ...(search ? {
        OR: [
          { produit: { contains: search, mode: 'insensitive' } },
          { ref:     { contains: search, mode: 'insensitive' } },
          { clientNom: { contains: search, mode: 'insensitive' } },
        ],
      } : {}),
    };
    const [items, total] = await Promise.all([
      prisma.ordreFabrication.findMany({ where, skip, take: Number(limit), orderBy: { createdAt: 'desc' } }),
      prisma.ordreFabrication.count({ where }),
    ]);
    res.json({ items, total, page: Number(page), limit: Number(limit) });
  } catch (e) { next(e); }
});

router.get('/:id', checkRole('production', 'read'), async (req, res, next) => {
  try {
    const item = await prisma.ordreFabrication.findUniqueOrThrow({ where: { id: req.params.id } });
    res.json(item);
  } catch (e) { next(e); }
});

router.post('/', checkRole('production', 'write'), async (req, res, next) => {
  try {
    const { produit, clientNom, quantite, bom, debut, fin, statut, notes } = req.body;
    if (!produit || !quantite) return res.status(400).json({ error: 'produit et quantite requis' });
    const ref = await nextRef();
    const of = await prisma.ordreFabrication.create({
      data: {
        ref, produit, clientNom, quantite: Number(quantite), bom,
        debut: new Date(debut), fin: new Date(fin),
        statut: statut ?? 'PLANIFIE', notes,
      },
    });
    res.status(201).json(of);
  } catch (e) { next(e); }
});

router.put('/:id', checkRole('production', 'write'), async (req, res, next) => {
  try {
    const { statut, progression, notes, fin } = req.body;
    const of = await prisma.ordreFabrication.update({
      where: { id: req.params.id },
      data: {
        ...(statut      !== undefined && { statut }),
        ...(progression !== undefined && { progression: Number(progression) }),
        ...(notes       !== undefined && { notes }),
        ...(fin         !== undefined && { fin: new Date(fin) }),
      },
    });
    res.json(of);
  } catch (e) { next(e); }
});

router.delete('/:id', checkRole('production', 'full'), async (req, res, next) => {
  try {
    await prisma.ordreFabrication.delete({ where: { id: req.params.id } });
    res.status(204).end();
  } catch (e) { next(e); }
});

export default router;
