import { facturesService } from '../services/factures.service.js';
import { envoiService } from '../services/envoi.service.js';
import { runRelances } from '../jobs/relances.js';

export const facturesController = {

  async index(req, res, next) {
    try {
      const { statut, clientId, search, page, limit } = req.query;
      res.json(await facturesService.findAll({
        statut, clientId, search,
        page:  parseInt(page)  || 1,
        limit: parseInt(limit) || 20,
      }));
    } catch (e) { next(e); }
  },

  async stats(req, res, next) {
    try {
      res.json(await facturesService.stats());
    } catch (e) { next(e); }
  },

  async show(req, res, next) {
    try {
      res.json(await facturesService.findOne(req.params.id));
    } catch (e) { next(e); }
  },

  async create(req, res, next) {
    try {
      res.status(201).json(await facturesService.create(req.body));
    } catch (e) { next(e); }
  },

  async addPaiement(req, res, next) {
    try {
      res.status(201).json(
        await facturesService.addPaiement(req.params.id, req.body)
      );
    } catch (e) { next(e); }
  },

  async update(req, res, next) {
    try {
      res.json(await facturesService.update(req.params.id, req.body));
    } catch (e) { next(e); }
  },

  async deletePaiement(req, res, next) {
    try {
      await facturesService.deletePaiement(req.params.paiementId);
      res.status(204).end();
    } catch (e) { next(e); }
  },

  async remove(req, res, next) {
    try {
      await facturesService.remove(req.params.id);
      res.status(204).end();
    } catch (e) { next(e); }
  },

  async envoyer(req, res, next) {
    try {
      res.json(await envoiService.envoyerFacture(req.params.id));
    } catch (e) { next(e); }
  },

  async envoyerWhatsApp(req, res, next) {
    try {
      res.json(await envoiService.envoyerFactureWhatsApp(req.params.id));
    } catch (e) { next(e); }
  },

  async lienWhatsApp(req, res, next) {
    try {
      res.json(await envoiService.lienWhatsApp('facture', req.params.id));
    } catch (e) { next(e); }
  },

  // POST /api/factures/relancer — déclenche un passage de relances (ops / cron).
  async relancer(req, res, next) {
    try {
      res.json(await runRelances());
    } catch (e) { next(e); }
  },
};
