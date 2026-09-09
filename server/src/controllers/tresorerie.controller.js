import { tresorerieService } from '../services/tresorerie.service.js';

export const tresorerieController = {

  async cashflow(req, res, next) {
    try {
      const mois  = parseInt(req.query.mois) || 12;
      const debut = req.query.debut || undefined;
      const fin   = req.query.fin   || undefined;
      res.json(await tresorerieService.cashflow({ mois, debut, fin }));
    } catch (e) { next(e); }
  },

  async solde(req, res, next) {
    try {
      res.json(await tresorerieService.solde());
    } catch (e) { next(e); }
  },

  async previsionnel(req, res, next) {
    try {
      res.json(await tresorerieService.previsionnel({ jours: parseInt(req.query.jours) || 90 }));
    } catch (e) { next(e); }
  },

  async transactions(req, res, next) {
    try {
      const limit = parseInt(req.query.limit) || 30;
      const type  = req.query.type  || undefined;   // 'recette' | 'depense'
      const debut = req.query.debut || undefined;
      const fin   = req.query.fin   || undefined;
      res.json(await tresorerieService.transactions({ limit, type, debut, fin }));
    } catch (e) { next(e); }
  },
};
