/**
 * DYNIC ERP — seed-referentiel.js
 * ─────────────────────────────────────────────────────────────────────────────
 * Insère les données de référence dans la table `stock_config` :
 *   unités • matières • couleurs • finitions • marques • conditionnements • catégories
 *
 * Idempotent : ré-exécutable sans créer de doublons (upsert sur type+valeur).
 *
 * Exécution :
 *   node prisma/seed-referentiel.js
 *   ou via npm : npm run seed:referentiel
 * ─────────────────────────────────────────────────────────────────────────────
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// ─── Icônes console ───────────────────────────────────────────────────────────
const ok      = (msg) => console.log(`  ✔  ${msg}`);
const skip    = (msg) => console.log(`  ─  Existe déjà : ${msg}`);
const section = (title) => console.log(`\n── ${title} ${'─'.repeat(Math.max(0, 50 - title.length))}`);

// ─── Données de référence ─────────────────────────────────────────────────────

const REFERENTIELS = [

  // ── 1. UNITÉS ──────────────────────────────────────────────────────────────
  {
    type: 'unite',
    items: [
      { code: 'PCS',    valeur: 'Pièce' },
      { code: 'PLQ',    valeur: 'Plaque' },
      { code: 'BAR',    valeur: 'Barre' },
      { code: 'M',      valeur: 'Mètre' },
      { code: 'M2',     valeur: 'Mètre carré (m²)' },
      { code: 'ML',     valeur: 'Mètre linéaire' },
      { code: 'KG',     valeur: 'Kilogramme (kg)' },
      { code: 'G',      valeur: 'Gramme (g)' },
      { code: 'L',      valeur: 'Litre (L)' },
      { code: 'MLT',    valeur: 'Millilitre (ml)' },
      { code: 'ROUL',   valeur: 'Rouleau' },
      { code: 'BOITE',  valeur: 'Boîte' },
      { code: 'PAL',    valeur: 'Palette' },
      { code: 'PACK',   valeur: 'Pack' },
      { code: 'LOT',    valeur: 'Lot' },
    ],
  },

  // ── 2. MATIÈRES ────────────────────────────────────────────────────────────
  {
    type: 'matiere',
    items: [
      { code: 'ALUCO',   valeur: 'Aluminium composite' },
      { code: 'PVC',     valeur: 'PVC' },
      { code: 'ACRYL',   valeur: 'Acrylique (Plexiglass)' },
      { code: 'MDF',     valeur: 'Bois MDF' },
      { code: 'BOISMAS', valeur: 'Bois massif' },
      { code: 'FER',     valeur: 'Fer' },
      { code: 'INOX',    valeur: 'Inox' },
      { code: 'ALU',     valeur: 'Aluminium' },
      { code: 'VERRE',   valeur: 'Verre' },
      { code: 'LED',     valeur: 'LED' },
      { code: 'VINYL',   valeur: 'Vinyle adhésif' },
      { code: 'CARTON',  valeur: 'Carton' },
      { code: 'PAPIER',  valeur: 'Papier' },
      { code: 'TXTL',    valeur: 'Textile' },
    ],
  },

  // ── 3. COULEURS ────────────────────────────────────────────────────────────
  {
    type: 'couleur',
    items: [
      { code: 'BLC',    valeur: 'Blanc' },
      { code: 'NR',     valeur: 'Noir' },
      { code: 'RGE',    valeur: 'Rouge' },
      { code: 'BLEU',   valeur: 'Bleu' },
      { code: 'VERT',   valeur: 'Vert' },
      { code: 'JN',     valeur: 'Jaune' },
      { code: 'GRIS',   valeur: 'Gris' },
      { code: 'ARG',    valeur: 'Argenté' },
      { code: 'DOR',    valeur: 'Doré' },
      { code: 'TRNSP',  valeur: 'Transparent' },
      { code: 'NRMAT',  valeur: 'Noir mat' },
      { code: 'NRBRL',  valeur: 'Noir brillant' },
      { code: 'BLCCS',  valeur: 'Blanc cassé' },
      { code: 'BEIGE',  valeur: 'Beige' },
    ],
  },

  // ── 4. FINITIONS ───────────────────────────────────────────────────────────
  {
    type: 'finition',
    items: [
      { code: 'MAT',   valeur: 'Mat' },
      { code: 'BRIL',  valeur: 'Brillant' },
      { code: 'SAT',   valeur: 'Satiné' },
      { code: 'BROS',  valeur: 'Brossé' },
      { code: 'TEXT',  valeur: 'Texturé' },
      { code: 'MIR',   valeur: 'Miroir' },
      { code: 'LAQ',   valeur: 'Laqué' },
      { code: 'ANO',   valeur: 'Anodisé' },
      { code: 'GRAN',  valeur: 'Granuleux' },
    ],
  },

  // ── 5. MARQUES ─────────────────────────────────────────────────────────────
  {
    type: 'marque',
    items: [
      { code: 'ALCBST', valeur: 'ALUCOBEST' },
      { code: 'BSTBND', valeur: 'BESTBOND' },
      { code: 'PRMBND', valeur: 'PRIMEBOND' },
      { code: 'DLTBND', valeur: 'DELTABOND' },
      { code: '3M',     valeur: '3M' },
      { code: 'ORACAL', valeur: 'ORACAL' },
      { code: 'LG',     valeur: 'LG' },
      { code: 'SMSNG',  valeur: 'SAMSUNG' },
      { code: 'PHILPS', valeur: 'PHILIPS' },
      { code: 'GENERIC',valeur: 'GENERIC' },
    ],
  },

  // ── 6. CONDITIONNEMENTS ────────────────────────────────────────────────────
  {
    type: 'conditionnement',
    items: [
      { code: 'UNITE', valeur: "À l'unité" },
      { code: 'PARLOT', valeur: 'Par lot' },
      { code: 'PARPAL', valeur: 'Par palette' },
      { code: 'ENROUL', valeur: 'En rouleau' },
      { code: 'ENBOITE',valeur: 'En boîte' },
      { code: 'VRAC',   valeur: 'En vrac' },
    ],
  },

  // ── 7. CATÉGORIES ──────────────────────────────────────────────────────────
  {
    type: 'categorie',
    items: [
      { code: 'MATPREM', valeur: 'Matières premières' },
      { code: 'SIGNAL',  valeur: 'Signalétique' },
      { code: 'IMPRES',  valeur: 'Impression' },
      { code: 'DECOUPE', valeur: 'Découpe laser' },
      { code: 'PRDFIN',  valeur: 'Produits finis' },
      { code: 'LEDECL',  valeur: 'Éclairage LED' },
      { code: 'HABMUR',  valeur: 'Habillage mural' },
      { code: 'MOBL',    valeur: 'Mobilier' },
      { code: 'PACKAG',  valeur: 'Packaging' },
      { code: 'ACCESS',  valeur: 'Accessoires' },
    ],
  },
];

// ─── Fonctions utilitaires ────────────────────────────────────────────────────

const LABELS = {
  unite:          'UNITÉS',
  matiere:        'MATIÈRES',
  couleur:        'COULEURS',
  finition:       'FINITIONS',
  marque:         'MARQUES',
  conditionnement:'CONDITIONNEMENTS',
  categorie:      'CATÉGORIES',
};

async function seedSection({ type, items }) {
  section(LABELS[type] ?? type.toUpperCase());
  let created = 0;
  let skipped = 0;

  for (let i = 0; i < items.length; i++) {
    const { code, valeur } = items[i];

    const result = await prisma.stockConfig.upsert({
      where: {
        type_valeur: { type, valeur },
      },
      update: {},  // ne rien modifier si déjà présent
      create: {
        type,
        code,
        valeur,
        ordre: i + 1,
      },
    });

    // On détecte si c'était une création ou un skip grâce à updatedAt/createdAt
    const wasCreated = result.createdAt.getTime() === result.createdAt.getTime()
      && Date.now() - result.createdAt.getTime() < 5_000;

    if (wasCreated) {
      ok(`${LABELS[type] ? LABELS[type].slice(0, -1) : type} créé·e : ${valeur}`);
      created++;
    } else {
      skip(valeur);
      skipped++;
    }
  }

  console.log(`  → ${created} créé${created > 1 ? 's' : ''}, ${skipped} ignoré${skipped > 1 ? 's' : ''} (déjà présent${skipped > 1 ? 's' : ''})`);
  return { created, skipped };
}

// ─── Main ─────────────────────────────────────────────────────────────────────

async function main() {
  console.log('\n🌱  DYNIC ERP — Seed référentiels stock\n' + '═'.repeat(50));

  let totalCreated = 0;
  let totalSkipped = 0;

  for (const bloc of REFERENTIELS) {
    const { created, skipped } = await seedSection(bloc);
    totalCreated += created;
    totalSkipped += skipped;
  }

  console.log('\n' + '═'.repeat(50));
  console.log(`✅  Terminé : ${totalCreated} entrée${totalCreated > 1 ? 's' : ''} créée${totalCreated > 1 ? 's' : ''}, ${totalSkipped} déjà présente${totalSkipped > 1 ? 's' : ''}\n`);
}

main()
  .catch((e) => {
    console.error('\n❌  Erreur :', e.message ?? e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
