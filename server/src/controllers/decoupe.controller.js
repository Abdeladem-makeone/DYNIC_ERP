import { decoupeService } from '../services/decoupe.service.js';

export const decoupeController = {

  async index(req, res, next) {
    try {
      const { machineId, matierePremiereId } = req.query;
      res.json(await decoupeService.findAll({ machineId, matierePremiereId }));
    } catch (e) { next(e); }
  },

  async create(req, res, next) {
    try {
      res.status(201).json(await decoupeService.create(req.body));
    } catch (e) { next(e); }
  },

  async update(req, res, next) {
    try {
      res.json(await decoupeService.update(req.params.id, req.body));
    } catch (e) { next(e); }
  },

  async destroy(req, res, next) {
    try {
      await decoupeService.remove(req.params.id);
      res.status(204).end();
    } catch (e) { next(e); }
  },
};
