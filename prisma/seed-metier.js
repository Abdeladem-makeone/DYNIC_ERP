/**
 * DYNIC ERP — Seed métier
 * Fournisseurs, prestataires, matières premières, variantes,
 * bons d'achat, stocks, produits composés (BOM)
 *
 * Usage : node prisma/seed-metier.js
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// ─── Helpers ─────────────────────────────────────────────────────────────────

const d = (v) => parseFloat(v);   // force Decimal-compatible number
const dt = (s) => new Date(s);

function ht(ttc, tva = 20) {
  return parseFloat((ttc / (1 + tva / 100)).toFixed(2));
}
function calcLigne(qte, pu, remise = 0, tva = 20) {
  const base = parseFloat((qte * pu * (1 - remise / 100)).toFixed(2));
  return base;
}
function calcTotaux(lignes, tva = 20) {
  const sousTotal = lignes.reduce((s, l) => s + l.total, 0);
  const montantTva = parseFloat((sousTotal * tva / 100).toFixed(2));
  const total = parseFloat((sousTotal + montantTva).toFixed(2));
  return { sousTotal: parseFloat(sousTotal.toFixed(2)), montantTva, total };
}

// ─── Main ─────────────────────────────────────────────────────────────────────

async function main() {
  console.log('\n🌱  DYNIC ERP — Seed métier\n');

  // ═══════════════════════════════════════════════════════════════
  // 1. FOURNISSEURS & PRESTATAIRES
  // ═══════════════════════════════════════════════════════════════
  console.log('→ Fournisseurs & Prestataires…');

  const polyplace = await prisma.fournisseur.upsert({
    where: { code: 'POLY-001' },
    update: {},
    create: {
      code: 'POLY-001',
      nom: 'Polyplace',
      type: 'FOURNISSEUR',
      email: 'contact@polyplace.ma',
      telephone: '0522 34 56 78',
      adresse: 'Zone Industrielle Sidi Bernoussi, Rue 5',
      ville: 'Casablanca',
      pays: 'Maroc',
      ice: '001122334455001',
      notes: 'Fournisseur principal matières publicitaires : PVC expansé, aluminium composite, vinyle adhésif, bâches',
    },
  });

  const medcarton = await prisma.fournisseur.upsert({
    where: { code: 'MEDC-001' },
    update: {},
    create: {
      code: 'MEDC-001',
      nom: 'MedCarton',
      type: 'FOURNISSEUR',
      email: 'vente@medcarton.ma',
      telephone: '0522 56 78 90',
      adresse: 'Zone Industrielle Ain Sebaâ, Lot 14',
      ville: 'Casablanca',
      pays: 'Maroc',
      ice: '002233445566002',
      notes: 'Spécialiste emballage industriel : carton ondulé, carton plat, film bulle, mousse protection',
    },
  });

  const abbadibois = await prisma.fournisseur.upsert({
    where: { code: 'ABBA-001' },
    update: {},
    create: {
      code: 'ABBA-001',
      nom: 'AbbadiBois',
      type: 'FOURNISSEUR',
      email: 'info@abbadibois.ma',
      telephone: '0537 22 44 66',
      adresse: 'Route de Fès, km 12, Zone Artisanale',
      ville: 'Salé',
      pays: 'Maroc',
      ice: '003344556677003',
      notes: 'Négoce bois et panneaux dérivés : MDF, contreplaqué bouleau, OSB, pin massif',
    },
  });

  const chtouki = await prisma.fournisseur.upsert({
    where: { code: 'PRES-CHTO' },
    update: {},
    create: {
      code: 'PRES-CHTO',
      nom: 'Othmane Chtouki',
      type: 'PRESTATAIRE',
      email: 'o.chtouki@gmail.com',
      telephone: '0661 23 45 67',
      ville: 'Casablanca',
      pays: 'Maroc',
      notes: 'Découpe CNC bois, PVC, aluminium composite — Atelier Sidi Bernoussi. Délai 48h, précision ±0.1mm',
    },
  });

  const barhoumi = await prisma.fournisseur.upsert({
    where: { code: 'PRES-BARH' },
    update: {},
    create: {
      code: 'PRES-BARH',
      nom: 'Mourad Barhoumi',
      type: 'PRESTATAIRE',
      email: 'mourad.barhoumi@gmail.com',
      telephone: '0672 34 56 78',
      ville: 'Casablanca',
      pays: 'Maroc',
      notes: 'Ferronnerie, soudure TIG/MIG, structures métalliques, cadres et supports enseignes',
    },
  });

  const wejdi = await prisma.fournisseur.upsert({
    where: { code: 'PRES-WEJD' },
    update: {},
    create: {
      code: 'PRES-WEJD',
      nom: 'Abderrahme Wejdi',
      type: 'PRESTATAIRE',
      email: 'a.wejdi@gmail.com',
      telephone: '0655 44 33 22',
      ville: 'Casablanca',
      pays: 'Maroc',
      notes: 'Pose et installation : enseignes, mobilier commercial, cloisons, présentoirs. Disponible 7j/7',
    },
  });

  console.log('  ✔ Polyplace, MedCarton, AbbadiBois, Chtouki, Barhoumi, Wejdi');

  // ═══════════════════════════════════════════════════════════════
  // 2. MATIÈRES PREMIÈRES
  // ═══════════════════════════════════════════════════════════════
  console.log('→ Matières premières…');

  // ── Polyplace ─────────────────────────────────────────────────

  const pvcBlanc3 = await prisma.matierePremiere.upsert({
    where: { reference: 'MAT-PVC3-BLA' },
    update: {},
    create: {
      reference: 'MAT-PVC3-BLA',
      designation: 'Plaque PVC expansé 3mm blanc',
      matiere: 'PVC',
      unite: 'plaque',
      dimensions: '2050x3050x3',
      couleur: 'Blanc',
      finition: 'Mat',
      prixAchat: 85.00,
      tva: 20,
      notes: 'Format standard 2050x3050mm — stockage à plat, palettes de 25 plaques',
    },
  });

  const pvcBlanc5 = await prisma.matierePremiere.upsert({
    where: { reference: 'MAT-PVC5-BLA' },
    update: {},
    create: {
      reference: 'MAT-PVC5-BLA',
      designation: 'Plaque PVC expansé 5mm blanc',
      matiere: 'PVC',
      unite: 'plaque',
      dimensions: '2050x3050x5',
      couleur: 'Blanc',
      finition: 'Mat',
      prixAchat: 130.00,
      tva: 20,
      notes: 'Rigide — idéal pour supports enseignes intérieures et présentoirs',
    },
  });

  const aluco3 = await prisma.matierePremiere.upsert({
    where: { reference: 'MAT-ALUCO3' },
    update: {},
    create: {
      reference: 'MAT-ALUCO3',
      designation: 'Plaque aluminium composite 3mm',
      matiere: 'Aluminium composite',
      unite: 'plaque',
      dimensions: '1500x3050x3',
      couleur: 'Argent brossé',
      finition: 'Brossé',
      prixAchat: 280.00,
      tva: 20,
      notes: 'Face alu + âme PE — résistance UV, idéal extérieur. Ref Dibond équivalent',
    },
  });

  const vinyleBri = await prisma.matierePremiere.upsert({
    where: { reference: 'MAT-VIN-BRI' },
    update: {},
    create: {
      reference: 'MAT-VIN-BRI',
      designation: 'Vinyle adhésif brillant',
      matiere: 'Vinyle',
      unite: 'm²',
      dimensions: 'Rouleau 1.37m x 50m',
      couleur: 'Transparent (imprimable)',
      finition: 'Brillant',
      conditionnement: 'Rouleau',
      prixAchat: 18.50,
      tva: 20,
      notes: 'Compatible traceurs solvant et UV — durée vie 5 ans extérieur',
    },
  });

  const bachePvc = await prisma.matierePremiere.upsert({
    where: { reference: 'MAT-BACH-440' },
    update: {},
    create: {
      reference: 'MAT-BACH-440',
      designation: 'Bâche PVC 440g/m²',
      matiere: 'PVC',
      unite: 'm²',
      dimensions: 'Rouleau 3.20m x 50m',
      couleur: 'Blanc',
      finition: 'Lustré',
      conditionnement: 'Rouleau',
      prixAchat: 22.00,
      tva: 20,
      notes: 'Impression directe UV ou solvant — idéal bâches publicitaires, banderoles',
    },
  });

  // ── MedCarton ─────────────────────────────────────────────────

  const cartonDC = await prisma.matierePremiere.upsert({
    where: { reference: 'MAT-CART-DC' },
    update: {},
    create: {
      reference: 'MAT-CART-DC',
      designation: 'Carton ondulé double cannelure BC',
      matiere: 'Carton',
      unite: 'm²',
      dimensions: 'Format 1200x2400 ou découpe sur mesure',
      conditionnement: 'Palette',
      prixAchat: 12.50,
      tva: 20,
      notes: 'Double cannelure BC 5mm — résistance compression 800N — idéal emballage produits lourds',
    },
  });

  const cartonPlat = await prisma.matierePremiere.upsert({
    where: { reference: 'MAT-CART-PLT' },
    update: {},
    create: {
      reference: 'MAT-CART-PLT',
      designation: 'Carton plat 350g/m² kraft',
      matiere: 'Carton',
      unite: 'feuille',
      dimensions: '700x1000mm',
      conditionnement: 'Palette',
      prixAchat: 3.20,
      tva: 20,
      notes: 'Kraft 350g — découpe et rainage facile — boîtes pliantes, étuis',
    },
  });

  const filmBulle = await prisma.matierePremiere.upsert({
    where: { reference: 'MAT-FIL-BUL' },
    update: {},
    create: {
      reference: 'MAT-FIL-BUL',
      designation: 'Film bulle protection 50cm',
      matiere: 'Plastique',
      unite: 'm',
      dimensions: 'Rouleau 500mm x 100m',
      conditionnement: 'Rouleau',
      prixAchat: 2.80,
      tva: 20,
      notes: 'Bulles 10mm — protection chocs — largeur 500mm',
    },
  });

  const moussePe = await prisma.matierePremiere.upsert({
    where: { reference: 'MAT-MOUS-30' },
    update: {},
    create: {
      reference: 'MAT-MOUS-30',
      designation: 'Mousse polyéthylène 30mm',
      matiere: 'Mousse PE',
      unite: 'plaque',
      dimensions: '1000x2000x30',
      couleur: 'Blanc',
      finition: 'Lisse',
      prixAchat: 45.00,
      tva: 20,
      notes: 'Densité 25kg/m³ — calage et protection intérieur caisse',
    },
  });

  // ── AbbadiBois ─────────────────────────────────────────────────

  const mdf18 = await prisma.matierePremiere.upsert({
    where: { reference: 'MAT-MDF18' },
    update: {},
    create: {
      reference: 'MAT-MDF18',
      designation: 'Panneau MDF 18mm',
      matiere: 'MDF',
      unite: 'plaque',
      dimensions: '2440x1220x18',
      finition: 'Brut',
      prixAchat: 95.00,
      tva: 20,
      notes: 'MDF standard E1 — planéité parfaite, idéal découpe CNC. Palette 50 plaques',
    },
  });

  const mdf25 = await prisma.matierePremiere.upsert({
    where: { reference: 'MAT-MDF25' },
    update: {},
    create: {
      reference: 'MAT-MDF25',
      designation: 'Panneau MDF 25mm',
      matiere: 'MDF',
      unite: 'plaque',
      dimensions: '2440x1220x25',
      finition: 'Brut',
      prixAchat: 130.00,
      tva: 20,
      notes: 'MDF épais E1 — structure présentoirs et meubles',
    },
  });

  const cpBouleau = await prisma.matierePremiere.upsert({
    where: { reference: 'MAT-CPBOU15' },
    update: {},
    create: {
      reference: 'MAT-CPBOU15',
      designation: 'Contreplaqué bouleau 15mm BB/BB',
      matiere: 'Contreplaqué',
      unite: 'plaque',
      dimensions: '2500x1250x15',
      finition: 'Poncé',
      prixAchat: 185.00,
      tva: 20,
      notes: 'Qualité finition BB/BB — deux faces poncées, idéal visibles. Bouleau finlandais',
    },
  });

  const osb18 = await prisma.matierePremiere.upsert({
    where: { reference: 'MAT-OSB18' },
    update: {},
    create: {
      reference: 'MAT-OSB18',
      designation: 'Panneau OSB 3 18mm',
      matiere: 'OSB',
      unite: 'plaque',
      dimensions: '2500x1250x18',
      finition: 'Brut',
      prixAchat: 72.00,
      tva: 20,
      notes: 'OSB 3 — usage humide admissible — structure, fond de caisse',
    },
  });

  const pinMassif = await prisma.matierePremiere.upsert({
    where: { reference: 'MAT-PINM50' },
    update: {},
    create: {
      reference: 'MAT-PINM50',
      designation: 'Pin massif brut 50x100mm',
      matiere: 'Pin',
      unite: 'ml',
      dimensions: '50x100x4000',
      finition: 'Brut',
      prixAchat: 18.00,
      tva: 20,
      notes: 'Pin maritime séché — section 50x100, barre de 4 mètres — structure et ossature',
    },
  });

  console.log('  ✔ 14 matières premières créées');

  // ═══════════════════════════════════════════════════════════════
  // 3. VARIANTES (lien matière ↔ fournisseur)
  // ═══════════════════════════════════════════════════════════════
  console.log('→ Variantes (fournisseurs liés)…');

  const vPvc3Poly = await prisma.matiereVariante.upsert({
    where: { reference: 'VAR-PVC3-POLY' },
    update: {},
    create: {
      reference: 'VAR-PVC3-POLY',
      matiereId: pvcBlanc3.id,
      fournisseurId: polyplace.id,
      marque: 'Simopor',
      prixAchat: 85.00,
      notes: 'Référence Polyplace : SIM-PVC3B — livraison 3 jours ouvrés',
    },
  });

  const vPvc5Poly = await prisma.matiereVariante.upsert({
    where: { reference: 'VAR-PVC5-POLY' },
    update: {},
    create: {
      reference: 'VAR-PVC5-POLY',
      matiereId: pvcBlanc5.id,
      fournisseurId: polyplace.id,
      marque: 'Simopor',
      prixAchat: 130.00,
      notes: 'Référence Polyplace : SIM-PVC5B — palettes de 20 plaques',
    },
  });

  const vAlucoPoly = await prisma.matiereVariante.upsert({
    where: { reference: 'VAR-ALUCO-POLY' },
    update: {},
    create: {
      reference: 'VAR-ALUCO-POLY',
      matiereId: aluco3.id,
      fournisseurId: polyplace.id,
      marque: 'Alubond',
      prixAchat: 280.00,
      notes: 'Alubond 3mm — certifié feu B1 — disponible en 10 coloris standards',
    },
  });

  const vVinylePoly = await prisma.matiereVariante.upsert({
    where: { reference: 'VAR-VIN-POLY' },
    update: {},
    create: {
      reference: 'VAR-VIN-POLY',
      matiereId: vinyleBri.id,
      fournisseurId: polyplace.id,
      marque: 'Avery Dennison',
      prixAchat: 18.50,
      notes: 'Avery DOL 1460 — repositionnable 6 mois — largeur 1.37m',
    },
  });

  const vBachePoly = await prisma.matiereVariante.upsert({
    where: { reference: 'VAR-BACH-POLY' },
    update: {},
    create: {
      reference: 'VAR-BACH-POLY',
      matiereId: bachePvc.id,
      fournisseurId: polyplace.id,
      marque: 'Sioen',
      prixAchat: 22.00,
      notes: 'Sioen Sefar 440g — garantie 4 ans extérieur',
    },
  });

  const vCartDCMed = await prisma.matiereVariante.upsert({
    where: { reference: 'VAR-CARTDC-MED' },
    update: {},
    create: {
      reference: 'VAR-CARTDC-MED',
      matiereId: cartonDC.id,
      fournisseurId: medcarton.id,
      marque: 'MedCarton',
      prixAchat: 12.50,
      notes: 'Production locale — livraison sur palette, délai 2 jours',
    },
  });

  const vCartPltMed = await prisma.matiereVariante.upsert({
    where: { reference: 'VAR-CARTPLT-MED' },
    update: {},
    create: {
      reference: 'VAR-CARTPLT-MED',
      matiereId: cartonPlat.id,
      fournisseurId: medcarton.id,
      marque: 'MedCarton',
      prixAchat: 3.20,
      notes: 'Kraft naturel — imprimable offset',
    },
  });

  const vFilBulMed = await prisma.matiereVariante.upsert({
    where: { reference: 'VAR-FILBUL-MED' },
    update: {},
    create: {
      reference: 'VAR-FILBUL-MED',
      matiereId: filmBulle.id,
      fournisseurId: medcarton.id,
      marque: 'MedCarton',
      prixAchat: 2.80,
      notes: 'Rouleau 100m — emballage individuel pièces fragiles',
    },
  });

  const vMousseMed = await prisma.matiereVariante.upsert({
    where: { reference: 'VAR-MOUS-MED' },
    update: {},
    create: {
      reference: 'VAR-MOUS-MED',
      matiereId: moussePe.id,
      fournisseurId: medcarton.id,
      marque: 'Foamcraft',
      prixAchat: 45.00,
      notes: 'Découpe sur mesure disponible — MOQ 10 plaques',
    },
  });

  const vMdf18Abba = await prisma.matiereVariante.upsert({
    where: { reference: 'VAR-MDF18-ABBA' },
    update: {},
    create: {
      reference: 'VAR-MDF18-ABBA',
      matiereId: mdf18.id,
      fournisseurId: abbadibois.id,
      marque: 'Egger',
      prixAchat: 95.00,
      notes: 'Egger MDF E1 2440x1220 — stock permanent chez AbbadiBois',
    },
  });

  const vMdf25Abba = await prisma.matiereVariante.upsert({
    where: { reference: 'VAR-MDF25-ABBA' },
    update: {},
    create: {
      reference: 'VAR-MDF25-ABBA',
      matiereId: mdf25.id,
      fournisseurId: abbadibois.id,
      marque: 'Egger',
      prixAchat: 130.00,
      notes: 'Sur commande — délai 1 semaine pour quantités >20 plaques',
    },
  });

  const vCpBouAbba = await prisma.matiereVariante.upsert({
    where: { reference: 'VAR-CPBOU-ABBA' },
    update: {},
    create: {
      reference: 'VAR-CPBOU-ABBA',
      matiereId: cpBouleau.id,
      fournisseurId: abbadibois.id,
      marque: 'UPM Plywood',
      prixAchat: 185.00,
      notes: 'Bouleau finlandais WISA — certifié FSC',
    },
  });

  const vOsbAbba = await prisma.matiereVariante.upsert({
    where: { reference: 'VAR-OSB18-ABBA' },
    update: {},
    create: {
      reference: 'VAR-OSB18-ABBA',
      matiereId: osb18.id,
      fournisseurId: abbadibois.id,
      marque: 'Kronospan',
      prixAchat: 72.00,
      notes: 'OSB 3 Kronospan — usage extérieur humide',
    },
  });

  const vPinAbba = await prisma.matiereVariante.upsert({
    where: { reference: 'VAR-PINM-ABBA' },
    update: {},
    create: {
      reference: 'VAR-PINM-ABBA',
      matiereId: pinMassif.id,
      fournisseurId: abbadibois.id,
      marque: 'AbbadiBois',
      prixAchat: 18.00,
      notes: 'Pin maritime marocain — séchage étuve 12% HR — sur commande',
    },
  });

  console.log('  ✔ 14 variantes créées');

  // ═══════════════════════════════════════════════════════════════
  // 4. BONS D'ACHAT — Polyplace
  // ═══════════════════════════════════════════════════════════════
  console.log('→ Bons d\'achat — Polyplace…');

  const lignesBC_POLY_001 = [
    { matiere: pvcBlanc3, variante: vPvc3Poly, qte: 30, pu: 85, label: 'Plaque PVC expansé 3mm blanc 2050x3050' },
    { matiere: pvcBlanc5, variante: vPvc5Poly, qte: 20, pu: 130, label: 'Plaque PVC expansé 5mm blanc 2050x3050' },
    { matiere: aluco3,    variante: vAlucoPoly, qte: 15, pu: 280, label: 'Plaque aluminium composite 3mm Alubond' },
  ];
  const totalsPolyBC1 = calcTotaux(lignesBC_POLY_001.map(l => ({ total: calcLigne(l.qte, l.pu) })));

  const bcPoly1 = await prisma.achat.upsert({
    where: { numero: 'BC-POLY-2026-001' },
    update: {},
    create: {
      numero: 'BC-POLY-2026-001',
      fournisseur: 'Polyplace',
      fournisseurId: polyplace.id,
      objet: 'Matières publicitaires — PVC et alu composite',
      statut: 'RECU',
      date: dt('2026-01-15'),
      livraison: dt('2026-01-20'),
      notes: 'Livraison conforme. Contrôle qualité OK. Stocké en entrepôt A.',
      sousTotal: totalsPolyBC1.sousTotal,
      montantTva: totalsPolyBC1.montantTva,
      total: totalsPolyBC1.total,
      lignes: {
        create: lignesBC_POLY_001.map((l, i) => ({
          ordre: i + 1,
          designation: l.label,
          matiereId: l.matiere.id,
          varianteId: l.variante.id,
          quantite: l.qte,
          prixUnitaire: l.pu,
          tva: 20,
          remise: 0,
          total: calcLigne(l.qte, l.pu),
          stockMaj: true,
        })),
      },
    },
  });

  const lignesBC_POLY_002 = [
    { matiere: vinyleBri, variante: vVinylePoly, qte: 100, pu: 18.50, label: 'Vinyle adhésif brillant Avery DOL 1460 — m²' },
    { matiere: bachePvc, variante: vBachePoly,   qte: 200, pu: 22.00, label: 'Bâche PVC 440g/m² Sioen — m²' },
  ];
  const totalsPolyBC2 = calcTotaux(lignesBC_POLY_002.map(l => ({ total: calcLigne(l.qte, l.pu) })));

  await prisma.achat.upsert({
    where: { numero: 'BC-POLY-2026-002' },
    update: {},
    create: {
      numero: 'BC-POLY-2026-002',
      fournisseur: 'Polyplace',
      fournisseurId: polyplace.id,
      objet: 'Consommables impression — vinyle et bâche',
      statut: 'COMMANDE',
      date: dt('2026-03-01'),
      livraison: dt('2026-03-10'),
      notes: 'Commande passée par email. Confirmation reçue le 01/03.',
      sousTotal: totalsPolyBC2.sousTotal,
      montantTva: totalsPolyBC2.montantTva,
      total: totalsPolyBC2.total,
      lignes: {
        create: lignesBC_POLY_002.map((l, i) => ({
          ordre: i + 1,
          designation: l.label,
          matiereId: l.matiere.id,
          varianteId: l.variante.id,
          quantite: l.qte,
          prixUnitaire: l.pu,
          tva: 20,
          remise: 0,
          total: calcLigne(l.qte, l.pu),
          stockMaj: false,
        })),
      },
    },
  });

  // ─ Stock pour BC-POLY-001 (RECU) ──────────────────────────────
  for (const l of lignesBC_POLY_001) {
    const existing = await prisma.stockMatiere.findFirst({
      where: { matiereId: l.matiere.id, emplacement: 'Principal' },
    });
    if (!existing) {
      const sm = await prisma.stockMatiere.create({
        data: { matiereId: l.matiere.id, quantite: l.qte, emplacement: 'Principal' },
      });
      await prisma.mouvementMatiere.create({
        data: {
          stockId: sm.id, type: 'ENTREE', quantite: l.qte,
          motif: 'Réception BC-POLY-2026-001', reference: 'BC-POLY-2026-001',
          prix: l.pu, date: dt('2026-01-20'),
        },
      });
    }
  }

  console.log('  ✔ BC-POLY-2026-001 (RECU) + BC-POLY-2026-002 (COMMANDE)');

  // ═══════════════════════════════════════════════════════════════
  // 5. BONS D'ACHAT — MedCarton
  // ═══════════════════════════════════════════════════════════════
  console.log('→ Bons d\'achat — MedCarton…');

  const lignesBC_MEDC_001 = [
    { matiere: cartonDC,   variante: vCartDCMed,  qte: 500, pu: 12.50, label: 'Carton ondulé double cannelure BC — m²' },
    { matiere: cartonPlat, variante: vCartPltMed,  qte: 300, pu: 3.20,  label: 'Carton plat 350g kraft — feuille 700x1000' },
    { matiere: moussePe,   variante: vMousseMed,   qte: 40,  pu: 45.00, label: 'Mousse PE 30mm 1000x2000 — plaque' },
  ];
  const totalsMedBC1 = calcTotaux(lignesBC_MEDC_001.map(l => ({ total: calcLigne(l.qte, l.pu) })));

  await prisma.achat.upsert({
    where: { numero: 'BC-MEDC-2026-001' },
    update: {},
    create: {
      numero: 'BC-MEDC-2026-001',
      fournisseur: 'MedCarton',
      fournisseurId: medcarton.id,
      objet: 'Stock emballage Q1 2026',
      statut: 'RECU',
      date: dt('2026-01-08'),
      livraison: dt('2026-01-10'),
      notes: 'Livraison sur 2 palettes. Tout conforme. Stocké zone B.',
      sousTotal: totalsMedBC1.sousTotal,
      montantTva: totalsMedBC1.montantTva,
      total: totalsMedBC1.total,
      lignes: {
        create: lignesBC_MEDC_001.map((l, i) => ({
          ordre: i + 1,
          designation: l.label,
          matiereId: l.matiere.id,
          varianteId: l.variante.id,
          quantite: l.qte,
          prixUnitaire: l.pu,
          tva: 20,
          remise: 0,
          total: calcLigne(l.qte, l.pu),
          stockMaj: true,
        })),
      },
    },
  });

  const lignesBC_MEDC_002 = [
    { matiere: filmBulle, variante: vFilBulMed, qte: 50, pu: 2.80, label: 'Film bulle 500mm x 100m — rouleau' },
  ];
  const totalsMedBC2 = calcTotaux(lignesBC_MEDC_002.map(l => ({ total: calcLigne(l.qte, l.pu) })));

  await prisma.achat.upsert({
    where: { numero: 'BC-MEDC-2026-002' },
    update: {},
    create: {
      numero: 'BC-MEDC-2026-002',
      fournisseur: 'MedCarton',
      fournisseurId: medcarton.id,
      objet: 'Réappro film bulle',
      statut: 'COMMANDE',
      date: dt('2026-03-20'),
      livraison: dt('2026-03-25'),
      notes: 'Commande urgente — stock film bulle critique.',
      sousTotal: totalsMedBC2.sousTotal,
      montantTva: totalsMedBC2.montantTva,
      total: totalsMedBC2.total,
      lignes: {
        create: lignesBC_MEDC_002.map((l, i) => ({
          ordre: i + 1,
          designation: l.label,
          matiereId: l.matiere.id,
          varianteId: l.variante.id,
          quantite: l.qte,
          prixUnitaire: l.pu,
          tva: 20,
          remise: 0,
          total: calcLigne(l.qte, l.pu),
          stockMaj: false,
        })),
      },
    },
  });

  // ─ Stock MEDC-001 ─
  for (const l of lignesBC_MEDC_001) {
    const existing = await prisma.stockMatiere.findFirst({
      where: { matiereId: l.matiere.id, emplacement: 'Principal' },
    });
    if (!existing) {
      const sm = await prisma.stockMatiere.create({
        data: { matiereId: l.matiere.id, quantite: l.qte, emplacement: 'Principal' },
      });
      await prisma.mouvementMatiere.create({
        data: {
          stockId: sm.id, type: 'ENTREE', quantite: l.qte,
          motif: 'Réception BC-MEDC-2026-001', reference: 'BC-MEDC-2026-001',
          prix: l.pu, date: dt('2026-01-10'),
        },
      });
    }
  }

  console.log('  ✔ BC-MEDC-2026-001 (RECU) + BC-MEDC-2026-002 (COMMANDE)');

  // ═══════════════════════════════════════════════════════════════
  // 6. BONS D'ACHAT — AbbadiBois
  // ═══════════════════════════════════════════════════════════════
  console.log('→ Bons d\'achat — AbbadiBois…');

  const lignesBC_ABBA_001 = [
    { matiere: mdf18,    variante: vMdf18Abba,  qte: 50, pu: 95,  label: 'Panneau MDF 18mm Egger 2440x1220' },
    { matiere: mdf25,    variante: vMdf25Abba,  qte: 20, pu: 130, label: 'Panneau MDF 25mm Egger 2440x1220' },
    { matiere: cpBouleau, variante: vCpBouAbba, qte: 15, pu: 185, label: 'Contreplaqué bouleau 15mm BB/BB 2500x1250' },
  ];
  const totalsAbbaBC1 = calcTotaux(lignesBC_ABBA_001.map(l => ({ total: calcLigne(l.qte, l.pu) })));

  await prisma.achat.upsert({
    where: { numero: 'BC-ABBA-2026-001' },
    update: {},
    create: {
      numero: 'BC-ABBA-2026-001',
      fournisseur: 'AbbadiBois',
      fournisseurId: abbadibois.id,
      objet: 'Panneaux bois Q1 2026 — MDF et contreplaqué',
      statut: 'RECU',
      date: dt('2026-01-12'),
      livraison: dt('2026-01-16'),
      notes: 'Transport camion AbbadiBois. Déchargement dock C. Contrôle humidité OK (<8%).',
      sousTotal: totalsAbbaBC1.sousTotal,
      montantTva: totalsAbbaBC1.montantTva,
      total: totalsAbbaBC1.total,
      lignes: {
        create: lignesBC_ABBA_001.map((l, i) => ({
          ordre: i + 1,
          designation: l.label,
          matiereId: l.matiere.id,
          varianteId: l.variante.id,
          quantite: l.qte,
          prixUnitaire: l.pu,
          tva: 20,
          remise: 0,
          total: calcLigne(l.qte, l.pu),
          stockMaj: true,
        })),
      },
    },
  });

  const lignesBC_ABBA_002 = [
    { matiere: osb18,     variante: vOsbAbba,  qte: 30, pu: 72,  label: 'Panneau OSB 3 18mm Kronospan 2500x1250' },
    { matiere: pinMassif, variante: vPinAbba,  qte: 80, pu: 18,  label: 'Pin massif brut 50x100x4000mm — barre' },
  ];
  const totalsAbbaBC2 = calcTotaux(lignesBC_ABBA_002.map(l => ({ total: calcLigne(l.qte, l.pu) })));

  const bcAbba2 = await prisma.achat.upsert({
    where: { numero: 'BC-ABBA-2026-002' },
    update: {},
    create: {
      numero: 'BC-ABBA-2026-002',
      fournisseur: 'AbbadiBois',
      fournisseurId: abbadibois.id,
      objet: 'OSB et pin massif — livraison partielle',
      statut: 'PARTIELLEMENT_RECU',
      date: dt('2026-02-20'),
      livraison: dt('2026-02-28'),
      notes: 'OSB reçu complet (30 plaques). Pin reçu partiellement : 50/80 barres livrées, 30 barres attendues.',
      sousTotal: totalsAbbaBC2.sousTotal,
      montantTva: totalsAbbaBC2.montantTva,
      total: totalsAbbaBC2.total,
      lignes: {
        create: lignesBC_ABBA_002.map((l, i) => ({
          ordre: i + 1,
          designation: l.label,
          matiereId: l.matiere.id,
          varianteId: l.variante.id,
          quantite: l.qte,
          prixUnitaire: l.pu,
          tva: 20,
          remise: 0,
          total: calcLigne(l.qte, l.pu),
          stockMaj: i === 0, // OSB reçu, pin partiel
        })),
      },
    },
  });

  // ─ Stock ABBA-001 ─
  for (const l of lignesBC_ABBA_001) {
    const existing = await prisma.stockMatiere.findFirst({
      where: { matiereId: l.matiere.id, emplacement: 'Principal' },
    });
    if (!existing) {
      const sm = await prisma.stockMatiere.create({
        data: { matiereId: l.matiere.id, quantite: l.qte, emplacement: 'Principal' },
      });
      await prisma.mouvementMatiere.create({
        data: {
          stockId: sm.id, type: 'ENTREE', quantite: l.qte,
          motif: 'Réception BC-ABBA-2026-001', reference: 'BC-ABBA-2026-001',
          prix: l.pu, date: dt('2026-01-16'),
        },
      });
    }
  }

  // ─ Stock OSB (reçu dans ABBA-002) ─
  {
    const existing = await prisma.stockMatiere.findFirst({
      where: { matiereId: osb18.id, emplacement: 'Principal' },
    });
    if (!existing) {
      const sm = await prisma.stockMatiere.create({
        data: { matiereId: osb18.id, quantite: 30, emplacement: 'Principal' },
      });
      await prisma.mouvementMatiere.create({
        data: {
          stockId: sm.id, type: 'ENTREE', quantite: 30,
          motif: 'Réception partielle BC-ABBA-2026-002', reference: 'BC-ABBA-2026-002',
          prix: 72, date: dt('2026-02-28'),
        },
      });
    }
  }
  // ─ Stock Pin partiel ─
  {
    const existing = await prisma.stockMatiere.findFirst({
      where: { matiereId: pinMassif.id, emplacement: 'Principal' },
    });
    if (!existing) {
      const sm = await prisma.stockMatiere.create({
        data: { matiereId: pinMassif.id, quantite: 50, emplacement: 'Principal' },
      });
      await prisma.mouvementMatiere.create({
        data: {
          stockId: sm.id, type: 'ENTREE', quantite: 50,
          motif: 'Réception partielle BC-ABBA-2026-002 (50/80)', reference: 'BC-ABBA-2026-002',
          prix: 18, date: dt('2026-02-28'),
        },
      });
    }
  }

  console.log('  ✔ BC-ABBA-2026-001 (RECU) + BC-ABBA-2026-002 (PARTIELLEMENT_RECU)');

  // ═══════════════════════════════════════════════════════════════
  // 7. PRODUITS COMPOSÉS + BOM
  // ═══════════════════════════════════════════════════════════════
  console.log('→ Produits composés (BOM)…');

  // ── 7a. Enseigne caisson aluminium ────────────────────────────
  const enseigneCaisson = await prisma.produit.upsert({
    where: { reference: 'PROD-ENS-CAIS' },
    update: {},
    create: {
      reference: 'PROD-ENS-CAIS',
      nom: 'Enseigne Caisson Aluminium 1m²',
      description: 'Caisson lumineux face alu composite + lettrage vinyle — format standard 1000x600mm. Idéal devantures commerciales.',
      type: 'COMPOSE',
      categorie: 'Enseignes',
      unite: 'pcs',
      prix: 1850.00,
      cout: 680.00,
      tva: 20,
      stockMin: 0,
      vendable: true,
      achatable: false,
    },
  });

  // BOM enseigne caisson
  const bomEnseigneItems = [
    { matiereId: aluco3.id,    varianteId: vAlucoPoly.id, quantite: 0.5,  unite: 'plaque', notes: 'Face avant alu composite 3mm — demi-plaque' },
    { matiereId: pvcBlanc5.id, varianteId: vPvc5Poly.id,  quantite: 0.3,  unite: 'plaque', notes: 'Caisson lateral PVC 5mm' },
    { matiereId: vinyleBri.id, varianteId: vVinylePoly.id, quantite: 1.2, unite: 'm²',     notes: 'Vinyle impression + protection' },
  ];
  for (const item of bomEnseigneItems) {
    const exists = await prisma.produitComposition.findFirst({
      where: { produitId: enseigneCaisson.id, matiereId: item.matiereId },
    });
    if (!exists) {
      await prisma.produitComposition.create({ data: { produitId: enseigneCaisson.id, ...item } });
    }
  }

  // ── 7b. Présentoir bois MDF 3 niveaux ────────────────────────
  const presentoirMDF = await prisma.produit.upsert({
    where: { reference: 'PROD-PRE-MDF3' },
    update: {},
    create: {
      reference: 'PROD-PRE-MDF3',
      nom: 'Présentoir MDF 3 niveaux',
      description: 'Présentoir comptoir 3 étagères en MDF laqué blanc — dimensions 400x300x700mm. Structure renforcée 25mm, étagères 18mm.',
      type: 'COMPOSE',
      categorie: 'Mobilier commercial',
      unite: 'pcs',
      prix: 980.00,
      cout: 320.00,
      tva: 20,
      stockMin: 2,
      vendable: true,
      achatable: false,
    },
  });

  const bomPresenItems = [
    { matiereId: mdf18.id, varianteId: vMdf18Abba.id, quantite: 0.8, unite: 'plaque', notes: 'Étagères et fond — MDF 18mm' },
    { matiereId: mdf25.id, varianteId: vMdf25Abba.id, quantite: 0.3, unite: 'plaque', notes: 'Pieds et structure — MDF 25mm' },
  ];
  for (const item of bomPresenItems) {
    const exists = await prisma.produitComposition.findFirst({
      where: { produitId: presentoirMDF.id, matiereId: item.matiereId },
    });
    if (!exists) {
      await prisma.produitComposition.create({ data: { produitId: presentoirMDF.id, ...item } });
    }
  }

  // ── 7c. Caisse d'emballage personnalisée ─────────────────────
  const caisseEmb = await prisma.produit.upsert({
    where: { reference: 'PROD-CAIS-EMB' },
    update: {},
    create: {
      reference: 'PROD-CAIS-EMB',
      nom: 'Caisse emballage personnalisée 40x30x30',
      description: 'Caisse carton renforcée double cannelure 40x30x30cm avec calage mousse intérieur. Impression logo possible.',
      type: 'COMPOSE',
      categorie: 'Emballage',
      unite: 'pcs',
      prix: 85.00,
      cout: 28.00,
      tva: 20,
      stockMin: 20,
      vendable: true,
      achatable: false,
    },
  });

  const bomCaisseItems = [
    { matiereId: cartonDC.id,   varianteId: vCartDCMed.id,  quantite: 0.6, unite: 'm²',    notes: 'Corps caisse carton double cannelure' },
    { matiereId: cartonPlat.id, varianteId: vCartPltMed.id, quantite: 0.2, unite: 'feuille', notes: 'Séparateur interne kraft 350g' },
    { matiereId: moussePe.id,   varianteId: vMousseMed.id,  quantite: 0.08, unite: 'plaque', notes: 'Calage mousse 30mm — 2 pièces' },
  ];
  for (const item of bomCaisseItems) {
    const exists = await prisma.produitComposition.findFirst({
      where: { produitId: caisseEmb.id, matiereId: item.matiereId },
    });
    if (!exists) {
      await prisma.produitComposition.create({ data: { produitId: caisseEmb.id, ...item } });
    }
  }

  // ── 7d. Stand exposition modulaire ────────────────────────────
  const standExpo = await prisma.produit.upsert({
    where: { reference: 'PROD-STD-EXP' },
    update: {},
    create: {
      reference: 'PROD-STD-EXP',
      nom: 'Stand d\'exposition modulaire 2m²',
      description: 'Stand modulaire salon/expo — structure MDF, panneaux PVC habillés vinyle imprimé. Surface 2m², montage 30min sans outil.',
      type: 'COMPOSE',
      categorie: 'Stands & Mobilier',
      unite: 'pcs',
      prix: 4500.00,
      cout: 1450.00,
      tva: 20,
      stockMin: 0,
      vendable: true,
      achatable: false,
    },
  });

  const bomStandItems = [
    { matiereId: mdf18.id,    varianteId: vMdf18Abba.id,  quantite: 3.0, unite: 'plaque', notes: 'Structure et cloisons MDF 18mm' },
    { matiereId: pvcBlanc3.id, varianteId: vPvc3Poly.id,  quantite: 2.0, unite: 'plaque', notes: 'Panneaux habillage PVC 3mm' },
    { matiereId: vinyleBri.id, varianteId: vVinylePoly.id, quantite: 6.0, unite: 'm²',    notes: 'Habillage vinyle impression totale' },
  ];
  for (const item of bomStandItems) {
    const exists = await prisma.produitComposition.findFirst({
      where: { produitId: standExpo.id, matiereId: item.matiereId },
    });
    if (!exists) {
      await prisma.produitComposition.create({ data: { produitId: standExpo.id, ...item } });
    }
  }

  // ── 7e. Panneau bâche tendue ───────────────────────────────────
  const panneauBache = await prisma.produit.upsert({
    where: { reference: 'PROD-PAN-BACH' },
    update: {},
    create: {
      reference: 'PROD-PAN-BACH',
      nom: 'Panneau bâche tendue sur cadre alu 3m²',
      description: 'Bâche PVC 440g imprimée et tendue sur cadre aluminium 30x30mm. Résistant UV/pluie. Format 3m². Finition oeillets ou velcro.',
      type: 'COMPOSE',
      categorie: 'Bâches & Panneaux',
      unite: 'pcs',
      prix: 1200.00,
      cout: 380.00,
      tva: 20,
      stockMin: 0,
      vendable: true,
      achatable: false,
    },
  });

  const bomBacheItems = [
    { matiereId: bachePvc.id,  varianteId: vBachePoly.id,  quantite: 3.5, unite: 'm²',    notes: 'Bâche PVC 440g + débordement 25cm pour tension' },
    { matiereId: aluco3.id,    varianteId: vAlucoPoly.id,  quantite: 0.1, unite: 'plaque', notes: 'Plaque alu pour renforts coins' },
  ];
  for (const item of bomBacheItems) {
    const exists = await prisma.produitComposition.findFirst({
      where: { produitId: panneauBache.id, matiereId: item.matiereId },
    });
    if (!exists) {
      await prisma.produitComposition.create({ data: { produitId: panneauBache.id, ...item } });
    }
  }

  // ── Stocks produits finis ──────────────────────────────────────
  const produitsFinis = [
    { produit: presentoirMDF, qte: 5 },  // en stock
    { produit: caisseEmb,     qte: 50 }, // en stock
    { produit: enseigneCaisson, qte: 0 },
    { produit: standExpo,     qte: 0 },
    { produit: panneauBache,  qte: 0 },
  ];
  for (const { produit, qte } of produitsFinis) {
    if (qte > 0) {
      const exists = await prisma.stock.findFirst({
        where: { produitId: produit.id, emplacement: 'Principal' },
      });
      if (!exists) {
        const s = await prisma.stock.create({
          data: { produitId: produit.id, quantite: qte, emplacement: 'Principal' },
        });
        await prisma.mouvementStock.create({
          data: {
            stockId: s.id, type: 'ENTREE', quantite: qte,
            motif: 'Stock initial', date: dt('2026-01-20'),
          },
        });
      }
    }
  }

  console.log('  ✔ 5 produits composés + BOM : Enseigne caisson, Présentoir MDF, Caisse emballage, Stand expo, Panneau bâche');

  // ═══════════════════════════════════════════════════════════════
  // RÉSUMÉ
  // ═══════════════════════════════════════════════════════════════
  console.log('\n✅  Seed métier terminé.\n');
  console.log('  Fournisseurs  : Polyplace, MedCarton, AbbadiBois');
  console.log('  Prestataires  : Othmane Chtouki, Mourad Barhoumi, Abderrahme Wejdi');
  console.log('  Matières      : 14 références + 14 variantes fournisseurs');
  console.log('  Bons d\'achat  : 6 (2 par fournisseur) — stocks alimentés');
  console.log('  Produits BOM  : 5 produits composés avec nomenclature\n');
}

main()
  .catch(e => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
