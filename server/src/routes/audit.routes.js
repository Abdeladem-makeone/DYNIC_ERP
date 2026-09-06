import { Router } from 'express';
import { prisma }     from '../db.js';
import { verifyJWT }  from '../middleware/verifyJWT.js';
import { checkRole }  from '../middleware/checkRole.js';

const router = Router();
router.use(verifyJWT);

// GET /api/audit — journal d'audit technique (avant/après). Réservé admin.
router.get('/', checkRole('parametres', 'read'), async (req, res, next) => {
  try {
    const { entityType, entityId, userId, action, page = 1, limit = 50 } = req.query;
    const take = Math.min(Number(limit) || 50, 200);
    const skip = (Number(page) - 1) * take;
    const where = {
      ...(entityType && { entityType }),
      ...(entityId   && { entityId }),
      ...(userId     && { userId }),
      ...(action     && { action }),
    };
    const [items, total] = await Promise.all([
      prisma.auditLog.findMany({ where, orderBy: { createdAt: 'desc' }, skip, take }),
      prisma.auditLog.count({ where }),
    ]);
    res.json({ items, total, page: Number(page), pages: Math.ceil(total / take) });
  } catch (e) { next(e); }
});

// GET /api/audit/:entityType/:entityId — historique d'une entité.
router.get('/:entityType/:entityId', checkRole('parametres', 'read'), async (req, res, next) => {
  try {
    const { entityType, entityId } = req.params;
    const items = await prisma.auditLog.findMany({
      where:   { entityType, entityId },
      orderBy: { createdAt: 'desc' },
      take:    100,
    });
    res.json({ items });
  } catch (e) { next(e); }
});

export default router;
