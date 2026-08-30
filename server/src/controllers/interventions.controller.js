import { interventionsService } from '../services/interventions.service.js';

export const interventionsController = {
  async index(req, res, next) {
    try {
      const { page, limit, statut, type, clientId, employeId, search } = req.query;
      res.json(await interventionsService.findAll({
        page: Number(page) || 1, limit: Number(limit) || 20,
        statut, type, clientId, employeId, search,
      }));
    } catch (err) { next(err); }
  },

  async show(req, res, next) {
    try {
      res.json(await interventionsService.findOne(req.params.id));
    } catch (err) { next(err); }
  },

  async create(req, res, next) {
    try {
      res.status(201).json(await interventionsService.create(req.body));
    } catch (err) { next(err); }
  },

  async update(req, res, next) {
    try {
      res.json(await interventionsService.update(req.params.id, req.body));
    } catch (err) { next(err); }
  },

  async destroy(req, res, next) {
    try {
      await interventionsService.remove(req.params.id);
      res.status(204).end();
    } catch (err) { next(err); }
  },

  // Tickets SAV
  async tickets(req, res, next) {
    try {
      const { page, limit, statut, priorite, clientId } = req.query;
      res.json(await interventionsService.findTickets({
        page: Number(page) || 1, limit: Number(limit) || 20,
        statut, priorite, clientId,
      }));
    } catch (err) { next(err); }
  },

  async createTicket(req, res, next) {
    try {
      res.status(201).json(await interventionsService.createTicket(req.body));
    } catch (err) { next(err); }
  },

  async updateTicket(req, res, next) {
    try {
      res.json(await interventionsService.updateTicket(req.params.id, req.body));
    } catch (err) { next(err); }
  },
};
