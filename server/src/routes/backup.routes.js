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

// ─── Séparation stricte comptes / données ───────────────────────────────────
// Un backup ne contient QUE des données métier. Les comptes utilisateurs, les
// rôles, les sessions et les jetons de réinitialisation ne sont jamais
// exportés, jamais restaurés et jamais vidés par un import. La gestion des
// comptes et des mots de passe suit sa propre procédure :
//   • Paramètres → Utilisateurs (création / rôle / réinitialisation mot de passe)
//   • Écran de connexion → « Mot de passe oublié ? »
//   • CLI : `npm run reset-admin`
const AUTH_TABLES = ['users', 'roles', 'sessions', 'password_reset_tokens'];

// Champs secrets de Company jamais sérialisés dans un fichier de backup.
// À l'import, on réinjecte les valeurs vivantes (celles de l'installation en cours).
const COMPANY_SECRET_FIELDS = ['smtpPass', 'whatsappToken'];

// Ordre d'export (respecte les dépendances FK). Exclut volontairement les
// données runtime/logs (session, notification, activityLog, auditLog, kpi*)
// ET les tables d'authentification (voir AUTH_TABLES ci-dessus).
const EXPORT_ORDER = [
  'company',
  'planComptable', 'documentCounter',
  'client', 'fournisseur', 'produit',
  'matierePremiere', 'matiereVariante',
  'fournisseurProduit', 'produitComposition', 'gammeEtape',
  'stock', 'mouvementStock', 'stockConfig', 'stockEnAttente',
  'stockMatiere', 'mouvementMatiere',
  'inventaire', 'ligneInventaire',
  'devis', 'ligneDevis',
  'commande', 'ligneCommande',
  'facture', 'ligneFacture', 'paiement',
  'avoir', 'ligneAvoir',
  'depense', 'ecritureComptable',
  'achat', 'ligneAchat',
  'factureFournisseur', 'ligneFactureFournisseur', 'paiementFournisseur',
  'commandeReappro', 'ligneReappro', 'alerteReappro',
  'ordreFabrication',
  'employe', 'presence', 'contrat', 'demandeConge', 'soldeConge',
  'opportunite', 'rendezVous',
  'intervention', 'supportTicket',
  'projet', 'tache', 'temps',
  'fichier',
];

// La réinitialisation et l'import utilisent désormais `TRUNCATE ... CASCADE` sur
// toutes les tables du schéma `public` : plus besoin de maintenir à la main un
// ordre de suppression (l'ajout d'un modèle ne peut plus casser le reset).

// Ordre d'insertion — parents avant enfants (tri topologique complet).
// `role` et `user` en sont volontairement absents : les comptes ne sont jamais
// restaurés par un import (voir AUTH_TABLES).
const INSERT_ORDER = [
  // Racines sans dépendances
  'company',
  'planComptable',
  'documentCounter',
  'client',
  'fournisseur',
  'produit',
  // Employe dépend de role (résolu contre les rôles vivants à l'import)
  'employe',
  'contrat',        // → employe
  'demandeConge',   // → employe
  'soldeConge',     // → employe
  // Matières & nomenclatures
  'matierePremiere',      // → fournisseur (opt)
  'matiereVariante',      // → matierePremiere, fournisseur (opt)
  'fournisseurProduit',   // → fournisseur, produit
  'produitComposition',   // → produit, matierePremiere
  'gammeEtape',           // → produit
  // Stock dépend de produit / matières
  'stock',
  'mouvementStock',
  'stockConfig',
  'stockEnAttente',
  'stockMatiere',         // → matierePremiere / matiereVariante
  'mouvementMatiere',     // → stockMatiere
  'inventaire',           // → user (opt)
  'ligneInventaire',      // → inventaire, produit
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
  'factureFournisseur',       // → fournisseur (opt), achat (opt)
  'ligneFactureFournisseur',  // → factureFournisseur
  'paiementFournisseur',      // → factureFournisseur
  'commandeReappro',    // → fournisseur
  'ligneReappro',       // → commandeReappro
  'alerteReappro',      // → produit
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
  'avoir',          // → client, facture (opt)
  'ligneAvoir',     // → avoir, produit (opt)
  // Fichiers
  'fichier',
];

// ─── Nettoyage des données orphelines ────────────────────────────────────────
/**
 * Filtre toutes les lignes dont la FK pointe vers un enregistrement absent
 * du backup (enregistrement supprimé avant l'export).
 * Retourne aussi un rapport des lignes supprimées.
 */
function cleanBackupData(data, live = {}) {
  const d = {};
  for (const k of Object.keys(data)) d[k] = [...(data[k] ?? [])];

  // Les comptes ne sont jamais restaurés : on ignore ces tables même si un
  // ancien fichier de backup les contient encore.
  delete d.user;
  delete d.role;
  delete d.session;
  delete d.passwordResetToken;

  // ── Résolution des FK vers les comptes vivants (non restaurés) ────────────
  const liveUserIds = live.userIds ?? new Set();
  const liveRoleIds = live.roleIds ?? new Set();
  const fallbackRoleId = live.fallbackRoleId ?? null;

  // mouvementStock.createdById / inventaire.userId : FK optionnelle → on annule
  // la référence si l'utilisateur n'existe pas dans l'installation en cours.
  for (const r of d.mouvementStock ?? []) {
    if (r.createdById != null && !liveUserIds.has(r.createdById)) r.createdById = null;
  }
  for (const r of d.inventaire ?? []) {
    if (r.userId != null && !liveUserIds.has(r.userId)) r.userId = null;
  }
  // employe.roleId : FK obligatoire → on remappe vers un rôle vivant.
  for (const r of d.employe ?? []) {
    if (!liveRoleIds.has(r.roleId)) r.roleId = fallbackRoleId;
  }
  // Un employé sans rôle valide ne peut pas être inséré (roleId obligatoire).
  if (!fallbackRoleId) d.employe = (d.employe ?? []).filter((r) => liveRoleIds.has(r.roleId));

  const ids = {};
  const allModels = [
    'company','planComptable','client','fournisseur','produit','employe',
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

    // Ne jamais sérialiser les secrets d'intégration (SMTP / WhatsApp).
    for (const row of payload.data.company ?? []) {
      for (const f of COMPANY_SECRET_FIELDS) delete row[f];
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

    // ── Comptes vivants : jamais restaurés, mais servent à résoudre les FK ──
    const [liveUsers, liveRoles, liveCompany] = await Promise.all([
      prisma.user.findMany({ select: { id: true } }),
      prisma.role.findMany({ select: { id: true, nom: true } }),
      prisma.company.findFirst({ select: { smtpPass: true, whatsappToken: true } }),
    ]);
    const liveUserIds = new Set(liveUsers.map((u) => u.id));
    const liveRoleIds = new Set(liveRoles.map((r) => r.id));
    const fallbackRoleId =
      liveRoles.find((r) => r.nom === 'Admin')?.id ?? liveRoles[0]?.id ?? null;

    // ── Nettoyage des orphelins + résolution des FK comptes ────────────────
    const { data: cleanData, removed } = cleanBackupData(body.data, {
      userIds: liveUserIds,
      roleIds: liveRoleIds,
      fallbackRoleId,
    });

    if (Object.keys(removed).length > 0) {
      console.warn('[backup import] Enregistrements orphelins ignorés :', removed);
    }

    // ── Transaction : truncate (hors comptes) → insert ────────────────────
    let currentStep = '';
    try {
      await prisma.$transaction(
        async (tx) => {
          currentStep = 'truncate';
          const trows = await tx.$queryRaw`
            SELECT tablename FROM pg_tables
            WHERE schemaname = 'public' AND tablename NOT LIKE '\\_prisma%'
          `;
          const tnames = trows
            .map((r) => r.tablename)
            .filter((t) => !AUTH_TABLES.includes(t)) // ← comptes préservés
            .map((t) => `"public"."${t}"`);
          if (tnames.length) {
            await tx.$executeRawUnsafe(`TRUNCATE TABLE ${tnames.join(', ')} RESTART IDENTITY CASCADE`);
          }
          for (const model of INSERT_ORDER) {
            currentStep = `insert:${model}`;
            await insertModel(tx, model, cleanData[model]);
          }
          // Réinjecte les secrets d'intégration vivants (absents du backup).
          if (liveCompany && cleanData.company?.length) {
            currentStep = 'company:secrets';
            await tx.company.updateMany({
              data: {
                smtpPass: liveCompany.smtpPass,
                whatsappToken: liveCompany.whatsappToken,
              },
            });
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

    res.json({
      ok: true,
      message: `Restauration terminée avec succès. Les comptes utilisateurs et mots de passe n'ont pas été modifiés.${skippedMsg}`,
    });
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

    // Trace la réinitialisation dans les logs serveur (la base va être vidée).
    console.warn(`[RESET] Réinitialisation complète demandée par ${req.user?.id ?? 'inconnu'} ` +
      `(${req.ip}) — ${new Date().toISOString()}`);

    // Purge order-independent : on TRUNCATE toutes les tables applicatives d'un
    // coup avec CASCADE, sans se soucier de l'ordre des clés étrangères. Évite
    // que l'ajout d'un nouveau modèle casse silencieusement la réinitialisation.
    const rows = await prisma.$queryRaw`
      SELECT tablename FROM pg_tables
      WHERE schemaname = 'public'
        AND tablename NOT LIKE '\\_prisma%'
    `;
    const tables = rows.map((r) => `"public"."${r.tablename}"`);
    if (tables.length === 0) {
      return res.status(500).json({ error: 'Aucune table à réinitialiser.' });
    }
    await prisma.$executeRawUnsafe(
      `TRUNCATE TABLE ${tables.join(', ')} RESTART IDENTITY CASCADE`
    );

    res.json({ ok: true, message: `Réinitialisation complète (${tables.length} tables vidées). Redémarrage de l'installation.` });
  } catch (e) { next(e); }
});

export default router;
