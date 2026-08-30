/**
 * /api/backup — Sauvegarde & Restauration complète
 * Accès : Admin uniquement (module "parametres" → full)
 */
import { Router }   from 'express';
import { prisma }   from '../db.js';
import { verifyJWT } from '../middleware/verifyJWT.js';
import { checkRole } from '../middleware/checkRole.js';

const router = Router();
router.use(verifyJWT);
router.use(checkRole('parametres', 'full'));

// ─── Constantes ───────────────────────────────────────────────────────────────

const BACKUP_VERSION = '1.0';

// Ordre d'export (respecte les dépendances FK)
const EXPORT_ORDER = [
  'role', 'user', 'company',
  'planComptable',
  'client', 'fournisseur', 'produit',
  'stock', 'mouvementStock',
  'devis', 'ligneDevis',
  'commande', 'ligneCommande',
  'facture', 'ligneFacture', 'paiement',
  'depense', 'ecritureComptable',
  'achat', 'ligneAchat',
  'ordreFabrication',
  'employe', 'presence',
  'opportunite', 'rendezVous',
  'intervention', 'supportTicket',
  'projet', 'tache', 'temps',
  'fichier',
];

// Ordre de suppression — feuilles en premier, respecte toutes les FK
// Les CASCADE Prisma (lignes*, taches*, temps*) sont gérés automatiquement
const DELETE_ORDER = [
  // Logs & analytics (pas de FK bloquantes)
  'activityLog', 'auditLog', 'kpiDaily', 'kpiMonthly',
  // Auth (cascade depuis user — on supprime explicitement pour éviter les FK)
  'notification', 'session', 'userPreferences',
  // Fichiers polymorphiques
  'fichier',
  // Feuilles métier
  'temps',          // → tache (CASCADE), employe
  'presence',       // → employe
  'paiement',       // → facture
  'ligneFacture',   // → facture (CASCADE Prisma mais on force)
  'ligneCommande',  // → commande (CASCADE)
  'ligneDevis',     // → devis (CASCADE)
  'ligneAchat',     // → achat (CASCADE)
  // Dépenses : référence projet + employe (nullable)
  'depense',
  // Documents financiers
  'facture',        // → client, commande (opt), projet (opt)
  'commande',       // → client, devis (opt)
  'devis',          // → client
  'achat',          // → fournisseur (opt)
  'ecritureComptable',
  'ordreFabrication',
  // Interventions & support
  'intervention',   // → client, employe (opt), supportTicket (opt)
  'supportTicket',  // → client, employe (opt)
  // Projets & tâches (CASCADE vers taches→temps)
  'tache',          // → projet (CASCADE), employe (opt)
  'projet',         // → client, employe (opt)
  // Planning
  'rendezVous', 'opportunite',
  // Équipe
  'employe',        // → role
  // Catalogue & stock
  'mouvementStock', 'stock',
  'produit',
  'fournisseur',
  // CRM
  'client',
  // Auth core (cascade → session, notification, userPreferences)
  'user',
  'role',
  'company',
  'planComptable',
];

// Ordre d'insertion — parents avant enfants (tri topologique complet)
const INSERT_ORDER = [
  // Racines sans dépendances
  'role',
  'company',
  'planComptable',
  'client',
  'fournisseur',
  'produit',
  // User dépend de role
  'user',
  // Employe dépend de role (DOIT être avant depense, supportTicket, intervention, projet…)
  'employe',
  // Stock dépend de produit
  'stock',
  'mouvementStock',
  // Ventes
  'opportunite',
  'rendezVous',
  'devis',          // → client
  'ligneDevis',     // → devis, produit
  'commande',       // → client, devis
  'ligneCommande',  // → commande, produit
  // Achats
  'achat',          // → fournisseur
  'ligneAchat',     // → achat, produit
  'ordreFabrication',
  'ecritureComptable',
  // Support (employe déjà inséré)
  'supportTicket',  // → client, employe
  'intervention',   // → client, employe, supportTicket
  // Présences
  'presence',       // → employe
  // Projets (employe déjà inséré)
  'projet',         // → client, employe
  'tache',          // → projet, employe
  'temps',          // → tache, employe
  // Finance (projet déjà inséré)
  'depense',        // → projet (opt), employe (opt)
  'facture',        // → client, commande (opt), projet (opt)
  'ligneFacture',   // → facture, produit
  'paiement',       // → facture
  // Fichiers
  'fichier',
];

// ─── Nettoyage des données orphelines ────────────────────────────────────────
/**
 * Filtre toutes les lignes dont la FK pointe vers un enregistrement absent
 * du backup (enregistrement supprimé avant l'export).
 * Retourne aussi un rapport des lignes supprimées.
 */
function cleanBackupData(data) {
  const d = {};
  for (const k of Object.keys(data)) d[k] = [...(data[k] ?? [])];

  const ids = {};
  const allModels = [
    'role','user','company','planComptable','client','fournisseur','produit','employe',
    'stock','mouvementStock','devis','ligneDevis','commande','ligneCommande',
    'facture','ligneFacture','paiement','depense','achat','ligneAchat',
    'ordreFabrication','ecritureComptable','supportTicket','intervention',
    'presence','projet','tache','temps','opportunite','rendezVous','fichier',
  ];
  for (const m of allModels) ids[m] = new Set((d[m] ?? []).map(r => r.id));

  // id == null → FK optionnelle absente → OK ; id != null → doit exister
  const ok = (model, id) => id == null || ids[model]?.has(id);

  const removed = {};
  const filter = (model, predFn) => {
    const before = d[model]?.length ?? 0;
    d[model] = (d[model] ?? []).filter(predFn);
    ids[model] = new Set(d[model].map(r => r.id));
    const n = before - d[model].length;
    if (n > 0) removed[model] = n;
  };

  // Nettoyage dans l'ordre des dépendances
  filter('devis',        r => ok('client', r.clientId));
  filter('ligneDevis',   r => ok('devis', r.devisId));
  filter('commande',     r => ok('client', r.clientId) && ok('devis', r.devisId));
  filter('ligneCommande',r => ok('commande', r.commandeId));
  filter('supportTicket',r => ok('client', r.clientId) && ok('employe', r.employeId));
  filter('intervention', r => ok('client', r.clientId) && ok('employe', r.employeId) && ok('supportTicket', r.ticketId));
  filter('projet',       r => ok('client', r.clientId) && ok('employe', r.responsableId));
  filter('tache',        r => ok('projet', r.projetId) && ok('employe', r.employeId));
  filter('temps',        r => ok('tache', r.tacheId) && ok('employe', r.employeId));
  filter('depense',      r => ok('projet', r.projetId) && ok('employe', r.employeId));
  filter('facture',      r => ok('client', r.clientId) && ok('commande', r.commandeId) && ok('projet', r.projetId));
  filter('ligneFacture', r => ok('facture', r.factureId));
  filter('paiement',     r => ok('facture', r.factureId));
  filter('achat',        r => ok('fournisseur', r.fournisseurId));
  filter('ligneAchat',   r => ok('achat', r.achatId));
  filter('presence',     r => ok('employe', r.employeId));
  filter('stock',        r => ok('produit', r.produitId));
  filter('mouvementStock', r => ok('stock', r.stockId));

  return { data: d, removed };
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Convertit les Decimal Prisma en string pour la sérialisation JSON */
function toPlain(rows) {
  return JSON.parse(JSON.stringify(rows, (_k, v) =>
    v && typeof v === 'object' && v.constructor?.name === 'Decimal'
      ? v.toString()
      : v
  ));
}

/** Récupère toutes les lignes d'un modèle Prisma */
async function dumpModel(modelName) {
  try {
    const rows = await prisma[modelName].findMany();
    return toPlain(rows);
  } catch {
    return []; // modèle optionnel / pas encore migré
  }
}

/** Supprime toutes les lignes d'un modèle — ignore si modèle inconnu du client Prisma */
async function clearModel(tx, modelName) {
  if (typeof tx[modelName]?.deleteMany !== 'function') return;
  await tx[modelName].deleteMany({});
}

/** Insère en batch — propage les erreurs pour que la transaction rollback proprement */
async function insertModel(tx, modelName, rows) {
  if (!rows?.length) return;
  if (typeof tx[modelName]?.createMany !== 'function') {
    console.warn(`[backup] modèle inconnu : ${modelName}`);
    return;
  }
  await tx[modelName].createMany({ data: rows, skipDuplicates: true });
}

// ─── GET /api/backup/export ───────────────────────────────────────────────────

router.get('/export', async (_req, res, next) => {
  try {
    const payload = { version: BACKUP_VERSION, exportedAt: new Date().toISOString(), data: {} };

    for (const model of EXPORT_ORDER) {
      payload.data[model] = await dumpModel(model);
    }

    const json     = JSON.stringify(payload, null, 2);
    const now      = new Date();
    const pad      = n => String(n).padStart(2, '0');
    const filename = `backup-${now.getFullYear()}-${pad(now.getMonth()+1)}-${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}.json`;

    res.setHeader('Content-Type',        'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(json);
  } catch (e) { next(e); }
});

// ─── POST /api/backup/import ──────────────────────────────────────────────────

router.post('/import', async (req, res, next) => {
  try {
    const body = req.body;

    // ── Validation de base ─────────────────────────────────────────────────
    if (!body?.version || !body?.data || typeof body.data !== 'object') {
      return res.status(400).json({ error: 'Fichier backup invalide ou corrompu.' });
    }
    if (body.version !== BACKUP_VERSION) {
      return res.status(400).json({
        error: `Version incompatible : backup v${body.version}, attendu v${BACKUP_VERSION}.`,
      });
    }

    // ── Nettoyage des orphelins ────────────────────────────────────────────
    const { data: cleanData, removed } = cleanBackupData(body.data);

    if (Object.keys(removed).length > 0) {
      console.warn('[backup import] Enregistrements orphelins ignorés :', removed);
    }

    // ── Transaction : delete all → insert all ──────────────────────────────
    let currentStep = '';
    try {
      await prisma.$transaction(
        async (tx) => {
          for (const model of DELETE_ORDER) {
            currentStep = `delete:${model}`;
            await clearModel(tx, model);
          }
          for (const model of INSERT_ORDER) {
            currentStep = `insert:${model}`;
            await insertModel(tx, model, cleanData[model]);
          }
        },
        { timeout: 120_000 }
      );
    } catch (e) {
      const msg = `Erreur lors de ${currentStep} : ${e.message}`;
      console.error('[backup import]', msg);
      return res.status(500).json({ error: msg });
    }

    const skippedMsg = Object.keys(removed).length > 0
      ? ` (${Object.entries(removed).map(([k,v]) => `${v} ${k} orphelin(s) ignoré(s)`).join(', ')})`
      : '';

    res.json({ ok: true, message: `Restauration terminée avec succès.${skippedMsg}` });
  } catch (e) { next(e); }
});

// ─── POST /api/backup/reset ───────────────────────────────────────────────────
// Efface toutes les données — mot de passe de confirmation : "RESET"

router.post('/reset', async (req, res, next) => {
  try {
    // Double vérification côté serveur
    if (req.body?.confirm !== 'RESET') {
      return res.status(400).json({ error: 'Confirmation invalide. Tapez exactement : RESET' });
    }

    const actorId = req.user?.id ?? null;

    // Log AVANT la purge (pour conserver la trace)
    try {
      await prisma.activityLog.create({
        data: {
          userId:     actorId,
          action:     'RESET',
          entityType: 'System',
          label:      `Réinitialisation complète de l'application — ${new Date().toLocaleString('fr-MA')}`,
          metadata:   { ip: req.ip, userAgent: req.headers['user-agent'] },
        },
      });
    } catch { /* log non critique */ }

    await prisma.$transaction(
      async (tx) => {
        for (const model of DELETE_ORDER) {
          await clearModel(tx, model);
        }
      },
      { timeout: 120_000 }
    );

    res.json({ ok: true, message: 'Réinitialisation complète. Redémarrage de l\'installation.' });
  } catch (e) { next(e); }
});

export default router;
