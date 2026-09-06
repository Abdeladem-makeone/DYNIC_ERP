import { prisma } from '../db.js';

// ═════════════════════════════════════════════════════════════════════════════
// Numérotation atomique des documents (LOG-7 / M7)
// ═════════════════════════════════════════════════════════════════════════════

const DOC_PREFIX = {
  DEVIS:    'DEV',
  COMMANDE: 'CMD',
  FACTURE:  'FAC',
  AVOIR:    'AVR',
  ACHAT:    'BC',
  FACTURE_FOURNISSEUR: 'FF',
  MACHINE_JOB: 'JOB',
};

/**
 * Numéro de document unique et séquentiel : `PREFIX-YYYY-NNNN`.
 *
 * Séquence par (scope, année), remise à zéro chaque année. L'incrément se fait
 * en **une seule instruction atomique** (`INSERT … ON CONFLICT DO UPDATE
 * valeur = valeur + 1 RETURNING`) → aucune collision quelle que soit la
 * concurrence, et pas de contention prolongée (le verrou de ligne dure
 * quelques millisecondes, hors de la transaction de création du document).
 *
 * Appelé avec le client de transaction (`tx`) quand on crée un document, pour
 * partager la connexion (le pool peut être limité à 1) et éviter les trous :
 * le numéro n'est acquis qu'au sein de la même transaction que le document.
 *
 * @param {import('@prisma/client').PrismaClient} db  client Prisma OU client `tx`
 * @param {string} scope  "DEVIS" | "COMMANDE" | "FACTURE" | "ACHAT" | "ECRITURE:<journal>"
 * @param {string} [prefixOverride]  préfixe affiché (défaut : DOC_PREFIX[scope])
 */
export async function nextNumero(db = prisma, scope, prefixOverride) {
  const annee  = new Date().getFullYear();
  const prefix = prefixOverride || DOC_PREFIX[scope] || scope.split(':').pop().slice(0, 4).toUpperCase();

  const rows = await db.$queryRaw`
    INSERT INTO "document_counters" ("scope", "annee", "valeur", "updatedAt")
    VALUES (${scope}, ${annee}, 1, now())
    ON CONFLICT ("scope", "annee")
    DO UPDATE SET "valeur" = "document_counters"."valeur" + 1, "updatedAt" = now()
    RETURNING "valeur"
  `;
  const valeur = Number(rows[0].valeur);

  return `${prefix}-${annee}-${String(valeur).padStart(4, '0')}`;
}

/**
 * Génération automatique de référence et désignation pour les matières premières
 * Format: MAT-UNI-DIM-COLFIN-MARQUE
 * Exemple: ACM-PLQ-4015x4-NRMAT-ALUCOBEST
 */

// ─── Tables d'abréviations ────────────────────────────────────────────────────

const MAT_ABBREV = {
  'aluminium composite': 'ACM',
  'aluminium':           'ALU',
  'acier inoxydable':    'INX',
  'acier galvanisé':     'ACG',
  'acier':               'ACR',
  'dibond':              'DIB',
  'plexiglas':           'PLX',
  'polycarbonate':       'PCB',
  'pvc rigide':          'PVC',
  'pvc':                 'PVC',
  'bois':                'BOI',
  'mdf':                 'MDF',
  'contreplaqué':        'CTR',
  'verre':               'VER',
  'inox':                'INX',
  'cuivre':              'CUI',
  'laiton':              'LAI',
  'tissu':               'TSU',
  'plastique':           'PLS',
  'mousse':              'MSS',
  'adhésif':             'ADH',
};

const UNITE_ABBREV = {
  'plaque':    'PLQ',
  'barre':     'BAR',
  'rouleau':   'RLX',
  'profil':    'PRF',
  'feuille':   'FEU',
  'tube':      'TUB',
  'pièce':     'PCE',
  'piece':     'PCE',
  'kit':       'KIT',
  'lot':       'LOT',
  'carton':    'CTN',
  'palette':   'PLT',
  'bobine':    'BOB',
  'litre':     'LTR',
  'kg':        'KGR',
  'gramme':    'GRM',
  'mètre':     'MTR',
  'metre':     'MTR',
  'ml':        'ML',
  'm2':        'M2',
};

const COULEUR_ABBREV = {
  'noir':        'NR',
  'blanc':       'BL',
  'gris':        'GR',
  'rouge':       'RG',
  'bleu':        'BL',
  'vert':        'VT',
  'jaune':       'JN',
  'orange':      'OR',
  'marron':      'MR',
  'beige':       'BG',
  'argent':      'AG',
  'or':          'DO',
  'doré':        'DO',
  'bronze':      'BZ',
  'naturel':     'NT',
  'transparent': 'TR',
  'incolore':    'IC',
};

const FINITION_ABBREV = {
  'mat':       'MAT',
  'brillant':  'BRI',
  'satiné':    'SAT',
  'brossé':    'BRS',
  'laqué':     'LAQ',
  'anodisé':   'ANO',
  'peint':     'PNT',
  'brut':      'BRT',
  'poli':      'POL',
  'texturé':   'TEX',
  'miroir':    'MIR',
  'perforé':   'PER',
  'grainé':    'GRN',
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

function normalize(str = '') {
  return str.toLowerCase().trim()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, ''); // remove accents
}

function abbrev3(str = '') {
  if (!str) return 'XXX';
  const clean = str.toUpperCase().replace(/[^A-Z0-9]/g, '');
  return clean.slice(0, 3).padEnd(3, 'X');
}

function getAbbrev(map, str = '') {
  const key = normalize(str);
  // Exact match
  if (map[key]) return map[key];
  // Partial match (starts with)
  const partial = Object.keys(map).find(k => key.startsWith(k) || k.startsWith(key));
  if (partial) return map[partial];
  // Fallback: first 3 letters
  return abbrev3(str);
}

/**
 * Encode les dimensions en code court
 * "4000x1500x4" → "4015x4"
 * "3000x1000" → "3010"
 * "6000" → "6000"
 */
function encodeDim(dimensions = '') {
  if (!dimensions) return '';
  const parts = dimensions.trim().split(/[x×]/i).map(s => s.replace(/[^0-9.]/g, ''));
  if (parts.length === 0) return '';
  if (parts.length === 1) return parts[0];
  if (parts.length === 2) {
    // Longueur×Largeur → LL (2 premiers chiffres de chaque)
    const l = parts[0].slice(0, 2);
    const w = parts[1].slice(0, 2);
    return `${l}${w}`;
  }
  // Longueur×Largeur×Épaisseur
  const l = parts[0].slice(0, 2);
  const w = parts[1].slice(0, 2);
  const e = parts[2];
  return `${l}${w}x${e}`;
}

// ─── API publique ─────────────────────────────────────────────────────────────

/**
 * Génère la référence auto
 * @param {{ matiere, unite, dimensions, couleur, finition, marque }} data
 * @returns {string} ex: "ACM-PLQ-4015x4-NRMAT-ALUCOBEST"
 */
export function generateReference({ matiere, unite, dimensions, couleur, finition, marque } = {}) {
  const mat  = getAbbrev(MAT_ABBREV,     matiere  ?? '').toUpperCase();
  const uni  = getAbbrev(UNITE_ABBREV,   unite    ?? '').toUpperCase();
  const dim  = encodeDim(dimensions).toUpperCase();
  const col  = getAbbrev(COULEUR_ABBREV, couleur  ?? '').toUpperCase();
  const fin  = getAbbrev(FINITION_ABBREV,finition ?? '').toUpperCase();
  const mar  = (marque ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10);

  const parts = [mat, uni];
  if (dim)  parts.push(dim);
  if (col || fin) parts.push(`${col}${fin}`);
  if (mar)  parts.push(mar);

  return parts.join('-');
}

/**
 * Génère la désignation lisible
 * @param {{ matiere, unite, dimensions, couleur, finition, marque }} data
 * @returns {string} ex: "Aluminium composite plaque 4000x1500x4 mm noir mat (ALUCOBEST)"
 */
export function generateDesignation({ matiere, unite, dimensions, couleur, finition, marque } = {}) {
  const parts = [];
  if (matiere) parts.push(matiere);
  if (unite)   parts.push(unite);
  if (dimensions) parts.push(`${dimensions} mm`);

  const aspect = [couleur, finition].filter(Boolean).join(' ');
  if (aspect) parts.push(aspect);

  const base = parts.join(' ');
  return marque ? `${base} (${marque})` : base;
}

/**
 * Génère la référence d'une variante (ajoute marque en suffixe)
 * @param {string} matiereRef référence matière de base
 * @param {string} marque
 * @returns {string}
 */
export function generateVarianteRef(matiereRef = '', marque = '') {
  const mar = marque.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
  return `${matiereRef}-${mar || 'VAR'}`;
}
