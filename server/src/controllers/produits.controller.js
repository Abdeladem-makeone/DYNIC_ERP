import { produitsService } from '../services/produits.service.js';

export const produitsController = {
  async index(req, res, next) {
    try {
      const { page, limit, type, categorie, actif, search } = req.query;
      res.json(await produitsService.findAll({
        page:  Number(page)  || 1,
        limit: Number(limit) || 50,
        type, categorie, search,
        actif: actif !== undefined ? actif === 'true' : undefined,
      }));
    } catch (err) { next(err); }
  },

  async catalogue(req, res, next) {
    try {
      res.json(await produitsService.catalogue());
    } catch (err) { next(err); }
  },

  async show(req, res, next) {
    try {
      res.json(await produitsService.findOne(req.params.id));
    } catch (err) { next(err); }
  },

  async create(req, res, next) {
    try {
      res.status(201).json(await produitsService.create(req.body));
    } catch (err) { next(err); }
  },

  async update(req, res, next) {
    try {
      res.json(await produitsService.update(req.params.id, req.body));
    } catch (err) { next(err); }
  },

  async destroy(req, res, next) {
    try {
      await produitsService.remove(req.params.id);
      res.status(204).end();
    } catch (err) { next(err); }
  },

  async prixCalcule(req, res, next) {
    try {
      res.json(await produitsService.prixCalcule(req.params.id));
    } catch (err) { next(err); }
  },
};
