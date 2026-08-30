import { preferencesService } from '../services/preferences.service.js';

export const preferencesController = {
  async get(req, res, next) {
    try {
      const data = await preferencesService.get(req.user.id);
      res.json(data);
    } catch (err) { next(err); }
  },

  async update(req, res, next) {
    try {
      const data = await preferencesService.upsert(req.user.id, req.body);
      res.json(data);
    } catch (err) { next(err); }
  },
};
