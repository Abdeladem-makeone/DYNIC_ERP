/**
 * /api/fournisseurs — CRUD fournisseurs & prestataires
 * + GET /:id/details — agrégation complète (matières, achats, stats)
 */
import { Router } from 'express';
import { prisma }    from '../db.js';
import { verifyJWT } from '../middleware/verifyJWT.js';
import { checkRole } from '../middleware/checkRole.js';

const router = Router();
router.use(verifyJWT);

// ── GET /api/fournisseurs ──────────────────────────────────────────────────────
router.get('/', checkRole('stock', 'read'), async (req, res, next) => {
  try {
    const { search, actif, type, page = 1, limit = 100 } = req.query;
    const skip = (Number(page) - 1) * Number(limit);
    const where = {
      ...(actif !== undefined ? { actif: actif === 'true' } : {}),
      ...(type  ? { type: String(type).toUpperCase() } : {}),
      ...(search ? {
        OR: [
          { nom:       { contains: String(search), mode: 'insensitive' } },
          { code:      { contains: String(search), mode: 'insensitive' } },
          { email:     { contains: String(search), mode: 'insensitive' } },
          { telephone: { contains: String(search), mode: 'insensitive' } },
        ],
      } : {}),
    };
    const [items, total] = await Promise.all([
      prisma.fournisseur.findMany({
        where, skip, take: Number(limit),
        orderBy: { nom: 'asc' },
        include: { _count: { select: { achats: true, variantes: true } } },
      }),
      prisma.fournisseur.count({ where }),
    ]);
    res.json({ items, total });
  } catch (e) { next(e); }
});

// ── GET /api/fournisseurs/:id ──────────────────────────────────────────────────
router.get('/:id', checkRole('stock', 'read'), async (req, res, next) => {
  try {
    const f = await prisma.fournisseur.findUniqueOrThrow({
      where: { id: req.params.id },
      include: { _count: { select: { achats: true, variantes: true } } },
    });
    res.json(f);
  } catch (e) { next(e); }
});

// ── GET /api/fournisseurs/:id/details — agrégation complète ───────────────────
router.get('/:id/details', checkRole('stock', 'read'), async (req, res, next) => {
  try {
    const id = req.params.id;
    const [fournisseur, variantes, achats, stats] = await Promise.all([
      prisma.fournisseur.findUniqueOrThrow({ where: { id } }),
      prisma.matiereVariante.findMany({
        where: { fournisseurId: id, actif: true },
        include: {
          matiere: {
            select: { id: true, reference: true, designation: true, matiere: true, unite: true, imageUrl: true },
          },
          stockMatiere: { select: { quantite: true } },
        },
        orderBy: { marque: 'asc' },
      }),
      prisma.achat.findMany({
        where: { fournisseurId: id },
        orderBy: { date: 'desc' },
        take: 20,
        include: { lignes: { select: { designation: true, quantite: true, prixUnitaire: true, total: true } } },
      }),
      prisma.achat.aggregate({
        where: { fournisseurId: id },
        _sum:   { total: true },
        _count: { id: true },
      }),
    ]);

    res.json({
      fournisseur,
      variantes: variantes.map(v => ({
        ...v,
        stockTotal: v.stockMatiere.reduce((s, st) => s + Number(st.quantite), 0),
      })),
      achats,
      stats: {
        montantTotal:    Number(stats._sum.total ?? 0),
        nombreAchats:    stats._count.id,
        nombreMatieres:  variantes.length,
      },
    });
  } catch (e) { next(e); }
});

// ── POST /api/fournisseurs ─────────────────────────────────────────────────────
router.post('/', checkRole('stock', 'write'), async (req, res, next) => {
  try {
    const { nom, type = 'FOURNISSEUR', email, telephone, adresse, ville, pays, ice, notes } = req.body;
    if (!nom) return res.status(400).json({ error: 'Le nom du fournisseur est obligatoire.' });

    const count  = await prisma.fournisseur.count();
    const prefix = type?.toUpperCase() === 'PRESTATAIRE' ? 'PRES' : 'FOUR';
    const code   = `${prefix}-${String(count + 1).padStart(4, '0')}`;

    const f = await prisma.fournisseur.create({
      data: {
        code, nom,
        type: type?.toUpperCase() === 'PRESTATAIRE' ? 'PRESTATAIRE' : 'FOURNISSEUR',
        email, telephone, adresse,
        ville, pays: pays ?? 'Maroc', ice, notes,
      },
    });
    res.status(201).json(f);
  } catch (e) { next(e); }
});

// ── PUT /api/fournisseurs/:id ──────────────────────────────────────────────────
router.put('/:id', checkRole('stock', 'write'), async (req, res, next) => {
  try {
    const { nom, type, email, telephone, adresse, ville, pays, ice, notes, actif } = req.body;
    const f = await prisma.fournisseur.update({
      where: { id: req.params.id },
      data: {
        ...(nom       !== undefined && { nom }),
        ...(type      !== undefined && { type: type?.toUpperCase() === 'PRESTATAIRE' ? 'PRESTATAIRE' : 'FOURNISSEUR' }),
        ...(email     !== undefined && { email }),
        ...(telephone !== undefined && { telephone }),
        ...(adresse   !== undefined && { adresse }),
        ...(ville     !== undefined && { ville }),
        ...(pays      !== undefined && { pays }),
        ...(ice       !== undefined && { ice }),
        ...(notes     !== undefined && { notes }),
        ...(actif     !== undefined && { actif: Boolean(actif) }),
      },
    });
    res.json(f);
  } catch (e) { next(e); }
});

// ── DELETE /api/fournisseurs/:id ───────────────────────────────────────────────
router.delete('/:id', checkRole('stock', 'full'), async (req, res, next) => {
  try {
    const [nAchats, nVariantes] = await Promise.all([
      prisma.achat.count({ where: { fournisseurId: req.params.id } }),
      prisma.matiereVariante.count({ where: { fournisseurId: req.params.id } }),
    ]);
    if (nAchats + nVariantes > 0) {
      return res.status(409).json({
        error: `Ce fournisseur est lié à ${nAchats} achat(s) et ${nVariantes} variante(s) de matières.`,
      });
    }
    await prisma.fournisseur.delete({ where: { id: req.params.id } });
    res.status(204).end();
  } catch (e) { next(e); }
});

export default router;
