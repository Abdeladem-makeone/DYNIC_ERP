import { Router }    from 'express';
import { prisma }    from '../db.js';
import { verifyJWT } from '../middleware/verifyJWT.js';
import { checkRole } from '../middleware/checkRole.js';

const router = Router();
router.use(verifyJWT);

// GET /api/roles — liste tous les rôles (JWT suffisant)
router.get('/', async (_req, res, next) => {
  try {
    const roles = await prisma.role.findMany({ orderBy: { nom: 'asc' } });
    res.json(roles);
  } catch (e) { next(e); }
});

// POST /api/roles — créer un rôle
router.post('/', checkRole('parametres', 'write'), async (req, res, next) => {
  try {
    const { nom, description, permissions } = req.body;
    const role = await prisma.role.create({
      data: { nom, description, permissions: permissions ?? {} },
    });
    res.status(201).json(role);
  } catch (e) { next(e); }
});

// PUT /api/roles/:id — modifier un rôle (nom, description, permissions)
router.put('/:id', checkRole('parametres', 'write'), async (req, res, next) => {
  try {
    const { nom, description, permissions } = req.body;
    const role = await prisma.role.update({
      where: { id: req.params.id },
      data: {
        ...(nom !== undefined        && { nom }),
        ...(description !== undefined && { description }),
        ...(permissions !== undefined && { permissions }),
      },
    });
    res.json(role);
  } catch (e) { next(e); }
});

// DELETE /api/roles/:id — supprimer un rôle
router.delete('/:id', checkRole('parametres', 'full'), async (req, res, next) => {
  try {
    await prisma.role.delete({ where: { id: req.params.id } });
    res.status(204).end();
  } catch (e) { next(e); }
});

export default router;
