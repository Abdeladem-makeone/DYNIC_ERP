import { devisService } from '../services/devis.service.js';
import { envoiService } from '../services/envoi.service.js';

export const devisController = {

  async index(req, res, next) {
    try {
      const { statut, clientId, search, page, limit } = req.query;
      res.json(await devisService.findAll({
        statut, clientId, search,
        page:  parseInt(page)  || 1,
        limit: parseInt(limit) || 20,
      }));
    } catch (e) { next(e); }
  },

  async show(req, res, next) {
    try {
      res.json(await devisService.findOne(req.params.id));
    } catch (e) { next(e); }
  },

  async create(req, res, next) {
    try {
      res.status(201).json(await devisService.create(req.body));
    } catch (e) { next(e); }
  },

  async update(req, res, next) {
    try {
      res.json(await devisService.update(req.params.id, req.body));
    } catch (e) { next(e); }
  },

  async remove(req, res, next) {
    try {
      await devisService.remove(req.params.id);
      res.status(204).end();
    } catch (e) { next(e); }
  },

  async convertToCommande(req, res, next) {
    try {
      res.status(201).json(await devisService.convertToCommande(req.params.id));
    } catch (e) { next(e); }
  },

  async envoyer(req, res, next) {
    try {
      res.json(await envoiService.envoyerDevis(req.params.id));
    } catch (e) { next(e); }
  },

  async envoyerWhatsApp(req, res, next) {
    try {
      res.json(await envoiService.envoyerDevisWhatsApp(req.params.id));
    } catch (e) { next(e); }
  },

  async lienWhatsApp(req, res, next) {
    try {
      res.json(await envoiService.lienWhatsApp('devis', req.params.id));
    } catch (e) { next(e); }
  },
};
