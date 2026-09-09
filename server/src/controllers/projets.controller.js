import { projetsService } from '../services/projets.service.js';

export const projetsController = {
  async index(req, res, next) {
    try {
      const { page, limit, statut, clientId, search } = req.query;
      res.json(await projetsService.findAll({
        page:     Number(page)  || 1,
        limit:    Number(limit) || 20,
        statut, clientId, search,
      }));
    } catch (err) { next(err); }
  },

  async show(req, res, next) {
    try {
      res.json(await projetsService.findOne(req.params.id));
    } catch (err) { next(err); }
  },

  async create(req, res, next) {
    try {
      const projet = await projetsService.create(req.body);
      res.status(201).json(projet);
    } catch (err) { next(err); }
  },

  async update(req, res, next) {
    try {
      res.json(await projetsService.update(req.params.id, req.body));
    } catch (err) { next(err); }
  },

  async destroy(req, res, next) {
    try {
      await projetsService.remove(req.params.id);
      res.status(204).end();
    } catch (err) { next(err); }
  },
};
