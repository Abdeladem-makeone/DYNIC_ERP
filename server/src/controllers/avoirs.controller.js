import { avoirsService } from '../services/avoirs.service.js';

export const avoirsController = {

  async index(req, res, next) {
    try {
      const { statut, clientId, factureId, page, limit } = req.query;
      res.json(await avoirsService.findAll({
        statut, clientId, factureId,
        page:  parseInt(page)  || 1,
        limit: parseInt(limit) || 20,
      }));
    } catch (e) { next(e); }
  },

  async show(req, res, next) {
    try {
      res.json(await avoirsService.findOne(req.params.id));
    } catch (e) { next(e); }
  },

  async create(req, res, next) {
    try {
      res.status(201).json(await avoirsService.create(req.body));
    } catch (e) { next(e); }
  },

  async update(req, res, next) {
    try {
      res.json(await avoirsService.update(req.params.id, req.body));
    } catch (e) { next(e); }
  },

  async emettre(req, res, next) {
    try {
      res.json(await avoirsService.emettre(req.params.id));
    } catch (e) { next(e); }
  },

  async remove(req, res, next) {
    try {
      await avoirsService.remove(req.params.id);
      res.status(204).end();
    } catch (e) { next(e); }
  },

  // POST /api/factures/:id/avoir
  async createFromFacture(req, res, next) {
    try {
      res.status(201).json(await avoirsService.createFromFacture(req.params.id, req.body));
    } catch (e) { next(e); }
  },
};
