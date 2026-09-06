import { machinesService } from '../services/machines.service.js';

export const machinesController = {

  async index(req, res, next) {
    try {
      const { page, limit, type, actif, search } = req.query;
      res.json(await machinesService.findAll({
        page:  Number(page)  || 1,
        limit: Number(limit) || 50,
        type, search,
        actif: actif !== undefined ? actif === 'true' : undefined,
      }));
    } catch (e) { next(e); }
  },

  async show(req, res, next) {
    try {
      res.json(await machinesService.findOne(req.params.id));
    } catch (e) { next(e); }
  },

  async create(req, res, next) {
    try {
      res.status(201).json(await machinesService.create(req.body));
    } catch (e) { next(e); }
  },

  async update(req, res, next) {
    try {
      res.json(await machinesService.update(req.params.id, req.body));
    } catch (e) { next(e); }
  },

  async destroy(req, res, next) {
    try {
      await machinesService.remove(req.params.id);
      res.status(204).end();
    } catch (e) { next(e); }
  },

  // ── Composants ────────────────────────────────────────────────────────────

  async addComposant(req, res, next) {
    try {
      res.status(201).json(await machinesService.addComposant(req.params.id, req.body));
    } catch (e) { next(e); }
  },

  async updateComposant(req, res, next) {
    try {
      res.json(await machinesService.updateComposant(req.params.composantId, req.body));
    } catch (e) { next(e); }
  },

  async removeComposant(req, res, next) {
    try {
      await machinesService.removeComposant(req.params.composantId);
      res.status(204).end();
    } catch (e) { next(e); }
  },

  // ── Jobs de production ────────────────────────────────────────────────────

  async listJobs(req, res, next) {
    try {
      const { page, limit, machineId, projetId, statut } = req.query;
      res.json(await machinesService.listJobs({
        page:  Number(page)  || 1,
        limit: Number(limit) || 50,
        machineId, projetId, statut,
      }));
    } catch (e) { next(e); }
  },

  async createJob(req, res, next) {
    try {
      res.status(201).json(await machinesService.createJob(req.body));
    } catch (e) { next(e); }
  },

  async updateJob(req, res, next) {
    try {
      res.json(await machinesService.updateJob(req.params.jobId, req.body));
    } catch (e) { next(e); }
  },

  async removeJob(req, res, next) {
    try {
      await machinesService.removeJob(req.params.jobId);
      res.status(204).end();
    } catch (e) { next(e); }
  },
};
