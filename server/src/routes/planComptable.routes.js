/**
 * /api/plan-comptable — Accès au plan comptable chargé lors du setup
 * GET  /api/plan-comptable          — liste tous les comptes (du pays configuré)
 * GET  /api/plan-comptable/:code    — un compte précis
 * POST /api/plan-comptable          — ajouter un compte personnalisé (admin)
 * PUT  /api/plan-comptable/:id      — modifier un compte
 * DELETE /api/plan-comptable/:id    — supprimer un compte non-système
 */
import { Router } from 'express';
import { prisma }  from '../db.js';
import { verifyJWT }  from '../middleware/verifyJWT.js';
import { checkRole }  from '../middleware/checkRole.js';

const router = Router();
router.use(verifyJWT);

// ── GET /api/plan-comptable ───────────────────────────────────────────────────
router.get('/', async (req, res, next) => {
  try {
    const company = await prisma.company.findFirst();
    const pays = company?.pays ?? 'MA';

    const { type, classe, search } = req.query;
    const where = {
      pays,
      ...(type   ? { type: String(type) }   : {}),
      ...(classe ? { classe: String(classe) }: {}),
      ...(search ? { OR: [
        { code: { contains: String(search), mode: 'insensitive' } },
        { nom:  { contains: String(search), mode: 'insensitive' } },
      ]} : {}),
    };

    const comptes = await prisma.planComptable.findMany({
      where,
      orderBy: { code: 'asc' },
    });

    res.json(comptes);
  } catch (e) { next(e); }
});

// ── GET /api/plan-comptable/:code ─────────────────────────────────────────────
router.get('/:code', async (req, res, next) => {
  try {
    const company = await prisma.company.findFirst();
    const pays = company?.pays ?? 'MA';

    const compte = await prisma.planComptable.findUnique({
      where: { code_pays: { code: req.params.code, pays } },
    });
    if (!compte) return res.status(404).json({ error: 'Compte introuvable.' });
    res.json(compte);
  } catch (e) { next(e); }
});

// ── POST /api/plan-comptable ──────────────────────────────────────────────────
router.post('/', checkRole('parametres', 'write'), async (req, res, next) => {
  try {
    const company = await prisma.company.findFirst();
    const pays = company?.pays ?? 'MA';

    const { code, nom, type, classe } = req.body;
    if (!code || !nom || !type || !classe) {
      return res.status(400).json({ error: 'code, nom, type et classe sont requis.' });
    }

    const compte = await prisma.planComptable.create({
      data: { code: String(code), nom: String(nom), type: String(type), classe: String(classe), pays, isSystem: false },
    });
    res.status(201).json(compte);
  } catch (e) { next(e); }
});

// ── PUT /api/plan-comptable/:id ───────────────────────────────────────────────
router.put('/:id', checkRole('parametres', 'write'), async (req, res, next) => {
  try {
    const { nom, type, classe } = req.body;
    const compte = await prisma.planComptable.update({
      where: { id: req.params.id },
      data: {
        ...(nom    ? { nom: String(nom) }    : {}),
        ...(type   ? { type: String(type) }  : {}),
        ...(classe ? { classe: String(classe) } : {}),
      },
    });
    res.json(compte);
  } catch (e) { next(e); }
});

// ── DELETE /api/plan-comptable/:id ────────────────────────────────────────────
router.delete('/:id', checkRole('parametres', 'full'), async (req, res, next) => {
  try {
    const compte = await prisma.planComptable.findUnique({ where: { id: req.params.id } });
    if (!compte) return res.status(404).json({ error: 'Compte introuvable.' });
    if (compte.isSystem) return res.status(403).json({ error: 'Les comptes système ne peuvent pas être supprimés.' });
    await prisma.planComptable.delete({ where: { id: req.params.id } });
    res.json({ ok: true });
  } catch (e) { next(e); }
});

export default router;
