import { employesService } from '../services/employes.service.js';

export const employesController = {
  async index(req, res, next) {
    try {
      const { page, limit, actif, equipe, roleId, search } = req.query;
      res.json(await employesService.findAll({
        page: Number(page) || 1, limit: Number(limit) || 50,
        actif: actif !== undefined ? actif === 'true' : undefined,
        equipe, roleId, search,
      }));
    } catch (err) { next(err); }
  },

  async show(req, res, next) {
    try {
      res.json(await employesService.findOne(req.params.id));
    } catch (err) { next(err); }
  },

  async create(req, res, next) {
    try {
      res.status(201).json(await employesService.create(req.body));
    } catch (err) { next(err); }
  },

  async update(req, res, next) {
    try {
      res.json(await employesService.update(req.params.id, req.body));
    } catch (err) { next(err); }
  },

  async destroy(req, res, next) {
    try {
      await employesService.remove(req.params.id);
      res.status(204).end();
    } catch (err) { next(err); }
  },

  async presences(req, res, next) {
    try {
      const { employeId, dateDebut, dateFin } = req.query;
      res.json(await employesService.getPresences({ employeId, dateDebut, dateFin }));
    } catch (err) { next(err); }
  },

  async savePresence(req, res, next) {
    try {
      res.json(await employesService.savePresence(req.body));
    } catch (err) { next(err); }
  },

  async deletePresence(req, res, next) {
    try {
      await employesService.deletePresence(req.params.id);
      res.status(204).end();
    } catch (err) { next(err); }
  },
};
