/**
 * /api/achats — Bons de commande fournisseurs
 * POST /:id/reception — marquer reçu + mettre à jour le stock matières/produits
 */
import { Router } from 'express';
import { prisma }    from '../db.js';
import { verifyJWT } from '../middleware/verifyJWT.js';
import { checkRole } from '../middleware/checkRole.js';

const router = Router();
router.use(verifyJWT);

// ── Numéro auto ───────────────────────────────────────────────────────────────
async function nextNumero() {
  const last = await prisma.achat.findFirst({ orderBy: { createdAt: 'desc' }, select: { numero: true } });
  if (!last) return `BC-${new Date().getFullYear()}-001`;
  const m = last.numero.match(/(\d+)$/);
  const n = m ? parseInt(m[1]) + 1 : 1;
  return `BC-${new Date().getFullYear()}-${String(n).padStart(3, '0')}`;
}

// ── Calcul totaux lignes ──────────────────────────────────────────────────────
function calcTotaux(lignes = []) {
  let sousTotal = 0, montantTva = 0;
  for (const l of lignes) {
    const ht  = Number(l.quantite) * Number(l.prixUnitaire) * (1 - (Number(l.remise ?? 0) / 100));
    const tva = ht * (Number(l.tva ?? 20) / 100);
    sousTotal += ht;
    montantTva += tva;
  }
  return { sousTotal, montantTva, total: sousTotal + montantTva };
}

// ── GET /api/achats ───────────────────────────────────────────────────────────
router.get('/', checkRole('stock', 'read'), async (req, res, next) => {
  try {
    const { statut, search, fournisseurId, page = 1, limit = 50 } = req.query;
    const skip = (Number(page) - 1) * Number(limit);
    const where = {
      ...(statut && statut !== 'tous' ? { statut } : {}),
      ...(fournisseurId ? { fournisseurId: String(fournisseurId) } : {}),
      ...(search ? {
        OR: [
          { fournisseur: { contains: String(search), mode: 'insensitive' } },
          { numero:      { contains: String(search), mode: 'insensitive' } },
          { objet:       { contains: String(search), mode: 'insensitive' } },
        ],
      } : {}),
    };
    const [items, total] = await Promise.all([
      prisma.achat.findMany({
        where, skip, take: Number(limit),
        orderBy: { date: 'desc' },
        include: {
          fournisseurRel: { select: { id: true, nom: true, code: true, type: true } },
          lignes: { orderBy: { ordre: 'asc' } },
        },
      }),
      prisma.achat.count({ where }),
    ]);
    res.json({ items, total, page: Number(page), limit: Number(limit) });
  } catch (e) { next(e); }
});

// ── GET /api/achats/:id ───────────────────────────────────────────────────────
router.get('/:id', checkRole('stock', 'read'), async (req, res, next) => {
  try {
    const item = await prisma.achat.findUniqueOrThrow({
      where: { id: req.params.id },
      include: {
        fournisseurRel: { select: { id: true, nom: true, code: true, type: true } },
        lignes: {
          orderBy: { ordre: 'asc' },
          include: {
            matiere:  { select: { id: true, reference: true, designation: true, unite: true } },
            variante: { select: { id: true, reference: true, marque: true } },
            produit:  { select: { id: true, reference: true, nom: true, unite: true } },
          },
        },
      },
    });
    res.json(item);
  } catch (e) { next(e); }
});

// ── POST /api/achats ──────────────────────────────────────────────────────────
router.post('/', checkRole('stock', 'write'), async (req, res, next) => {
  try {
    const {
      fournisseur, fournisseurId, objet, lignes = [],
      date, livraison, statut, notes,
    } = req.body;

    if (!fournisseur && !fournisseurId) {
      return res.status(400).json({ error: 'fournisseur ou fournisseurId requis.' });
    }

    // Résoudre le nom si on a l'id
    let nomFournisseur = fournisseur;
    if (!nomFournisseur && fournisseurId) {
      const f = await prisma.fournisseur.findUnique({ where: { id: String(fournisseurId) }, select: { nom: true } });
      nomFournisseur = f?.nom ?? 'Inconnu';
    }

    const numero = await nextNumero();
    const { sousTotal, montantTva, total } = calcTotaux(lignes);

    const achat = await prisma.achat.create({
      data: {
        numero,
        fournisseur:   nomFournisseur,
        fournisseurId: fournisseurId ?? null,
        objet,
        statut:    statut    ?? 'BROUILLON',
        date:      date      ? new Date(date)      : new Date(),
        livraison: livraison ? new Date(livraison) : null,
        notes,
        sousTotal, montantTva, total,
        lignes: {
          create: lignes.map((l, i) => ({
            ordre:        i,
            designation:  l.designation ?? '',
            quantite:     Number(l.quantite ?? 0),
            prixUnitaire: Number(l.prixUnitaire ?? 0),
            tva:          Number(l.tva ?? 20),
            remise:       Number(l.remise ?? 0),
            total:        Number(l.quantite ?? 0) * Number(l.prixUnitaire ?? 0) * (1 - Number(l.remise ?? 0) / 100),
            produitId:    l.produitId    ?? null,
            matiereId:    l.matiereId    ?? null,
            varianteId:   l.varianteId   ?? null,
          })),
        },
      },
      include: {
        fournisseurRel: { select: { id: true, nom: true, code: true } },
        lignes: { orderBy: { ordre: 'asc' } },
      },
    });
    res.status(201).json(achat);
  } catch (e) { next(e); }
});

// ── PUT /api/achats/:id — mise à jour générale (statut, lignes) ───────────────
router.put('/:id', checkRole('stock', 'write'), async (req, res, next) => {
  try {
    const {
      fournisseur, fournisseurId, objet, notes, livraison, statut, lignes,
    } = req.body;

    // Recalculer si lignes fournies
    let totauxData = {};
    if (lignes) {
      const { sousTotal, montantTva, total } = calcTotaux(lignes);
      totauxData = { sousTotal, montantTva, total };
    }

    const data = {
      ...(fournisseur  !== undefined && { fournisseur }),
      ...(fournisseurId !== undefined && { fournisseurId: fournisseurId ?? null }),
      ...(objet        !== undefined && { objet }),
      ...(notes        !== undefined && { notes }),
      ...(livraison    !== undefined && { livraison: livraison ? new Date(livraison) : null }),
      ...(statut       !== undefined && { statut }),
      ...totauxData,
    };

    // Remplacer les lignes si fournies
    if (lignes) {
      await prisma.ligneAchat.deleteMany({ where: { achatId: req.params.id } });
      await prisma.ligneAchat.createMany({
        data: lignes.map((l, i) => ({
          achatId:      req.params.id,
          ordre:        i,
          designation:  l.designation ?? '',
          quantite:     Number(l.quantite ?? 0),
          prixUnitaire: Number(l.prixUnitaire ?? 0),
          tva:          Number(l.tva ?? 20),
          remise:       Number(l.remise ?? 0),
          total:        Number(l.quantite ?? 0) * Number(l.prixUnitaire ?? 0) * (1 - Number(l.remise ?? 0) / 100),
          produitId:    l.produitId   ?? null,
          matiereId:    l.matiereId   ?? null,
          varianteId:   l.varianteId  ?? null,
          stockMaj:     false,
        })),
      });
    }

    const achat = await prisma.achat.update({
      where: { id: req.params.id },
      data,
      include: {
        fournisseurRel: { select: { id: true, nom: true, code: true } },
        lignes: { orderBy: { ordre: 'asc' } },
      },
    });
    res.json(achat);
  } catch (e) { next(e); }
});

// ── POST /api/achats/:id/reception — marquer reçu + mettre à jour stock ───────
router.post('/:id/reception', checkRole('stock', 'write'), async (req, res, next) => {
  try {
    const achat = await prisma.achat.findUniqueOrThrow({
      where: { id: req.params.id },
      include: { lignes: true },
    });

    if (achat.statut === 'RECU') {
      return res.status(409).json({ error: 'Ce bon de commande est déjà marqué comme reçu.' });
    }

    const { quantitesRecues } = req.body; // { [ligneId]: quantiteRecue } — optionnel pour réception partielle

    await prisma.$transaction(async (tx) => {
      for (const ligne of achat.lignes) {
        if (ligne.stockMaj) continue; // déjà mis à jour

        const qte = quantitesRecues?.[ligne.id] != null
          ? Number(quantitesRecues[ligne.id])
          : Number(ligne.quantite);

        if (qte <= 0) continue;

        // ─ Matière première ──────────────────────────────────────────────────
        if (ligne.matiereId || ligne.varianteId) {
          const key = ligne.varianteId
            ? { varianteId: ligne.varianteId, emplacement: 'Principal' }
            : { matiereId:  ligne.matiereId,  emplacement: 'Principal' };

          let stock = await tx.stockMatiere.findFirst({ where: key });
          if (!stock) {
            stock = await tx.stockMatiere.create({
              data: { ...key, quantite: 0 },
            });
          }

          await tx.stockMatiere.update({
            where: { id: stock.id },
            data:  { quantite: { increment: qte } },
          });

          await tx.mouvementMatiere.create({
            data: {
              stockId:   stock.id,
              type:      'ENTREE',
              quantite:  qte,
              motif:     `Réception BC ${achat.numero}`,
              reference: achat.numero,
              prix:      Number(ligne.prixUnitaire),
            },
          });
        }

        // ─ Produit fini ──────────────────────────────────────────────────────
        if (ligne.produitId) {
          let stock = await tx.stock.findFirst({
            where: { produitId: ligne.produitId, emplacement: 'Principal' },
          });
          if (!stock) {
            stock = await tx.stock.create({
              data: { produitId: ligne.produitId, quantite: 0, emplacement: 'Principal' },
            });
          }

          await tx.stock.update({
            where: { id: stock.id },
            data:  { quantite: { increment: qte } },
          });

          await tx.mouvementStock.create({
            data: {
              stockId:   stock.id,
              type:      'ENTREE',
              quantite:  qte,
              motif:     `Réception BC ${achat.numero}`,
              reference: achat.numero,
            },
          });
        }

        // Marquer la ligne comme mise à jour
        await tx.ligneAchat.update({
          where: { id: ligne.id },
          data:  { stockMaj: true },
        });
      }

      // Déterminer le statut
      const allDone = achat.lignes.every(l => l.stockMaj || !quantitesRecues);
      const newStatut = allDone ? 'RECU' : 'PARTIELLEMENT_RECU';

      await tx.achat.update({
        where: { id: req.params.id },
        data:  { statut: newStatut },
      });
    });

    const updated = await prisma.achat.findUnique({
      where: { id: req.params.id },
      include: {
        fournisseurRel: { select: { id: true, nom: true, code: true } },
        lignes: { orderBy: { ordre: 'asc' } },
      },
    });
    res.json({ ok: true, achat: updated });
  } catch (e) { next(e); }
});

// ── DELETE /api/achats/:id ────────────────────────────────────────────────────
router.delete('/:id', checkRole('stock', 'full'), async (req, res, next) => {
  try {
    const achat = await prisma.achat.findUniqueOrThrow({
      where: { id: req.params.id },
      select: { statut: true, lignes: { select: { stockMaj: true } } },
    });
    if (achat.statut === 'RECU' || achat.lignes.some(l => l.stockMaj)) {
      return res.status(409).json({ error: 'Impossible de supprimer un bon de commande reçu (stock déjà mis à jour).' });
    }
    await prisma.$transaction([
      prisma.ligneAchat.deleteMany({ where: { achatId: req.params.id } }),
      prisma.achat.delete({ where: { id: req.params.id } }),
    ]);
    res.status(204).end();
  } catch (e) { next(e); }
});

export default router;
