import { commandesService } from '../services/commandes.service.js';

export const commandesController = {

  async index(req, res, next) {
    try {
      const { statut, clientId, search, page, limit } = req.query;
      res.json(await commandesService.findAll({
        statut, clientId, search,
        page:  parseInt(page)  || 1,
        limit: parseInt(limit) || 20,
      }));
    } catch (e) { next(e); }
  },

  async show(req, res, next) {
    try {
      res.json(await commandesService.findOne(req.params.id));
    } catch (e) { next(e); }
  },

  async create(req, res, next) {
    try {
      res.status(201).json(await commandesService.create(req.body));
    } catch (e) { next(e); }
  },

  async update(req, res, next) {
    try {
      res.json(await commandesService.update(req.params.id, req.body));
    } catch (e) { next(e); }
  },

  async remove(req, res, next) {
    try {
      await commandesService.remove(req.params.id);
      res.status(204).end();
    } catch (e) { next(e); }
  },

  async convertToFacture(req, res, next) {
    try {
      res.status(201).json(await commandesService.convertToFacture(req.params.id, req.body || {}));
    } catch (e) { next(e); }
  },
};
