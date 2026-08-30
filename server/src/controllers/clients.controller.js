import { clientsService } from '../services/clients.service.js';

export const clientsController = {

  async index(req, res, next) {
    try {
      const { search, statut, type, page, limit } = req.query;
      const result = await clientsService.findAll({
        search, statut, type,
        page:  parseInt(page)  || 1,
        limit: parseInt(limit) || 20,
      });
      res.json(result);
    } catch (e) { next(e); }
  },

  async show(req, res, next) {
    try {
      res.json(await clientsService.findOne(req.params.id));
    } catch (e) { next(e); }
  },

  async create(req, res, next) {
    try {
      res.status(201).json(await clientsService.create(req.body));
    } catch (e) { next(e); }
  },

  async update(req, res, next) {
    try {
      res.json(await clientsService.update(req.params.id, req.body));
    } catch (e) { next(e); }
  },

  async destroy(req, res, next) {
    try {
      await clientsService.remove(req.params.id);
      res.status(204).end();
    } catch (e) { next(e); }
  },
};
