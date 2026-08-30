import { Router } from 'express';
import { prisma }    from '../db.js';
import { verifyJWT } from '../middleware/verifyJWT.js';

const router = Router();
router.use(verifyJWT);

// GET /api/notifications — notifications de l'utilisateur connecté
router.get('/', async (req, res, next) => {
  try {
    const [items, unread] = await Promise.all([
      prisma.notification.findMany({
        where:   { userId: req.user.id },
        orderBy: { createdAt: 'desc' },
        take:    30,
      }),
      prisma.notification.count({ where: { userId: req.user.id, lu: false } }),
    ]);
    res.json({ items, unread });
  } catch (e) { next(e); }
});

// PUT /api/notifications/tout-lu — marquer tout comme lu
router.put('/tout-lu', async (req, res, next) => {
  try {
    await prisma.notification.updateMany({
      where: { userId: req.user.id, lu: false },
      data:  { lu: true },
    });
    res.json({ ok: true });
  } catch (e) { next(e); }
});

// PUT /api/notifications/:id/lu — marquer une notif comme lue
router.put('/:id/lu', async (req, res, next) => {
  try {
    await prisma.notification.updateMany({
      where: { id: req.params.id, userId: req.user.id },
      data:  { lu: true },
    });
    res.json({ ok: true });
  } catch (e) { next(e); }
});

// DELETE /api/notifications/:id
router.delete('/:id', async (req, res, next) => {
  try {
    await prisma.notification.deleteMany({ where: { id: req.params.id, userId: req.user.id } });
    res.status(204).end();
  } catch (e) { next(e); }
});

export default router;
