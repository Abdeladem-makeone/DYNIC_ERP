import { logger } from '../utils/logger.js';

// ── Messages d'erreur lisibles pour les erreurs Prisma ────────────────────────

function mapPrismaError(err) {
  // P2002 — contrainte unique
  if (err.code === 'P2002') {
    const fields = err.meta?.target ?? [];
    const field  = Array.isArray(fields) ? fields[0] : fields;
    if (field === 'email')     return { status: 409, msg: 'Cette adresse email est déjà utilisée.' };
    if (field === 'ice')       return { status: 409, msg: 'Ce numéro ICE est déjà enregistré.' };
    if (field === 'reference') return { status: 409, msg: 'Cette référence est déjà utilisée. Choisissez une référence différente.' };
    if (field === 'code')      return { status: 409, msg: 'Ce code est déjà utilisé.' };
    if (field === 'numero')    return { status: 409, msg: 'Ce numéro de document existe déjà.' };
    return { status: 409, msg: 'Valeur en doublon — cet enregistrement existe déjà.' };
  }
  // P2025 — enregistrement introuvable
  if (err.code === 'P2025') {
    return { status: 404, msg: 'Enregistrement introuvable.' };
  }
  // P2003 — clé étrangère invalide
  if (err.code === 'P2003') {
    const field = err.meta?.field_name ?? '';
    if (field.includes('client'))    return { status: 400, msg: 'Client introuvable. Veuillez sélectionner un client valide.' };
    if (field.includes('employe'))   return { status: 400, msg: 'Employé introuvable. Veuillez sélectionner un employé valide.' };
    if (field.includes('projet'))    return { status: 400, msg: 'Projet introuvable. Veuillez sélectionner un projet valide.' };
    if (field.includes('produit'))   return { status: 400, msg: 'Produit introuvable. Veuillez sélectionner un produit valide.' };
    if (field.includes('matiere'))   return { status: 400, msg: 'Matière première introuvable.' };
    if (field.includes('fournisseur')) return { status: 400, msg: 'Fournisseur introuvable. Veuillez sélectionner un fournisseur valide.' };
    return { status: 400, msg: 'Référence invalide — un élément lié est introuvable.' };
  }
  // P2011 — champ obligatoire null
  if (err.code === 'P2011') {
    return { status: 400, msg: 'Un champ obligatoire est manquant.' };
  }
  // P2034 — conflit d'écriture / deadlock (transactions concurrentes)
  if (err.code === 'P2034') {
    return { status: 409, msg: 'Conflit d\'écriture — une autre opération a modifié ces données. Réessayez.' };
  }
  // P2000 — valeur trop longue
  if (err.code === 'P2000') {
    return { status: 400, msg: 'Une valeur saisie est trop longue pour ce champ.' };
  }
  // Erreurs de validation Prisma (type incorrect, enum invalide, argument inconnu…)
  if (err.name === 'PrismaClientValidationError' || err.message?.includes('Invalid value for argument')) {
    const msg = err.message ?? '';

    // Argument inconnu (ex: champ ajouté au schema mais prisma db push pas encore exécuté)
    const unknownArg = msg.match(/Unknown argument [`'](\w+)[`']/);
    if (unknownArg) {
      return { status: 500, msg: `Champ inconnu du client Prisma : "${unknownArg[1]}". Exécutez "npx prisma db push" pour synchroniser le schéma.` };
    }

    // Date invalide — uniquement si l'argument concerné est une date
    if (/dateDebut|dateFin|echeance|date.*DateTime/i.test(msg)) {
      return { status: 400, msg: 'Date invalide. Veuillez saisir une date au format correct (JJ/MM/AAAA).' };
    }
    if (msg.includes('TachePriorite')) {
      return { status: 400, msg: 'Priorité invalide. Valeurs acceptées : FAIBLE, NORMALE, HAUTE, URGENTE.' };
    }
    if (msg.includes('ProjetStatut')) {
      return { status: 400, msg: 'Statut de projet invalide. Valeurs : PLANIFIE, EN_COURS, EN_PAUSE, TERMINE, ANNULE.' };
    }
    if (msg.includes('InterventionStatut')) {
      return { status: 400, msg: 'Statut d\'intervention invalide. Valeurs : EN_ATTENTE, EN_COURS, TERMINE, ANNULE.' };
    }
    if (msg.includes('OpportuniteEtape')) {
      return { status: 400, msg: 'Étape de pipeline invalide. Valeurs : PROSPECT, CONTACT, DEVIS, NEGOCIATION, GAGNE, PERDU.' };
    }
    if (msg.includes('ProduitType')) {
      return { status: 400, msg: 'Type de produit invalide. Valeurs acceptées : PRODUIT, SERVICE, COMPOSE.' };
    }
    if (msg.includes('FournisseurType')) {
      return { status: 400, msg: 'Type invalide. Valeurs acceptées : FOURNISSEUR, PRESTATAIRE.' };
    }
    return { status: 400, msg: 'Données invalides. Vérifiez les champs du formulaire.' };
  }
  return null;
}

/**
 * Middleware d'erreur global Express.
 * Doit être enregistré en DERNIER avec app.use(errorHandler).
 */
export const errorHandler = (err, req, res, _next) => {
  // Erreurs Prisma connues
  const prismaErr = mapPrismaError(err);
  if (prismaErr) {
    logger.warn(`Prisma ${err.code ?? 'VAL'} — ${req.method} ${req.path}`, { msg: prismaErr.msg });
    return res.status(prismaErr.status).json({ error: prismaErr.msg });
  }

  const status = err.status || err.statusCode || 500;
  const isDev  = process.env.NODE_ENV === 'development';

  // Log 5xx comme erreur critique (avec stack), 4xx comme warning
  if (status >= 500) {
    logger.error(`${req.method} ${req.path} — ${err.message}`, {
      status,
      stack: err.stack?.split('\n').slice(0, 4).join(' | '),
    });
  } else if (status >= 400) {
    logger.warn(`${req.method} ${req.path} — ${err.message}`, { status });
  }

  // Ne jamais exposer le détail interne d'une 500 au client (hors dev) :
  // fuite de chemins, requêtes SQL, structure interne.
  const clientMessage = status >= 500 && !isDev
    ? 'Erreur serveur interne'
    : (err.message || 'Erreur serveur interne');

  res.status(status).json({
    error: clientMessage,
    ...(isDev && { stack: err.stack }),
  });
};
