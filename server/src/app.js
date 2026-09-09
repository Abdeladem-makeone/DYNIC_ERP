import 'dotenv/config';
import express    from 'express';
import cors       from 'cors';
import helmet     from 'helmet';
import cookieParser from 'cookie-parser';

import { logger } from './utils/logger.js';
import { contextMiddleware } from './utils/requestContext.js';

// ─── Request logger ───────────────────────────────────────────────────────────
const requestLogger = (req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    logger.request(req.method, req.path, res.statusCode, Date.now() - start);
  });
  next();
};

import authRoutes          from './routes/auth.routes.js';
import clientsRoutes       from './routes/clients.routes.js';
import facturesRoutes      from './routes/factures.routes.js';
import dashboardRoutes     from './routes/dashboard.routes.js';
import projetsRoutes       from './routes/projets.routes.js';
import produitsRoutes      from './routes/produits.routes.js';
import stockRoutes         from './routes/stock.routes.js';
import employesRoutes      from './routes/employes.routes.js';
import interventionsRoutes from './routes/interventions.routes.js';
import devisRoutes         from './routes/devis.routes.js';
import commandesRoutes     from './routes/commandes.routes.js';
import avoirsRoutes         from './routes/avoirs.routes.js';
import fichiersRoutes       from './routes/fichiers.routes.js';
import auditRoutes          from './routes/audit.routes.js';
import rapportsRoutes       from './routes/rapports.routes.js';
import facturesFournisseursRoutes from './routes/facturesFournisseurs.routes.js';
import rhRoutes               from './routes/rh.routes.js';
import depensesRoutes      from './routes/depenses.routes.js';
import tresorerieRoutes    from './routes/tresorerie.routes.js';
import paiementsRoutes     from './routes/paiements.routes.js';
import preferencesRoutes  from './routes/preferences.routes.js';
import companyRoutes      from './routes/company.routes.js';
import usersRoutes        from './routes/users.routes.js';
import rolesRoutes        from './routes/roles.routes.js';
import tachesRoutes       from './routes/taches.routes.js';
import tempsRoutes        from './routes/temps.routes.js';
import fabricationRoutes  from './routes/fabrication.routes.js';
import ecrituresRoutes    from './routes/ecritures.routes.js';
import achatsRoutes       from './routes/achats.routes.js';
import opportunitesRoutes from './routes/opportunites.routes.js';
import rendezVousRoutes    from './routes/rendezVous.routes.js';
import fournisseursRoutes    from './routes/fournisseurs.routes.js';
import notificationsRoutes  from './routes/notifications.routes.js';
import setupRoutes          from './routes/setup.routes.js';
import backupRoutes         from './routes/backup.routes.js';
import planComptableRoutes  from './routes/planComptable.routes.js';
import matieresRoutes       from './routes/matieres.routes.js';
import stockConfigRoutes    from './routes/stockConfig.routes.js';
import reapproRoutes        from './routes/reappro.routes.js';
import machinesRoutes       from './routes/machines.routes.js';
import decoupeRoutes        from './routes/decoupe.routes.js';
import uploadRoutes       from './routes/upload.routes.js';
import { errorHandler }    from './middleware/errorHandler.js';

export const createApp = () => {
  const app = express();
  app.set('trust proxy', 1); // derrière un reverse-proxy : req.ip = vraie IP client

  // ── En-têtes de sécurité (SEC-10) ─────────────────────────────────────────
  // API JSON only : pas de CSP (le SPA est servi ailleurs et pose la sienne).
  // COOP/CORP assouplis pour ne pas gêner le front cross-origin en dev.
  app.use(helmet({
    contentSecurityPolicy: false,
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    crossOriginOpenerPolicy: false,
  }));

  // ── CORS ──────────────────────────────────────────────────────────────────
  const allowed = (process.env.ALLOWED_ORIGINS || 'http://localhost:3001')
    .split(',').map(o => o.trim());

  // En dev uniquement : accepter n'importe quelle origine du réseau local privé
  // (localhost, 10.x, 192.168.x, 172.16–31.x) sur n'importe quel port, pour que
  // les autres postes du LAN puissent se connecter à `npm run dev`.
  const isProd = process.env.NODE_ENV === 'production';
  const LAN_ORIGIN = /^https?:\/\/(localhost|127\.0\.0\.1|(?:10|192\.168|172\.(?:1[6-9]|2\d|3[01]))(?:\.\d{1,3}){2,3})(?::\d+)?$/;

  app.use(cors({
    origin:      (origin, cb) => {
      // Correspondance EXACTE — `startsWith` laissait passer http://localhost:3001.evil.com
      if (!origin || allowed.includes(origin)) return cb(null, true);
      if (!isProd && LAN_ORIGIN.test(origin)) return cb(null, true);
      cb(new Error(`CORS bloqué : ${origin}`));
    },
    credentials: true,
  }));

  // ── Parsers ───────────────────────────────────────────────────────────────
  app.use(express.json({ limit: '10mb' }));
  app.use(cookieParser());
  app.use(contextMiddleware); // Phase 9 — contexte (ip/userAgent) pour l'audit
  app.use(requestLogger);

  // ── Routes ────────────────────────────────────────────────────────────────
  app.use('/api/auth',          authRoutes);
  app.use('/api/dashboard',     dashboardRoutes);
  app.use('/api/clients',       clientsRoutes);
  app.use('/api/factures',      facturesRoutes);
  app.use('/api/projets',       projetsRoutes);
  app.use('/api/produits',      produitsRoutes);
  app.use('/api/stock',         stockRoutes);
  app.use('/api/employes',      employesRoutes);
  app.use('/api/interventions', interventionsRoutes);
  app.use('/api/devis',        devisRoutes);
  app.use('/api/commandes',    commandesRoutes);
  app.use('/api/avoirs',       avoirsRoutes);
  app.use('/api/fichiers',     fichiersRoutes);
  app.use('/api/audit',        auditRoutes);
  app.use('/api/rapports',     rapportsRoutes);
  app.use('/api/factures-fournisseurs', facturesFournisseursRoutes);
  app.use('/api/rh',           rhRoutes);
  app.use('/api/depenses',     depensesRoutes);
  app.use('/api/tresorerie',   tresorerieRoutes);
  app.use('/api/paiements',    paiementsRoutes);
  app.use('/api/preferences',  preferencesRoutes);
  app.use('/api/company',      companyRoutes);
  app.use('/api/users',        usersRoutes);
  app.use('/api/roles',        rolesRoutes);
  app.use('/api/taches',       tachesRoutes);
  app.use('/api/temps',        tempsRoutes);
  app.use('/api/fabrication',  fabricationRoutes);
  app.use('/api/ecritures',    ecrituresRoutes);
  app.use('/api/achats',       achatsRoutes);
  app.use('/api/opportunites', opportunitesRoutes);
  app.use('/api/rendez-vous',   rendezVousRoutes);
  app.use('/api/fournisseurs',    fournisseursRoutes);
  app.use('/api/notifications',  notificationsRoutes);
  app.use('/api/setup',           setupRoutes);
  app.use('/api/backup',          backupRoutes);
  app.use('/api/plan-comptable',  planComptableRoutes);
  app.use('/api/matieres',        matieresRoutes);
  app.use('/api/stock-config',    stockConfigRoutes);
  app.use('/api/reappro',         reapproRoutes);
  app.use('/api/machines',        machinesRoutes);
  app.use('/api/decoupe',         decoupeRoutes);
  app.use('/api/upload',       uploadRoutes);

  // ── Health check ──────────────────────────────────────────────────────────
  app.get('/api/health', (_req, res) => res.json({ status: 'ok', ts: new Date() }));

  // ── 404 ───────────────────────────────────────────────────────────────────
  app.use((_req, res) => res.status(404).json({ error: 'Route introuvable' }));

  // ── Erreurs globales ──────────────────────────────────────────────────────
  app.use(errorHandler);

  return app;
};
