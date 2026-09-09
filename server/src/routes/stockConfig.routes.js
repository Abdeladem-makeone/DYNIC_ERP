/**
 * /api/stock-config — Configuration dynamique (unités, couleurs, finitions, marques, catégories)
 * Ces données alimentent les selects dans les formulaires
 */
import { Router } from 'express';
import { prisma }    from '../db.js';
import { verifyJWT } from '../middleware/verifyJWT.js';
import { checkRole } from '../middleware/checkRole.js';

const router = Router();
router.use(verifyJWT);

const TYPES_VALIDES = ['unite', 'couleur', 'finition', 'marque', 'categorie', 'matiere', 'conditionnement'];

// ── GET /api/stock-config — tout ou par type ──────────────────────────────────
router.get('/', checkRole('stock', 'read'), async (req, res, next) => {
  try {
    const { type } = req.query;
    const where = type ? { type: String(type) } : {};
    const items = await prisma.stockConfig.findMany({
      where,
      orderBy: [{ type: 'asc' }, { ordre: 'asc' }, { valeur: 'asc' }],
    });

    // Grouper par type si pas de filtre
    if (!type) {
      const grouped = {};
      for (const item of items) {
        if (!grouped[item.type]) grouped[item.type] = [];
        grouped[item.type].push(item);
      }
      return res.json(grouped);
    }
    res.json(items);
  } catch (e) { next(e); }
});

// ── POST /api/stock-config — ajouter une entrée ───────────────────────────────
router.post('/', checkRole('stock', 'write'), async (req, res, next) => {
  try {
    const { type, code, valeur, ordre } = req.body;
    if (!type || !valeur) return res.status(400).json({ error: 'type et valeur sont requis.' });
    if (!TYPES_VALIDES.includes(type)) {
      return res.status(400).json({ error: `Type invalide. Valeurs acceptées: ${TYPES_VALIDES.join(', ')}` });
    }
    // Code auto si absent : 3 premières lettres maj
    const finalCode = (code ?? valeur.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4)).toUpperCase();
    const item = await prisma.stockConfig.create({
      data: { type, code: finalCode, valeur: String(valeur).trim(), ordre: Number(ordre ?? 0) },
    });
    res.status(201).json(item);
  } catch (e) { next(e); }
});

// ── PUT /api/stock-config/:id ─────────────────────────────────────────────────
router.put('/:id', checkRole('stock', 'write'), async (req, res, next) => {
  try {
    const { code, valeur, ordre } = req.body;
    const item = await prisma.stockConfig.update({
      where: { id: req.params.id },
      data: {
        ...(code   !== undefined && { code: String(code).toUpperCase() }),
        ...(valeur !== undefined && { valeur: String(valeur).trim() }),
        ...(ordre  !== undefined && { ordre: Number(ordre) }),
      },
    });
    res.json(item);
  } catch (e) { next(e); }
});

// ── DELETE /api/stock-config/:id ──────────────────────────────────────────────
router.delete('/:id', checkRole('stock', 'full'), async (req, res, next) => {
  try {
    await prisma.stockConfig.delete({ where: { id: req.params.id } });
    res.status(204).end();
  } catch (e) { next(e); }
});

// ── POST /api/stock-config/seed — amorcer les valeurs par défaut ──────────────
router.post('/seed', checkRole('parametres', 'full'), async (req, res, next) => {
  try {
    const defaults = [
      // Unités
      { type: 'unite',    code: 'PLQ',  valeur: 'plaque',         ordre: 1 },
      { type: 'unite',    code: 'BAR',  valeur: 'barre',          ordre: 2 },
      { type: 'unite',    code: 'RLX',  valeur: 'rouleau',        ordre: 3 },
      { type: 'unite',    code: 'PRF',  valeur: 'profil',         ordre: 4 },
      { type: 'unite',    code: 'TUB',  valeur: 'tube',           ordre: 5 },
      { type: 'unite',    code: 'PCS',  valeur: 'pièce',          ordre: 6 },
      { type: 'unite',    code: 'KIT',  valeur: 'kit',            ordre: 7 },
      { type: 'unite',    code: 'M2',   valeur: 'm²',             ordre: 8 },
      { type: 'unite',    code: 'ML',   valeur: 'mètre linéaire', ordre: 9 },
      { type: 'unite',    code: 'KGR',  valeur: 'kg',             ordre: 10 },
      // Couleurs
      { type: 'couleur',  code: 'NR',   valeur: 'Noir',           ordre: 1 },
      { type: 'couleur',  code: 'BL',   valeur: 'Blanc',          ordre: 2 },
      { type: 'couleur',  code: 'GR',   valeur: 'Gris',           ordre: 3 },
      { type: 'couleur',  code: 'ARG',  valeur: 'Argent',         ordre: 4 },
      { type: 'couleur',  code: 'DO',   valeur: 'Doré',           ordre: 5 },
      { type: 'couleur',  code: 'BZ',   valeur: 'Bronze',         ordre: 6 },
      { type: 'couleur',  code: 'NT',   valeur: 'Naturel',        ordre: 7 },
      { type: 'couleur',  code: 'TR',   valeur: 'Transparent',    ordre: 8 },
      // Finitions
      { type: 'finition', code: 'MAT',  valeur: 'Mat',            ordre: 1 },
      { type: 'finition', code: 'BRI',  valeur: 'Brillant',       ordre: 2 },
      { type: 'finition', code: 'SAT',  valeur: 'Satiné',         ordre: 3 },
      { type: 'finition', code: 'BRS',  valeur: 'Brossé',         ordre: 4 },
      { type: 'finition', code: 'ANO',  valeur: 'Anodisé',        ordre: 5 },
      { type: 'finition', code: 'MIR',  valeur: 'Miroir',         ordre: 6 },
      { type: 'finition', code: 'TEX',  valeur: 'Texturé',        ordre: 7 },
      // Matières
      { type: 'matiere',  code: 'ACM',  valeur: 'Aluminium composite', ordre: 1 },
      { type: 'matiere',  code: 'ALU',  valeur: 'Aluminium',      ordre: 2 },
      { type: 'matiere',  code: 'INX',  valeur: 'Acier inoxydable', ordre: 3 },
      { type: 'matiere',  code: 'ACR',  valeur: 'Acier',          ordre: 4 },
      { type: 'matiere',  code: 'DIB',  valeur: 'Dibond',         ordre: 5 },
      { type: 'matiere',  code: 'PLX',  valeur: 'Plexiglas',      ordre: 6 },
      { type: 'matiere',  code: 'PVC',  valeur: 'PVC',            ordre: 7 },
      { type: 'matiere',  code: 'BOI',  valeur: 'Bois',           ordre: 8 },
      { type: 'matiere',  code: 'VER',  valeur: 'Verre',          ordre: 9 },
      // Catégories produits
      { type: 'categorie',code: 'SIG',  valeur: 'Signalétique',   ordre: 1 },
      { type: 'categorie',code: 'STR',  valeur: 'Structure',      ordre: 2 },
      { type: 'categorie',code: 'REV',  valeur: 'Revêtement',     ordre: 3 },
      { type: 'categorie',code: 'ACC',  valeur: 'Accessoire',     ordre: 4 },
      { type: 'categorie',code: 'SER',  valeur: 'Service',        ordre: 5 },
    ];

    let created = 0;
    for (const d of defaults) {
      try {
        await prisma.stockConfig.create({ data: d });
        created++;
      } catch { /* skipDuplicates */ }
    }
    res.json({ ok: true, created, total: defaults.length });
  } catch (e) { next(e); }
});

export default router;
