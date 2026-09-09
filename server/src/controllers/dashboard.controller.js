import { dashboardService } from '../services/dashboard.service.js';

export const dashboardController = {
  async kpis(req, res, next) {
    try {
      const months = Math.max(1, Math.min(12, Number(req.query.period) || 6));
      const data   = await dashboardService.getKpis(months);
      res.json(data);
    } catch (err) { next(err); }
  },

  async chart(req, res, next) {
    try {
      const months = Math.max(1, Math.min(12, Number(req.query.months) || 6));
      const data   = await dashboardService.getChartData(months);
      res.json(data);
    } catch (err) { next(err); }
  },

  async activity(req, res, next) {
    try {
      const data = await dashboardService.getActivity();
      res.json(data);
    } catch (err) { next(err); }
  },
};
