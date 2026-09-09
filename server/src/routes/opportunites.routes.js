import { Router } from 'express';
import { prisma }    from '../db.js';
import { verifyJWT } from '../middleware/verifyJWT.js';
import { checkRole } from '../middleware/checkRole.js';
import { createNotif, getAdminUserIds } from '../utils/notif.js';

const router = Router();
router.use(verifyJWT);

router.get('/', checkRole('crm', 'read'), async (req, res, next) => {
  try {
    const { etape, search, page = 1, limit = 100 } = req.query;
    const skip = (Number(page) - 1) * Number(limit);
    const where = {
      ...(etape && etape !== 'tous' ? { etape } : {}),
      ...(search ? {
        OR: [
          { clientNom:   { contains: search, mode: 'insensitive' } },
          { description: { contains: search, mode: 'insensitive' } },
        ],
      } : {}),
    };
    const [items, total] = await Promise.all([
      prisma.opportunite.findMany({ where, skip, take: Number(limit), orderBy: { date: 'desc' } }),
      prisma.opportunite.count({ where }),
    ]);
    res.json({ items, total });
  } catch (e) { next(e); }
});

router.post('/', checkRole('crm', 'write'), async (req, res, next) => {
  try {
    const { clientNom, montant, date, responsable, etape, description, probabilite } = req.body;
    if (!clientNom) return res.status(400).json({ error: 'clientNom requis' });
    const opp = await prisma.opportunite.create({
      data: {
        clientNom,
        montant:     montant     ? Number(montant)     : 0,
        date:        date        ? new Date(date)       : new Date(),
        responsable: responsable ?? '',
        etape:       etape       ?? 'PROSPECT',
        description,
        probabilite: probabilite ? Number(probabilite) : 0,
      },
    });
    res.status(201).json(opp);
  } catch (e) { next(e); }
});

router.put('/:id', checkRole('crm', 'write'), async (req, res, next) => {
  try {
    const { etape, montant, description, probabilite, responsable } = req.body;

    // Lire l'étape précédente pour détecter le passage à GAGNE
    const prev = await prisma.opportunite.findUnique({ where: { id: req.params.id }, select: { etape: true, clientNom: true } });

    const opp = await prisma.opportunite.update({
      where: { id: req.params.id },
      data: {
        ...(etape       !== undefined && { etape }),
        ...(montant     !== undefined && { montant: Number(montant) }),
        ...(description !== undefined && { description }),
        ...(probabilite !== undefined && { probabilite: Number(probabilite) }),
        ...(responsable !== undefined && { responsable }),
      },
    });

    // ── Automatisation : Opportunité GAGNE → Création de projet ──────────────
    if (etape === 'GAGNE' && prev?.etape !== 'GAGNE') {
      const numero = `PRJ-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}`;
      const projet = await prisma.projet.create({
        data: {
          numero,
          nom:     `Projet — ${opp.clientNom}`,
          statut:  'EN_COURS',
          budget:  opp.montant ?? 0,
        },
      });

      // Créer tâches par défaut
      const tachesDefaut = [
        'Réunion de lancement',
        'Analyse des besoins',
        'Développement / Réalisation',
        'Tests et validation',
        'Livraison finale',
      ];
      await prisma.tache.createMany({
        data: tachesDefaut.map((nom, ordre) => ({
          projetId: projet.id,
          nom,
          priorite: 'NORMALE',
          statut:   'A_FAIRE',
          ordre,
        })),
      });

      // Notification pour les admins
      const adminIds = await getAdminUserIds();
      await createNotif(adminIds, {
        type:    'success',
        titre:   'Opportunité gagnée — Projet créé',
        message: `"${opp.clientNom}" → ${projet.numero} créé automatiquement avec 5 tâches.`,
        lien:    `/projets`,
      });
    }

    res.json(opp);
  } catch (e) { next(e); }
});

router.delete('/:id', checkRole('crm', 'write'), async (req, res, next) => {
  try {
    await prisma.opportunite.delete({ where: { id: req.params.id } });
    res.status(204).end();
  } catch (e) { next(e); }
});

export default router;
