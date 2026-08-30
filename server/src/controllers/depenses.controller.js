import { depensesService } from '../services/depenses.service.js';

export const depensesController = {

  async index(req, res, next) {
    try {
      const { statut, categorie, employeId, page, limit } = req.query;
      res.json(await depensesService.findAll({
        statut, categorie, employeId,
        page:  parseInt(page)  || 1,
        limit: parseInt(limit) || 20,
      }));
    } catch (e) { next(e); }
  },

  async show(req, res, next) {
    try {
      res.json(await depensesService.findOne(req.params.id));
    } catch (e) { next(e); }
  },

  async create(req, res, next) {
    try {
      res.status(201).json(await depensesService.create(req.body));
    } catch (e) { next(e); }
  },

  async update(req, res, next) {
    try {
      res.json(await depensesService.update(req.params.id, req.body));
    } catch (e) { next(e); }
  },

  async remove(req, res, next) {
    try {
      await depensesService.remove(req.params.id);
      res.status(204).end();
    } catch (e) { next(e); }
  },

  async approve(req, res, next) {
    try {
      res.json(await depensesService.approve(req.params.id));
    } catch (e) { next(e); }
  },

  async reject(req, res, next) {
    try {
      res.json(await depensesService.reject(req.params.id));
    } catch (e) { next(e); }
  },
};
