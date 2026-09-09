/**
 * /api/matieres — Matières premières CRUD + variantes
 */
import { Router } from 'express';
import { prisma }    from '../db.js';
import { verifyJWT } from '../middleware/verifyJWT.js';
import { checkRole } from '../middleware/checkRole.js';
import { generateReference, generateDesignation, generateVarianteRef } from '../utils/reference.js';

const router = Router();
router.use(verifyJWT);

// ── Helpers ───────────────────────────────────────────────────────────────────

function ensureUnique(base, taken, suffix = 1) {
  const candidate = suffix === 1 ? base : `${base}-${suffix}`;
  if (!taken.has(candidate)) return candidate;
  return ensureUnique(base, taken, suffix + 1);
}

// ── GET /api/matieres — liste ─────────────────────────────────────────────────
router.get('/', checkRole('stock', 'read'), async (req, res, next) => {
  try {
    const { search, matiere, actif, page = 1, limit = 50 } = req.query;
    const skip = (Number(page) - 1) * Number(limit);

    const where = {
      ...(actif !== undefined ? { actif: actif === 'true' } : {}),
      ...(matiere ? { matiere: { contains: String(matiere), mode: 'insensitive' } } : {}),
      ...(search ? {
        OR: [
          { reference:   { contains: String(search), mode: 'insensitive' } },
          { designation: { contains: String(search), mode: 'insensitive' } },
          { matiere:     { contains: String(search), mode: 'insensitive' } },
          { marque:      { contains: String(search), mode: 'insensitive' } },
        ],
      } : {}),
    };

    const [items, total] = await Promise.all([
      prisma.matierePremiere.findMany({
        where, skip, take: Number(limit),
        orderBy: { reference: 'asc' },
        include: {
          variantes: {
            where: { actif: true },
            include: { fournisseur: { select: { id: true, nom: true, code: true } } },
          },
          stockMatiere: true,
        },
      }),
      prisma.matierePremiere.count({ where }),
    ]);

    // Enrichir avec stock total
    const enriched = items.map(m => ({
      ...m,
      stockTotal: m.stockMatiere.reduce((s, st) => s + Number(st.quantite), 0),
    }));

    res.json({ items: enriched, total, page: Number(page), limit: Number(limit) });
  } catch (e) { next(e); }
});

// ── GET /api/matieres/catalogue — pour sélecteurs ─────────────────────────────
router.get('/catalogue', async (req, res, next) => {
  try {
    const items = await prisma.matierePremiere.findMany({
      where: { actif: true },
      orderBy: { designation: 'asc' },
      select: {
        id: true, reference: true, designation: true, matiere: true,
        unite: true, prixAchat: true, prixVente: true, tva: true, imageUrl: true,
        variantes: {
          where: { actif: true },
          select: { id: true, reference: true, marque: true, prixAchat: true, fournisseurId: true },
        },
        stockMatiere: { select: { quantite: true } },
      },
    });
    res.json(items.map(m => ({
      ...m,
      stockTotal: m.stockMatiere.reduce((s, st) => s + Number(st.quantite), 0),
    })));
  } catch (e) { next(e); }
});

// ── GET /api/matieres/:id ─────────────────────────────────────────────────────
router.get('/:id', checkRole('stock', 'read'), async (req, res, next) => {
  try {
    const m = await prisma.matierePremiere.findUniqueOrThrow({
      where: { id: req.params.id },
      include: {
        variantes: {
          include: {
            fournisseur: { select: { id: true, nom: true, code: true } },
            stockMatiere: true,
          },
        },
        stockMatiere: {
          include: {
            mouvements: { orderBy: { date: 'desc' }, take: 20 },
          },
        },
      },
    });
    const stockTotal = m.stockMatiere.reduce((s, st) => s + Number(st.quantite), 0);
    res.json({ ...m, stockTotal });
  } catch (e) { next(e); }
});

// ── POST /api/matieres — créer ────────────────────────────────────────────────
router.post('/', checkRole('stock', 'write'), async (req, res, next) => {
  try {
    const {
      matiere, unite, dimensions, couleur, finition, marque,
      conditionnement, prixAchat, prixVente, tva, imageUrl, notes, actif,
      designation: manualDesig,
      reference:   manualRef,
    } = req.body;

    if (!matiere)  return res.status(400).json({ error: 'Le champ "matiere" est obligatoire.' });
    if (!unite)    return res.status(400).json({ error: 'Le champ "unite" est obligatoire.' });
    if (prixAchat == null) return res.status(400).json({ error: 'Le prix d\'achat est obligatoire.' });

    // Auto-génération référence si non fournie
    const autoRef   = generateReference({ matiere, unite, dimensions, couleur, finition, marque });
    const autoDesig = generateDesignation({ matiere, unite, dimensions, couleur, finition, marque });

    // Unicité de la référence
    const existing = await prisma.matierePremiere.findMany({
      where: { reference: { startsWith: autoRef } },
      select: { reference: true },
    });
    const taken = new Set(existing.map(e => e.reference));
    const finalRef  = manualRef   || ensureUnique(autoRef, taken);
    const finalDesig = manualDesig || autoDesig;

    const m = await prisma.matierePremiere.create({
      data: {
        reference:      finalRef,
        designation:    finalDesig,
        matiere, unite,
        dimensions:     dimensions    ?? null,
        couleur:        couleur       ?? null,
        finition:       finition      ?? null,
        marque:         marque        ?? null,
        conditionnement: conditionnement ?? null,
        prixAchat:      Number(prixAchat),
        prixVente:      prixVente     != null ? Number(prixVente) : null,
        tva:            Number(tva    ?? 20),
        imageUrl:       imageUrl      ?? null,
        notes:          notes         ?? null,
        actif:          actif         ?? true,
      },
      include: { variantes: true, stockMatiere: true },
    });

    res.status(201).json(m);
  } catch (e) { next(e); }
});

// ── PUT /api/matieres/:id ─────────────────────────────────────────────────────
router.put('/:id', checkRole('stock', 'write'), async (req, res, next) => {
  try {
    const allowed = [
      'designation','matiere','unite','dimensions','couleur','finition','marque',
      'conditionnement','prixAchat','prixVente','tva','imageUrl','notes','actif',
    ];
    const data = {};
    for (const k of allowed) {
      if (req.body[k] !== undefined) {
        data[k] = ['prixAchat','prixVente','tva'].includes(k)
          ? (req.body[k] != null ? Number(req.body[k]) : null)
          : req.body[k];
      }
    }
    const m = await prisma.matierePremiere.update({
      where: { id: req.params.id },
      data,
      include: { variantes: true, stockMatiere: true },
    });
    res.json(m);
  } catch (e) { next(e); }
});

// ── DELETE /api/matieres/:id ──────────────────────────────────────────────────
router.delete('/:id', checkRole('stock', 'full'), async (req, res, next) => {
  try {
    // Vérifier usages
    const [lignes, compos] = await Promise.all([
      prisma.ligneAchat.count({ where: { matiereId: req.params.id } }),
      prisma.produitComposition.count({ where: { matiereId: req.params.id } }),
    ]);
    if (lignes + compos > 0) {
      return res.status(409).json({ error: `Cette matière est utilisée dans ${lignes} achat(s) et ${compos} nomenclature(s).` });
    }
    await prisma.matierePremiere.delete({ where: { id: req.params.id } });
    res.status(204).end();
  } catch (e) { next(e); }
});

// ── GET /api/matieres/:id/utilise-dans ───────────────────────────────────────
router.get('/:id/utilise-dans', checkRole('stock', 'read'), async (req, res, next) => {
  try {
    const compositions = await prisma.produitComposition.findMany({
      where: { matiereId: req.params.id },
      include: {
        produit: {
          select: {
            id: true, nom: true, reference: true, type: true,
            prix: true, stockActuel: true, imageUrl: true,
          },
        },
      },
    });
    res.json(compositions.map(c => ({
      ...c.produit,
      quantiteParUnite: Number(c.quantite),
      unite: c.unite,
      compositionId: c.id,
    })));
  } catch (e) { next(e); }
});

// ── GET /api/matieres/:id/variantes ──────────────────────────────────────────
router.get('/:id/variantes', checkRole('stock', 'read'), async (req, res, next) => {
  try {
    const variantes = await prisma.matiereVariante.findMany({
      where: { matiereId: req.params.id },
      include: {
        fournisseur: { select: { id: true, nom: true, code: true } },
        stockMatiere: true,
      },
      orderBy: { marque: 'asc' },
    });
    res.json(variantes.map(v => ({
      ...v,
      stockTotal: v.stockMatiere.reduce((s, st) => s + Number(st.quantite), 0),
    })));
  } catch (e) { next(e); }
});

// ── POST /api/matieres/:id/variantes ─────────────────────────────────────────
router.post('/:id/variantes', checkRole('stock', 'write'), async (req, res, next) => {
  try {
    const { marque, fournisseurId, prixAchat, imageUrl, notes } = req.body;
    if (!marque)    return res.status(400).json({ error: 'La marque est obligatoire.' });
    if (prixAchat == null) return res.status(400).json({ error: 'Le prix d\'achat est obligatoire.' });

    const matiere = await prisma.matierePremiere.findUniqueOrThrow({ where: { id: req.params.id } });
    const baseRef = generateVarianteRef(matiere.reference, marque);

    // Unicité
    const existing = await prisma.matiereVariante.findMany({
      where: { reference: { startsWith: baseRef } },
      select: { reference: true },
    });
    const taken = new Set(existing.map(e => e.reference));
    const reference = ensureUnique(baseRef, taken);

    const v = await prisma.matiereVariante.create({
      data: {
        matiereId:    req.params.id,
        marque,
        fournisseurId: fournisseurId ?? null,
        prixAchat:    Number(prixAchat),
        reference,
        imageUrl:     imageUrl ?? null,
        notes:        notes    ?? null,
        actif:        true,
      },
      include: { fournisseur: { select: { id: true, nom: true } } },
    });
    res.status(201).json(v);
  } catch (e) { next(e); }
});

// ── PUT /api/matieres/variantes/:varId ────────────────────────────────────────
router.put('/variantes/:varId', checkRole('stock', 'write'), async (req, res, next) => {
  try {
    const { marque, fournisseurId, prixAchat, imageUrl, notes, actif } = req.body;
    const v = await prisma.matiereVariante.update({
      where: { id: req.params.varId },
      data: {
        ...(marque         !== undefined && { marque }),
        ...(fournisseurId  !== undefined && { fournisseurId: fournisseurId ?? null }),
        ...(prixAchat      !== undefined && { prixAchat: Number(prixAchat) }),
        ...(imageUrl       !== undefined && { imageUrl: imageUrl ?? null }),
        ...(notes          !== undefined && { notes: notes ?? null }),
        ...(actif          !== undefined && { actif: Boolean(actif) }),
      },
      include: { fournisseur: { select: { id: true, nom: true } } },
    });
    res.json(v);
  } catch (e) { next(e); }
});

// ── DELETE /api/matieres/variantes/:varId ─────────────────────────────────────
router.delete('/variantes/:varId', checkRole('stock', 'full'), async (req, res, next) => {
  try {
    const lignes = await prisma.ligneAchat.count({ where: { varianteId: req.params.varId } });
    if (lignes > 0) {
      return res.status(409).json({ error: `Cette variante est utilisée dans ${lignes} achat(s).` });
    }
    await prisma.matiereVariante.delete({ where: { id: req.params.varId } });
    res.status(204).end();
  } catch (e) { next(e); }
});

// ── POST /api/matieres/generate-ref — API de génération ──────────────────────
router.post('/generate-ref', async (req, res) => {
  const { matiere, unite, dimensions, couleur, finition, marque } = req.body;
  const reference  = generateReference({ matiere, unite, dimensions, couleur, finition, marque });
  const designation = generateDesignation({ matiere, unite, dimensions, couleur, finition, marque });
  res.json({ reference, designation });
});

export default router;
