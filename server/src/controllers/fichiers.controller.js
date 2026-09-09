import { fichiersService } from '../services/fichiers.service.js';

export const fichiersController = {

  async index(req, res, next) {
    try {
      res.json(await fichiersService.list({
        entityType: req.query.entityType,
        entityId:   req.query.entityId,
      }));
    } catch (e) { next(e); }
  },

  async show(req, res, next) {
    try {
      res.json(await fichiersService.findOne(req.params.id));
    } catch (e) { next(e); }
  },

  async create(req, res, next) {
    try {
      res.status(201).json(await fichiersService.create(req.body, req.user?.id));
    } catch (e) { next(e); }
  },

  async remove(req, res, next) {
    try {
      await fichiersService.remove(req.params.id);
      res.status(204).end();
    } catch (e) { next(e); }
  },
};
