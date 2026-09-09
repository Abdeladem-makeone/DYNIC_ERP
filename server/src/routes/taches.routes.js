import { Router } from 'express';
import { prisma }    from '../db.js';
import { verifyJWT } from '../middleware/verifyJWT.js';
import { checkRole } from '../middleware/checkRole.js';
import { createNotif } from '../utils/notif.js';

const router = Router();
router.use(verifyJWT);

// GET /api/taches?projetId=&employeId=&statut=&limit=
router.get('/', checkRole('projets', 'read'), async (req, res, next) => {
  try {
    const { projetId, employeId, statut, limit = 200 } = req.query;
    const where = {
      ...(projetId  ? { projetId }  : {}),
      ...(employeId ? { employeId } : {}),
      ...(statut    ? { statut }    : {}),
    };
    const items = await prisma.tache.findMany({
      where,
      take: parseInt(limit),
      orderBy: { createdAt: 'desc' },
      include: {
        projet:  { select: { id: true, nom: true, numero: true } },
        employe: { select: { id: true, nom: true, prenom: true } },
      },
    });
    res.json({ items, total: items.length });
  } catch (e) { next(e); }
});

// POST /api/taches
router.post('/', checkRole('projets', 'write'), async (req, res, next) => {
  try {
    const { deadline, ...rest } = req.body;
    const item = await prisma.tache.create({
      data: {
        ...rest,
        ...(deadline ? { deadline: new Date(deadline.length === 10 ? `${deadline}T00:00:00.000Z` : deadline) } : {}),
      },
      include: {
        projet:  { select: { id: true, nom: true, numero: true } },
        employe: { select: { id: true, nom: true, prenom: true } },
      },
    });
    // Notification si tâche assignée à un employé lié à un user
    if (item.employeId) {
      const emp = await prisma.employe.findUnique({ where: { id: item.employeId }, select: { userId: true, nom: true } });
      if (emp?.userId) {
        await createNotif(emp.userId, {
          type:    'info',
          titre:   'Nouvelle tâche assignée',
          message: `"${item.nom}" vous a été assignée${item.projet ? ` — Projet ${item.projet.numero}` : ''}.`,
          lien:    '/taches',
        });
      }
    }
    res.status(201).json(item);
  } catch (e) { next(e); }
});

// PUT /api/taches/:id
router.put('/:id', checkRole('projets', 'write'), async (req, res, next) => {
  try {
    const { deadline, ...rest } = req.body;
    const item = await prisma.tache.update({
      where: { id: req.params.id },
      data: {
        ...rest,
        ...(deadline ? { deadline: new Date(deadline.length === 10 ? `${deadline}T00:00:00.000Z` : deadline) } : {}),
      },
      include: {
        projet:  { select: { id: true, nom: true, numero: true } },
        employe: { select: { id: true, nom: true, prenom: true } },
      },
    });
    // Notification si tâche (ré)assignée
    if (rest.employeId && item.employeId) {
      const emp = await prisma.employe.findUnique({ where: { id: item.employeId }, select: { userId: true } });
      if (emp?.userId) {
        await createNotif(emp.userId, {
          type:    'info',
          titre:   'Tâche mise à jour',
          message: `"${item.nom}" vous a été assignée.`,
          lien:    '/taches',
        });
      }
    }
    res.json(item);
  } catch (e) { next(e); }
});

// DELETE /api/taches/:id
router.delete('/:id', checkRole('projets', 'full'), async (req, res, next) => {
  try {
    await prisma.tache.delete({ where: { id: req.params.id } });
    res.status(204).end();
  } catch (e) { next(e); }
});

export default router;
