/**
 * /api/reappro — Réapprovisionnement automatique des matières premières
 *
 * POST   /scan                   — Déclencher un scan (génère des brouillons)
 * GET    /brouillons             — Lister les brouillons en attente
 * GET    /brouillons/:id         — Détail d'une commande reappro
 * PATCH  /lignes/:id             — Modifier quantité ou exclure une ligne
 * POST   /valider/:commandeId    — Valider une commande (action humaine obligatoire)
 * POST   /valider-tout           — Valider tous les brouillons en attente
 * DELETE /:id                   — Supprimer un brouillon (annulation)
 *
 * Règle absolue : aucune commande n'est envoyée sans validation humaine.
 */
import { Router } from 'express';
import { prisma } from '../db.js';
import { verifyJWT } from '../middleware/verifyJWT.js';
import { checkRole } from '../middleware/checkRole.js';
import {
  lancerScanReappro,
  validerCommande,
} from '../services/reappro.service.js';

const router = Router();
router.use(verifyJWT);

// ─── Include standard pour les brouillons ─────────────────────────────────────

const BROUILLON_INCLUDE = {
  fournisseur: {
    select: { id: true, nom: true, code: true, email: true, delaiLivraison: true },
  },
  lignes: {
    include: {
      matiere: {
        select: {
          id: true, reference: true, designation: true, unite: true,
          stockMinAlerte: true, qteMinCommande: true, delaiReappro: true,
          stockMatiere: { select: { quantite: true } },
        },
      },
    },
    orderBy: { matiere: { designation: 'asc' } },
  },
};

// ── POST /api/reappro/scan ────────────────────────────────────────────────────
// Déclenche le moteur de détection et crée les brouillons manquants
router.post('/scan', checkRole('stock', 'write'), async (req, res, next) => {
  try {
    const result = await lancerScanReappro();
    res.json({ success: true, ...result });
  } catch (e) { next(e); }
});

// ── GET /api/reappro/brouillons ───────────────────────────────────────────────
// Retourne tous les brouillons en attente de validation
router.get('/brouillons', checkRole('stock', 'read'), async (req, res, next) => {
  try {
    const brouillons = await prisma.commandeReappro.findMany({
      where: { statut: 'BROUILLON' },
      include: BROUILLON_INCLUDE,
      orderBy: { createdAt: 'desc' },
    });

    // Enrichir chaque ligne avec le stock total calculé
    const enriched = brouillons.map((b) => ({
      ...b,
      lignes: b.lignes.map((l) => ({
        ...l,
        stockTotal: l.matiere.stockMatiere.reduce((s, st) => s + Number(st.quantite), 0),
      })),
    }));

    res.json(enriched);
  } catch (e) { next(e); }
});

// ── GET /api/reappro/brouillons/:id ──────────────────────────────────────────
router.get('/brouillons/:id', checkRole('stock', 'read'), async (req, res, next) => {
  try {
    const commande = await prisma.commandeReappro.findUniqueOrThrow({
      where: { id: req.params.id },
      include: BROUILLON_INCLUDE,
    });
    res.json(commande);
  } catch (e) { next(e); }
});

// ── PATCH /api/reappro/lignes/:id ─────────────────────────────────────────────
// Modifie la quantité ou exclut une ligne avant validation
router.patch('/lignes/:id', checkRole('stock', 'write'), async (req, res, next) => {
  try {
    const { quantite, exclue } = req.body;

    // Vérifier que la commande est encore un brouillon
    const ligne = await prisma.ligneReappro.findUniqueOrThrow({
      where: { id: req.params.id },
      include: { commande: { select: { statut: true } } },
    });

    if (ligne.commande.statut !== 'BROUILLON') {
      return res.status(409).json({ error: 'Impossible de modifier une commande déjà confirmée.' });
    }

    const data = {};
    if (quantite !== undefined) {
      const q = Number(quantite);
      if (q <= 0) return res.status(400).json({ error: 'La quantité doit être > 0.' });
      data.quantite = q;
      data.total = q * Number(ligne.prixUnitaire);
    }
    if (exclue !== undefined) {
      data.exclue = Boolean(exclue);
    }

    const updated = await prisma.ligneReappro.update({
      where: { id: req.params.id },
      data,
    });

    res.json(updated);
  } catch (e) { next(e); }
});

// ── POST /api/reappro/valider/:commandeId ────────────────────────────────────
// Valide une commande fournisseur (ACTION HUMAINE OBLIGATOIRE)
// Passe au statut CONFIRMEE + crée les stocks en attente
router.post('/valider/:commandeId', checkRole('stock', 'write'), async (req, res, next) => {
  try {
    const result = await validerCommande(req.params.commandeId);
    res.json(result);
  } catch (e) {
    if (e.message === 'Commande introuvable ou déjà traitée') {
      return res.status(400).json({ error: e.message });
    }
    next(e);
  }
});

// ── POST /api/reappro/valider-tout ────────────────────────────────────────────
// Valide tous les brouillons en attente en une seule action humaine
router.post('/valider-tout', checkRole('stock', 'write'), async (req, res, next) => {
  try {
    const brouillons = await prisma.commandeReappro.findMany({
      where: { statut: 'BROUILLON' },
      select: { id: true },
    });

    const results = await Promise.allSettled(
      brouillons.map((b) => validerCommande(b.id))
    );

    const success = results.filter((r) => r.status === 'fulfilled').length;
    const errors = results.filter((r) => r.status === 'rejected').length;

    res.json({ success, errors, total: brouillons.length });
  } catch (e) { next(e); }
});

// ── DELETE /api/reappro/:id ───────────────────────────────────────────────────
// Annule (supprime) un brouillon — uniquement si statut BROUILLON
router.delete('/:id', checkRole('stock', 'write'), async (req, res, next) => {
  try {
    const commande = await prisma.commandeReappro.findUniqueOrThrow({
      where: { id: req.params.id },
      select: { statut: true },
    });

    if (commande.statut !== 'BROUILLON') {
      return res.status(409).json({ error: 'Seuls les brouillons peuvent être supprimés.' });
    }

    await prisma.commandeReappro.delete({ where: { id: req.params.id } });
    res.status(204).end();
  } catch (e) { next(e); }
});

// ── GET /api/reappro/alertes ──────────────────────────────────────────────────
// Alertes non traitées (pour le badge de notification)
router.get('/alertes', checkRole('stock', 'read'), async (req, res, next) => {
  try {
    const alertes = await prisma.alerteReappro.findMany({
      where: { traitee: false },
      include: {
        matiere: { select: { id: true, reference: true, designation: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
    res.json(alertes);
  } catch (e) { next(e); }
});

export default router;
