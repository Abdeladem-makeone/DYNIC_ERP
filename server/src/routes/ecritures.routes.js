import { Router } from 'express';
import { prisma }    from '../db.js';
import { verifyJWT } from '../middleware/verifyJWT.js';
import { checkRole } from '../middleware/checkRole.js';
import { nextNumero } from '../utils/reference.js';

const router = Router();
router.use(verifyJWT);

// ── Génération de référence ────────────────────────────────────────────────────

async function nextRef(journal) {
  const prefix = journal ?? 'OD';
  // Séquence atomique par journal et par année (utils/reference.js).
  return nextNumero(prisma, `ECRITURE:${prefix}`, prefix);
}

// ── Extraction du code numérique depuis un libellé de compte ─────────────────

function extractCode(compte) {
  const m = String(compte).match(/^(\d+)/);
  return m ? m[1] : compte;
}

// ── GET /api/ecritures ────────────────────────────────────────────────────────

router.get('/', checkRole('finance', 'read'), async (req, res, next) => {
  try {
    const { journal, search, sourceType, page = 1, limit = 50 } = req.query;
    const skip = (Number(page) - 1) * Number(limit);
    const where = {
      ...(journal && journal !== 'tous' ? { journal } : {}),
      ...(sourceType ? { sourceType } : {}),
      ...(search ? {
        OR: [
          { libelle: { contains: search, mode: 'insensitive' } },
          { ref:     { contains: search, mode: 'insensitive' } },
        ],
      } : {}),
    };
    const [items, total] = await Promise.all([
      prisma.ecritureComptable.findMany({ where, skip, take: Number(limit), orderBy: { date: 'desc' } }),
      prisma.ecritureComptable.count({ where }),
    ]);
    res.json({ items, total, page: Number(page) });
  } catch (e) { next(e); }
});

// ── GET /api/ecritures/tva ────────────────────────────────────────────────────
// Calcul TVA nette = collectée (4455) − déductible (4456)

router.get('/tva', checkRole('finance', 'read'), async (req, res, next) => {
  try {
    const { annee, mois } = req.query;
    const y = Number(annee) || new Date().getFullYear();
    const m = mois ? Number(mois) : null;

    const dateWhere = m
      ? { gte: new Date(y, m - 1, 1), lt: new Date(y, m, 1) }
      : { gte: new Date(y, 0, 1),     lt: new Date(y + 1, 0, 1) };

    const [collecteeAgg, deductibleAgg] = await Promise.all([
      prisma.ecritureComptable.aggregate({
        where: { compte: { startsWith: '4455' }, date: dateWhere },
        _sum: { credit: true },
      }),
      prisma.ecritureComptable.aggregate({
        where: { compte: { startsWith: '4456' }, date: dateWhere },
        _sum: { debit: true },
      }),
    ]);

    const collectee  = Number(collecteeAgg._sum.credit  ?? 0);
    const deductible = Number(deductibleAgg._sum.debit  ?? 0);
    const nette      = collectee - deductible;

    res.json({
      collectee,
      deductible,
      nette,
      aVerser:       Math.max(0, nette),
      creditReporte: Math.max(0, -nette),
      periode:       m ? `${y}-${String(m).padStart(2, '0')}` : String(y),
    });
  } catch (e) { next(e); }
});

// ── GET /api/ecritures/balance ────────────────────────────────────────────────
// Balance générale groupée par compte pour l'exercice

router.get('/balance', checkRole('finance', 'read'), async (req, res, next) => {
  try {
    const { annee } = req.query;
    const y = Number(annee) || new Date().getFullYear();

    const company  = await prisma.company.findFirst({ select: { pays: true } });
    const pays     = company?.pays ?? 'MA';

    const [ecritures, planComptes] = await Promise.all([
      prisma.ecritureComptable.findMany({
        where: { date: { gte: new Date(y, 0, 1), lt: new Date(y + 1, 0, 1) } },
        select: { compte: true, debit: true, credit: true },
      }),
      prisma.planComptable.findMany({ where: { pays } }),
    ]);

    const planMap = new Map(planComptes.map(c => [c.code, c]));

    const map = new Map();
    for (const e of ecritures) {
      const code = extractCode(e.compte);
      if (!map.has(code)) {
        const pc = planMap.get(code);
        map.set(code, {
          compte:       code,
          nom:          pc?.nom   ?? '—',
          classe:       pc?.classe ?? (code[0] ?? '?'),
          type:         pc?.type   ?? '?',
          totalDebit:   0,
          totalCredit:  0,
        });
      }
      const r = map.get(code);
      if (e.debit)  r.totalDebit  += Number(e.debit);
      if (e.credit) r.totalCredit += Number(e.credit);
    }

    const balance = [...map.values()]
      .map(r => ({
        ...r,
        soldeDebiteur:  Math.max(0, r.totalDebit  - r.totalCredit),
        soldeCrediteur: Math.max(0, r.totalCredit - r.totalDebit),
      }))
      .sort((a, b) => a.compte.localeCompare(b.compte));

    res.json(balance);
  } catch (e) { next(e); }
});

// ── GET /api/ecritures/grand-livre/:compte ────────────────────────────────────
// Historique d'un compte avec solde cumulé

router.get('/grand-livre/:compte', checkRole('finance', 'read'), async (req, res, next) => {
  try {
    const { compte } = req.params;
    const { annee }  = req.query;
    const y = Number(annee) || new Date().getFullYear();

    const lignes = await prisma.ecritureComptable.findMany({
      where: {
        compte: { startsWith: compte },
        date:   { gte: new Date(y, 0, 1), lt: new Date(y + 1, 0, 1) },
      },
      orderBy: { date: 'asc' },
    });

    let solde = 0;
    const lignesAvecSolde = lignes.map(l => {
      solde += (l.debit ? Number(l.debit) : 0) - (l.credit ? Number(l.credit) : 0);
      return { ...l, solde };
    });

    res.json({ compte, lignes: lignesAvecSolde, solde });
  } catch (e) { next(e); }
});

// ── POST /api/ecritures ───────────────────────────────────────────────────────

router.post('/', checkRole('finance', 'write'), async (req, res, next) => {
  try {
    const { date, journal, libelle, compte, debit, credit } = req.body;
    if (!date || !libelle || !compte) return res.status(400).json({ error: 'date, libelle et compte requis' });
    const ref = await nextRef(journal);
    const ecriture = await prisma.ecritureComptable.create({
      data: {
        date:    new Date(date),
        journal: journal ?? 'OD',
        ref,
        libelle,
        compte,
        debit:  debit  ? Number(debit)  : null,
        credit: credit ? Number(credit) : null,
      },
    });
    res.status(201).json(ecriture);
  } catch (e) { next(e); }
});

// ── PATCH /api/ecritures/:id/lettrage ─────────────────────────────────────────

router.patch('/:id/lettrage', checkRole('finance', 'write'), async (req, res, next) => {
  try {
    const { lettrage } = req.body;
    const ecriture = await prisma.ecritureComptable.update({
      where: { id: req.params.id },
      data:  { lettrage: lettrage ?? null },
    });
    res.json(ecriture);
  } catch (e) { next(e); }
});

// ── DELETE /api/ecritures/:id ─────────────────────────────────────────────────

router.delete('/:id', checkRole('finance', 'full'), async (req, res, next) => {
  try {
    const ec = await prisma.ecritureComptable.findUnique({
      where: { id: req.params.id }, select: { sourceType: true },
    });
    if (!ec) return res.status(404).json({ error: 'Écriture introuvable' });
    if (ec.sourceType) {
      return res.status(409).json({
        error: 'Écriture générée automatiquement — annulez la pièce source (facture / paiement / avoir / dépense).',
      });
    }
    await prisma.ecritureComptable.delete({ where: { id: req.params.id } });
    res.status(204).end();
  } catch (e) { next(e); }
});

export default router;
