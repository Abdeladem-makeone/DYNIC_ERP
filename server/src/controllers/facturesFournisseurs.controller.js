import { facturesFournisseursService as svc } from '../services/facturesFournisseurs.service.js';

export const facturesFournisseursController = {

  async index(req, res, next) {
    try {
      const { statut, fournisseurId, search, page, limit } = req.query;
      res.json(await svc.findAll({
        statut, fournisseurId, search,
        page:  parseInt(page)  || 1,
        limit: parseInt(limit) || 20,
      }));
    } catch (e) { next(e); }
  },

  async stats(req, res, next) {
    try { res.json(await svc.stats()); } catch (e) { next(e); }
  },

  async echeancier(req, res, next) {
    try { res.json(await svc.echeancier()); } catch (e) { next(e); }
  },

  async show(req, res, next) {
    try { res.json(await svc.findOne(req.params.id)); } catch (e) { next(e); }
  },

  async create(req, res, next) {
    try { res.status(201).json(await svc.create(req.body)); } catch (e) { next(e); }
  },

  async update(req, res, next) {
    try { res.json(await svc.update(req.params.id, req.body)); } catch (e) { next(e); }
  },

  async remove(req, res, next) {
    try { await svc.remove(req.params.id); res.status(204).end(); } catch (e) { next(e); }
  },

  async rapprocher(req, res, next) {
    try { res.json(await svc.rapprocher(req.params.id, req.body)); } catch (e) { next(e); }
  },

  async resoudreLitige(req, res, next) {
    try { res.json(await svc.resoudreLitige(req.params.id, req.body)); } catch (e) { next(e); }
  },

  async addPaiement(req, res, next) {
    try { res.status(201).json(await svc.addPaiement(req.params.id, req.body)); } catch (e) { next(e); }
  },

  async deletePaiement(req, res, next) {
    try { await svc.deletePaiement(req.params.paiementId); res.status(204).end(); } catch (e) { next(e); }
  },
};
