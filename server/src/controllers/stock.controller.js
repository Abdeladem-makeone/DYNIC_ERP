import { stockService    } from '../services/stock.service.js';
import { stockMvtService } from '../services/stockMvt.service.js';

export const stockController = {
  // ── Stock global (liste produits + niveaux) ───────────────────────────────

  async index(req, res, next) {
    try {
      const { page, limit, search, alerte } = req.query;
      res.json(await stockService.findAll({
        page: Number(page) || 1, limit: Number(limit) || 50, search, alerte,
      }));
    } catch (err) { next(err); }
  },

  // ── Journal (legacy — redirige vers enrichi) ─────────────────────────────

  async mouvements(req, res, next) {
    try {
      const { page, limit, type, q, sens, produitId, dateDebut, dateFin } = req.query;
      // Essayons d'abord le journal enrichi, fallback sur legacy si pas de résultats enrichis
      const enriched = await stockMvtService.getJournal({
        page: Number(page) || 1, limit: Number(limit) || 50,
        type, q, sens, produitId, dateDebut, dateFin,
      });
      if (enriched.total > 0) return res.json(enriched);

      // Fallback legacy pour afficher les anciens mouvements (sans numero)
      res.json(await stockService.getMouvements({
        page: Number(page) || 1, limit: Number(limit) || 20, produitId,
      }));
    } catch (err) { next(err); }
  },

  // ── KPIs ─────────────────────────────────────────────────────────────────

  async kpis(req, res, next) {
    try {
      const periodeJours = Number(req.query.periode) || 30;
      res.json(await stockMvtService.getKpis(periodeJours));
    } catch (err) { next(err); }
  },

  // ── Ajustement legacy (InventairePage existante) ─────────────────────────

  async ajuster(req, res, next) {
    try {
      const result = await stockService.ajusterStock(req.body);
      res.status(201).json(result);
    } catch (err) { next(err); }
  },

  // ── Entrée manuelle ───────────────────────────────────────────────────────

  async entree(req, res, next) {
    try {
      const createdById = req.user?.id ?? null;
      const result = await stockMvtService.creerEntree({ ...req.body, createdById });
      res.status(201).json(result);
    } catch (err) {
      if (err.status) return res.status(err.status).json({ error: err.message });
      next(err);
    }
  },

  // ── Sortie manuelle ───────────────────────────────────────────────────────

  async sortie(req, res, next) {
    try {
      const createdById = req.user?.id ?? null;
      const result = await stockMvtService.creerSortie({ ...req.body, createdById });
      res.status(201).json(result);
    } catch (err) {
      if (err.status) return res.status(err.status).json({ error: err.message });
      next(err);
    }
  },

  // ── Transfert ────────────────────────────────────────────────────────────

  async transfert(req, res, next) {
    try {
      const createdById = req.user?.id ?? null;
      const result = await stockMvtService.creerTransfert({ ...req.body, createdById });
      res.status(201).json(result);
    } catch (err) {
      if (err.status) return res.status(err.status).json({ error: err.message });
      next(err);
    }
  },

  // ── Ajustement enrichi ────────────────────────────────────────────────────

  async ajustement(req, res, next) {
    try {
      const createdById = req.user?.id ?? null;
      const result = await stockMvtService.creerAjustement({ ...req.body, createdById });
      res.status(201).json(result);
    } catch (err) {
      if (err.status) return res.status(err.status).json({ error: err.message });
      next(err);
    }
  },

  // ── Inventaires ───────────────────────────────────────────────────────────

  async inventairesList(req, res, next) {
    try {
      const { page, limit } = req.query;
      res.json(await stockMvtService.getInventaires({
        page: Number(page) || 1, limit: Number(limit) || 20,
      }));
    } catch (err) { next(err); }
  },

  async inventaireCreate(req, res, next) {
    try {
      const createdById = req.user?.id ?? null;
      const result = await stockMvtService.creerInventaire({ ...req.body, createdById });
      res.status(201).json(result);
    } catch (err) { next(err); }
  },

  async inventaireShow(req, res, next) {
    try {
      res.json(await stockMvtService.getInventaire(req.params.id));
    } catch (err) { next(err); }
  },

  async inventaireLigneSaisir(req, res, next) {
    try {
      const { stockReel } = req.body;
      res.json(await stockMvtService.saisirLigneInventaire(req.params.ligneId, stockReel));
    } catch (err) { next(err); }
  },

  async inventaireLigneValider(req, res, next) {
    try {
      const { valide } = req.body;
      res.json(await stockMvtService.validerLigneInventaire(req.params.ligneId, valide));
    } catch (err) { next(err); }
  },

  async inventaireValider(req, res, next) {
    try {
      const createdById = req.user?.id ?? null;
      res.json(await stockMvtService.validerInventaire(req.params.id, createdById));
    } catch (err) {
      if (err.status) return res.status(err.status).json({ error: err.message });
      next(err);
    }
  },

  async inventaireAnnuler(req, res, next) {
    try {
      res.json(await stockMvtService.annulerInventaire(req.params.id));
    } catch (err) {
      if (err.status) return res.status(err.status).json({ error: err.message });
      next(err);
    }
  },
};
