import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱  Seeding DYNIC ERP database...\n');

  // ──────────────────────────────────────────────────────────────────────────
  // CLIENTS
  // ──────────────────────────────────────────────────────────────────────────
  console.log('→ Clients...');
  const [maroctelecom, ocp, bmce, ram, inwi, attijariwafa, danone, lydec, marjane, total, holmarcom, creditmaroc] =
    await Promise.all([
      prisma.client.create({ data: { nom: "Maroc Telecom", contact: "Youssef Alami", email: "y.alami@iam.ma", telephone: "0537 71 90 00", ville: "Rabat", adresse: "Avenue Annakhil, Hay Riad, Rabat", statut: "Client", ca: "1.2M MAD", type: "Société", ice: "001234567000012", rc: "RC-34521", formeJuridique: "SA", capitalSocial: "5.274.000.000 MAD" } }),
      prisma.client.create({ data: { nom: "OCP Group", contact: "Fatima Bennani", email: "f.bennani@ocp.ma", telephone: "0522 23 53 53", ville: "Casablanca", adresse: "2 Rue Al Abtal, Hay Erraha, Casablanca", statut: "Client", ca: "890K MAD", type: "Société", ice: "001987654000023", rc: "RC-12345", formeJuridique: "SA" } }),
      prisma.client.create({ data: { nom: "BMCE Bank", contact: "Karim Idrissi", email: "k.idrissi@bmce.ma", telephone: "0522 49 80 00", ville: "Casablanca", adresse: "140 Avenue Hassan II, Casablanca", statut: "Prospect", ca: "—", type: "Société", ice: "001456789000045", formeJuridique: "SA" } }),
      prisma.client.create({ data: { nom: "Royal Air Maroc", contact: "Sara Tazi", email: "s.tazi@ram.ma", telephone: "0520 08 08 00", ville: "Casablanca", adresse: "Aéroport International CMN, Casablanca", statut: "Client", ca: "650K MAD", type: "Société", ice: "001654321000067", formeJuridique: "SA" } }),
      prisma.client.create({ data: { nom: "Inwi", contact: "Mohamed Berrada", email: "m.berrada@inwi.ma", telephone: "0520 10 10 10", ville: "Rabat", adresse: "65 Rue Abou Faris Al Marini, Rabat", statut: "Client", ca: "420K MAD", type: "Société", ice: "001321456000089", formeJuridique: "SA" } }),
      prisma.client.create({ data: { nom: "Attijariwafa Bank", contact: "Leila Fassi", email: "l.fassi@attijariwafa.com", telephone: "0522 22 88 88", ville: "Casablanca", adresse: "2 Boulevard Moulay Youssef, Casablanca", statut: "Client", ca: "560K MAD", type: "Société", ice: "001789012000034", formeJuridique: "SA" } }),
      prisma.client.create({ data: { nom: "Centrale Danone", contact: "Ahmed Ouazzani", email: "a.ouazzani@danone.ma", telephone: "0535 52 12 12", ville: "Meknès", adresse: "Zone Industrielle Sidi Bouzekri, Meknès", statut: "Client", ca: "380K MAD", type: "Société", ice: "001567890000056", formeJuridique: "SA" } }),
      prisma.client.create({ data: { nom: "Lydec", contact: "Hassan Amrani", email: "h.amrani@lydec.co.ma", telephone: "0522 84 84 84", ville: "Casablanca", adresse: "48 Rue Mohamed Diouri, Casablanca", statut: "Client", ca: "310K MAD", type: "Société", ice: "001890123000078", formeJuridique: "SA" } }),
      prisma.client.create({ data: { nom: "Marjane Holding", contact: "Nadia El Khamlichi", email: "n.elkhamlichi@marjane.ma", telephone: "0522 96 20 00", ville: "Casablanca", adresse: "Twin Center, Tour Ouest, Casablanca", statut: "Client", ca: "275K MAD", type: "Société", ice: "001234890000090", formeJuridique: "SA" } }),
      prisma.client.create({ data: { nom: "Total Maroc", contact: "Rachid Benkirane", email: "r.benkirane@total.ma", telephone: "0522 36 33 00", ville: "Casablanca", adresse: "Tour Oasis, Bd Zerktouni, Casablanca", statut: "Client", ca: "195K MAD", type: "Société", ice: "001345678000011", formeJuridique: "SA" } }),
      prisma.client.create({ data: { nom: "Holmarcom", contact: "Sanae Chraibi", email: "s.chraibi@holmarcom.ma", telephone: "0522 20 04 04", ville: "Casablanca", adresse: "Bd d'Anfa, Casablanca", statut: "Client", ca: "155K MAD", type: "Société", ice: "001456901000033", formeJuridique: "SA" } }),
      prisma.client.create({ data: { nom: "Crédit du Maroc", contact: "Omar Lahlou", email: "o.lahlou@cdm.co.ma", telephone: "0522 47 90 00", ville: "Casablanca", adresse: "48-58 Bd Mohammed V, Casablanca", statut: "Client", ca: "120K MAD", type: "Société", ice: "001678901000055", formeJuridique: "SA" } }),
    ]);

  // ──────────────────────────────────────────────────────────────────────────
  // ARTICLES (Catalogue)
  // ──────────────────────────────────────────────────────────────────────────
  console.log('→ Articles & Stock...');
  const articles = await Promise.all([
    prisma.article.create({ data: { type: "Produit", ref: "ART-001", designation: "Vinyle adhésif blanc 1.52m",   categorie: "Matière première", prixUnitaire: 450,  tva: 20, unite: "rouleau", stockActuel: 45,   stockMin: 20,  seuil: 20,  emplacement: "Magasin A - Rack 1",   condActive: true,  condType: "Rouleau", condQte: 50, condUnite: "rouleau de 50m" } }),
    prisma.article.create({ data: { type: "Produit", ref: "ART-002", designation: "Encre éco-solvant Cyan 1L",    categorie: "Consommable",      prixUnitaire: 280,  tva: 20, unite: "bidon",   stockActuel: 8,    stockMin: 15,  seuil: 15,  emplacement: "Magasin B - Étagère 3" } }),
    prisma.article.create({ data: { type: "Produit", ref: "ART-003", designation: "Profilé aluminium 3m",          categorie: "Matière première", prixUnitaire: 120,  tva: 20, unite: "barre",   stockActuel: 120,  stockMin: 30,  seuil: 30,  emplacement: "Magasin C - Sol" } }),
    prisma.article.create({ data: { type: "Produit", ref: "ART-004", designation: "Panneau Dibond 3mm blanc",      categorie: "Matière première", prixUnitaire: 350,  tva: 20, unite: "plaque",  stockActuel: 5,    stockMin: 10,  seuil: 10,  emplacement: "Magasin A - Rack 4" } }),
    prisma.article.create({ data: { type: "Produit", ref: "ART-005", designation: "Toile polyester 320g",          categorie: "Matière première", prixUnitaire: 380,  tva: 20, unite: "rouleau", stockActuel: 32,   stockMin: 10,  seuil: 10,  emplacement: "Magasin A - Rack 2" } }),
    prisma.article.create({ data: { type: "Produit", ref: "ART-006", designation: "Encre éco-solvant Magenta 1L", categorie: "Consommable",      prixUnitaire: 280,  tva: 20, unite: "bidon",   stockActuel: 6,    stockMin: 15,  seuil: 15,  emplacement: "Magasin B - Étagère 3" } }),
    prisma.article.create({ data: { type: "Produit", ref: "ART-007", designation: "LED SMD 5050 blanc froid",      categorie: "Composant",        prixUnitaire: 95,   tva: 20, unite: "lot 100", stockActuel: 2500, stockMin: 500, seuil: 500, emplacement: "Magasin B - Tiroir 12" } }),
    prisma.article.create({ data: { type: "Produit", ref: "ART-008", designation: "Transformateur 12V 150W",       categorie: "Composant",        prixUnitaire: 220,  tva: 20, unite: "pièce",   stockActuel: 18,   stockMin: 10,  seuil: 10,  emplacement: "Magasin B - Étagère 5" } }),
    prisma.article.create({ data: { type: "Service", ref: "SRV-001", designation: "Conception graphique",          categorie: "Studio",           prixUnitaire: 3500, tva: 20, unite: "forfait" } }),
    prisma.article.create({ data: { type: "Service", ref: "SRV-002", designation: "Impression grand format",       categorie: "Production",       prixUnitaire: 85,   tva: 20, unite: "m²" } }),
    prisma.article.create({ data: { type: "Service", ref: "SRV-003", designation: "Découpe et finition",           categorie: "Production",       prixUnitaire: 45,   tva: 20, unite: "m²" } }),
    prisma.article.create({ data: { type: "Service", ref: "SRV-004", designation: "Pose et installation",          categorie: "Terrain",          prixUnitaire: 2500, tva: 20, unite: "jour" } }),
    prisma.article.create({ data: { type: "Service", ref: "SRV-005", designation: "Montage stand / structure",     categorie: "Terrain",          prixUnitaire: 5000, tva: 20, unite: "forfait" } }),
    prisma.article.create({ data: { type: "Service", ref: "SRV-006", designation: "Transport et livraison",        categorie: "Logistique",       prixUnitaire: 800,  tva: 20, unite: "forfait" } }),
    prisma.article.create({ data: { type: "Service", ref: "SRV-007", designation: "Habillage véhicule",            categorie: "Terrain",          prixUnitaire: 4500, tva: 20, unite: "véhicule" } }),
    prisma.article.create({ data: { type: "Service", ref: "SRV-008", designation: "Maintenance et retouches",      categorie: "Terrain",          prixUnitaire: 350,  tva: 20, unite: "heure" } }),
  ]);

  const [art001, art002, art003, art004, , , art007, art008] = articles;

  // Mouvements stock
  await prisma.mouvementStock.createMany({ data: [
    { date: "2026-04-02", articleId: art001.id, articleRef: "ART-001", designation: "Vinyle adhésif blanc 1.52m",  type: "Sortie",  quantite: 5,    motif: "OF-2026-028 — Panneaux OCP" },
    { date: "2026-04-01", articleId: art002.id, articleRef: "ART-002", designation: "Encre éco-solvant Cyan 1L",   type: "Entrée",  quantite: 10,   motif: "BC-2026-067 — PrintSupply" },
    { date: "2026-03-30", articleId: art003.id, articleRef: "ART-003", designation: "Profilé aluminium 3m",          type: "Entrée",  quantite: 50,   motif: "BC-2026-065 — AluMaroc" },
    { date: "2026-03-28", articleId: art004.id, articleRef: "ART-004", designation: "Panneau Dibond 3mm blanc",     type: "Sortie",  quantite: 8,    motif: "OF-2026-026 — Habillage véhicule" },
    { date: "2026-03-25", articleId: art007.id, articleRef: "ART-007", designation: "LED SMD 5050 blanc froid",     type: "Entrée",  quantite: 1000, motif: "BC-2026-064 — LEDPro Import" },
  ]});

  // ──────────────────────────────────────────────────────────────────────────
  // EMPLOYÉS
  // ──────────────────────────────────────────────────────────────────────────
  console.log('→ Employés...');
  const [karim, mounir, youssef, rachid, samira] = await Promise.all([
    prisma.employe.create({ data: { nom: "Benali",     prenom: "Karim",   email: "k.benali@dynic.ma",    telephone: "0661 23 45 67", poste: "Chef de projet / Terrain",   tauxHoraire: 150 } }),
    prisma.employe.create({ data: { nom: "Tazi",       prenom: "Mounir",  email: "m.tazi@dynic.ma",      telephone: "0662 34 56 78", poste: "Technicien fabrication",     tauxHoraire: 120 } }),
    prisma.employe.create({ data: { nom: "Tahiri",     prenom: "Youssef", email: "y.tahiri@dynic.ma",    telephone: "0663 45 67 89", poste: "Technicien terrain",         tauxHoraire: 120 } }),
    prisma.employe.create({ data: { nom: "Amrani",     prenom: "Rachid",  email: "r.amrani@dynic.ma",    telephone: "0664 56 78 90", poste: "Poseur / Applicateur",       tauxHoraire: 110 } }),
    prisma.employe.create({ data: { nom: "El Idrissi", prenom: "Samira",  email: "s.elidrissi@dynic.ma", telephone: "0665 67 89 01", poste: "Responsable commerciale",    tauxHoraire: 130 } }),
  ]);

  // ──────────────────────────────────────────────────────────────────────────
  // DEVIS
  // ──────────────────────────────────────────────────────────────────────────
  console.log('→ Devis...');
  const devis001 = await prisma.devis.create({
    data: {
      ref: "DEV-2026-001", clientId: ocp.id, statut: "Accepté",
      dateDevis: "2026-01-10", dateValidite: "2026-02-10",
      objet: "Signalétique complète site OCP Jorf Lasfar",
      notes: "Projet prioritaire — validation direction technique requise",
      conditions: "Acompte 30% à la commande. Solde à réception.",
      acompte: 135000,
      lignes: { create: [
        { typeItem: "Service", ref: "SRV-001", designation: "Conception graphique signalétique", quantite: 1, unite: "forfait", prixUnitaire: 12000, remise: 0,  tva: 20, ordre: 1 },
        { typeItem: "Service", ref: "SRV-002", designation: "Impression grand format panneaux",  quantite: 180, unite: "m²",    prixUnitaire: 85,    remise: 5,  tva: 20, ordre: 2 },
        { typeItem: "Service", ref: "SRV-004", designation: "Pose et installation",              quantite: 10,  unite: "jour",  prixUnitaire: 2500,  remise: 0,  tva: 20, ordre: 3 },
        { typeItem: "Produit", ref: "ART-003", designation: "Profilé aluminium 3m",              quantite: 40,  unite: "barre", prixUnitaire: 120,   remise: 0,  tva: 20, ordre: 4 },
        { typeItem: "Produit", ref: "ART-007", designation: "LED SMD 5050 blanc froid",          quantite: 20,  unite: "lot 100", prixUnitaire: 95,  remise: 10, tva: 20, ordre: 5 },
      ]},
    },
  });

  const devis002 = await prisma.devis.create({
    data: {
      ref: "DEV-2026-002", clientId: attijariwafa.id, statut: "Accepté",
      dateDevis: "2026-01-25", dateValidite: "2026-02-25",
      objet: "Habillage agences Attijariwafa Bank — 8 agences",
      conditions: "Paiement 30 jours fin de mois.",
      acompte: 54000,
      lignes: { create: [
        { typeItem: "Service", ref: "SRV-001", designation: "Conception graphique charte 2026", quantite: 1,  unite: "forfait",  prixUnitaire: 8000, remise: 0,  tva: 20, ordre: 1 },
        { typeItem: "Produit", ref: "ART-001", designation: "Vinyle adhésif blanc 1.52m",       quantite: 20, unite: "rouleau", prixUnitaire: 450,  remise: 0,  tva: 20, ordre: 2 },
        { typeItem: "Produit", ref: "ART-004", designation: "Panneau Dibond 3mm blanc",         quantite: 16, unite: "plaque",  prixUnitaire: 350,  remise: 0,  tva: 20, ordre: 3 },
        { typeItem: "Service", ref: "SRV-004", designation: "Pose et installation (8 agences)", quantite: 6,  unite: "jour",    prixUnitaire: 2500, remise: 5,  tva: 20, ordre: 4 },
      ]},
    },
  });

  const devis003 = await prisma.devis.create({
    data: {
      ref: "DEV-2026-003", clientId: ram.id, statut: "Accepté",
      dateDevis: "2025-12-15", dateValidite: "2026-01-15",
      objet: "Totems LED Terminal 1 — Aéroport CMN",
      conditions: "Paiement en 2 tranches : 50% acompte, 50% livraison.",
      acompte: 125000,
      lignes: { create: [
        { typeItem: "Service", ref: "SRV-001", designation: "Conception et ingénierie LED",  quantite: 1,    unite: "forfait",   prixUnitaire: 18000, remise: 0, tva: 20, ordre: 1 },
        { typeItem: "Produit", ref: "ART-007", designation: "LED SMD 5050 blanc froid",      quantite: 30,   unite: "lot 100",   prixUnitaire: 95,    remise: 5, tva: 20, ordre: 2 },
        { typeItem: "Produit", ref: "ART-003", designation: "Profilé aluminium 3m",          quantite: 18,   unite: "barre",     prixUnitaire: 120,   remise: 0, tva: 20, ordre: 3 },
        { typeItem: "Service", ref: "SRV-005", designation: "Montage structures LED (x6)",   quantite: 6,    unite: "forfait",   prixUnitaire: 5000,  remise: 0, tva: 20, ordre: 4 },
      ]},
    },
  });

  await prisma.devis.create({
    data: {
      ref: "DEV-2026-004", clientId: inwi.id, statut: "Envoyé",
      dateDevis: "2026-03-20", dateValidite: "2026-04-20",
      objet: "Remplacement totems agence Rabat Centre",
      lignes: { create: [
        { typeItem: "Service", ref: "SRV-001", designation: "Conception nouvelle charte Inwi", quantite: 1,  unite: "forfait", prixUnitaire: 5000, remise: 0, tva: 20, ordre: 1 },
        { typeItem: "Service", ref: "SRV-005", designation: "Fabrication et pose totems (x3)", quantite: 3,  unite: "forfait", prixUnitaire: 8500, remise: 0, tva: 20, ordre: 2 },
        { typeItem: "Service", ref: "SRV-006", designation: "Transport et livraison Rabat",    quantite: 1,  unite: "forfait", prixUnitaire: 800,  remise: 0, tva: 20, ordre: 3 },
      ]},
    },
  });

  await prisma.devis.create({
    data: {
      ref: "DEV-2026-005", clientId: maroctelecom.id, statut: "Brouillon",
      dateDevis: "2026-04-01", dateValidite: "2026-05-01",
      objet: "Signalétique réseau agences MT — Lot 2",
      lignes: { create: [
        { typeItem: "Service", ref: "SRV-002", designation: "Impression grand format",  quantite: 250, unite: "m²",    prixUnitaire: 85,  remise: 8, tva: 20, ordre: 1 },
        { typeItem: "Service", ref: "SRV-004", designation: "Pose et installation",     quantite: 12,  unite: "jour",  prixUnitaire: 2500, remise: 0, tva: 20, ordre: 2 },
      ]},
    },
  });

  // ──────────────────────────────────────────────────────────────────────────
  // COMMANDES
  // ──────────────────────────────────────────────────────────────────────────
  console.log('→ Commandes...');
  const commande001 = await prisma.commande.create({
    data: {
      ref: "CMD-2026-001", clientId: ocp.id, devisId: devis001.id,
      statut: "En cours", dateCommande: "2026-01-18", dateLivraison: "2026-05-30",
      objet: "Signalétique complète site OCP Jorf Lasfar", acompteRecu: 135000,
      lignes: { create: [
        { typeItem: "Service", ref: "SRV-001", designation: "Conception graphique signalétique", quantite: 1,   unite: "forfait",   prixUnitaire: 12000, remise: 0, tva: 20, ordre: 1 },
        { typeItem: "Service", ref: "SRV-002", designation: "Impression grand format panneaux",  quantite: 180, unite: "m²",        prixUnitaire: 85,    remise: 5, tva: 20, ordre: 2 },
        { typeItem: "Service", ref: "SRV-004", designation: "Pose et installation",              quantite: 10,  unite: "jour",      prixUnitaire: 2500,  remise: 0, tva: 20, ordre: 3 },
        { typeItem: "Produit", ref: "ART-003", designation: "Profilé aluminium 3m",              quantite: 40,  unite: "barre",     prixUnitaire: 120,   remise: 0, tva: 20, ordre: 4 },
        { typeItem: "Produit", ref: "ART-007", designation: "LED SMD 5050 blanc froid",          quantite: 20,  unite: "lot 100",   prixUnitaire: 95,    remise: 10, tva: 20, ordre: 5 },
      ]},
    },
  });

  const commande002 = await prisma.commande.create({
    data: {
      ref: "CMD-2026-002", clientId: attijariwafa.id, devisId: devis002.id,
      statut: "En cours", dateCommande: "2026-02-05", dateLivraison: "2026-04-30",
      objet: "Habillage agences Attijariwafa Bank", acompteRecu: 54000,
      lignes: { create: [
        { typeItem: "Service", ref: "SRV-001", designation: "Conception graphique charte 2026", quantite: 1,  unite: "forfait",  prixUnitaire: 8000, remise: 0, tva: 20, ordre: 1 },
        { typeItem: "Produit", ref: "ART-001", designation: "Vinyle adhésif blanc 1.52m",       quantite: 20, unite: "rouleau", prixUnitaire: 450,  remise: 0, tva: 20, ordre: 2 },
        { typeItem: "Produit", ref: "ART-004", designation: "Panneau Dibond 3mm blanc",         quantite: 16, unite: "plaque",  prixUnitaire: 350,  remise: 0, tva: 20, ordre: 3 },
        { typeItem: "Service", ref: "SRV-004", designation: "Pose et installation (8 agences)", quantite: 6,  unite: "jour",    prixUnitaire: 2500, remise: 5, tva: 20, ordre: 4 },
      ]},
    },
  });

  const commande003 = await prisma.commande.create({
    data: {
      ref: "CMD-2026-003", clientId: ram.id, devisId: devis003.id,
      statut: "Livrée", dateCommande: "2025-12-22", dateLivraison: "2026-02-28",
      objet: "Totems LED Terminal 1 — Aéroport CMN", acompteRecu: 125000,
      lignes: { create: [
        { typeItem: "Service", ref: "SRV-001", designation: "Conception et ingénierie LED",  quantite: 1,  unite: "forfait", prixUnitaire: 18000, remise: 0, tva: 20, ordre: 1 },
        { typeItem: "Produit", ref: "ART-007", designation: "LED SMD 5050 blanc froid",      quantite: 30, unite: "lot 100", prixUnitaire: 95,    remise: 5, tva: 20, ordre: 2 },
        { typeItem: "Produit", ref: "ART-003", designation: "Profilé aluminium 3m",          quantite: 18, unite: "barre",   prixUnitaire: 120,   remise: 0, tva: 20, ordre: 3 },
        { typeItem: "Service", ref: "SRV-005", designation: "Montage structures LED (x6)",   quantite: 6,  unite: "forfait", prixUnitaire: 5000,  remise: 0, tva: 20, ordre: 4 },
      ]},
    },
  });

  // ──────────────────────────────────────────────────────────────────────────
  // FACTURES
  // ──────────────────────────────────────────────────────────────────────────
  console.log('→ Factures...');
  const facture015 = await prisma.facture.create({
    data: {
      ref: "FAC-2026-015", clientId: ram.id, commandeId: commande003.id, projetRef: "PRJ-004",
      statut: "Payée", dateFacture: "2026-01-20", dateEcheance: "2026-02-20",
      objet: "Acompte 50% — Totems LED CMN",
      lignes: { create: [
        { typeItem: "Service", ref: "SRV-001", designation: "Acompte 50% — Totems LED Terminal 1", quantite: 1, unite: "forfait", prixUnitaire: 125000, remise: 0, tva: 20, ordre: 1 },
      ]},
      paiements: { create: [
        { date: "2026-01-22", montant: 150000, mode: "Virement", reference: "VIR-2026-00045", notes: "Acompte reçu" },
      ]},
    },
  });

  const facture022 = await prisma.facture.create({
    data: {
      ref: "FAC-2026-022", clientId: ram.id, commandeId: commande003.id, projetRef: "PRJ-004",
      statut: "Payée", dateFacture: "2026-03-05", dateEcheance: "2026-04-05",
      objet: "Solde — Totems LED CMN",
      lignes: { create: [
        { typeItem: "Service", ref: "SRV-001", designation: "Solde 50% — Totems LED Terminal 1", quantite: 1, unite: "forfait", prixUnitaire: 125000, remise: 0, tva: 20, ordre: 1 },
      ]},
      paiements: { create: [
        { date: "2026-03-08", montant: 150000, mode: "Virement", reference: "VIR-2026-00082", notes: "Solde réglé" },
      ]},
    },
  });

  const facture028 = await prisma.facture.create({
    data: {
      ref: "FAC-2026-028", clientId: attijariwafa.id, commandeId: commande002.id, projetRef: "PRJ-002",
      statut: "Payée", dateFacture: "2026-02-28", dateEcheance: "2026-03-31",
      objet: "Acompte 30% — Habillage agences ATW",
      lignes: { create: [
        { typeItem: "Service", ref: "SRV-001", designation: "Acompte 30% — Habillage 8 agences", quantite: 1, unite: "forfait", prixUnitaire: 54000, remise: 0, tva: 20, ordre: 1 },
      ]},
      paiements: { create: [
        { date: "2026-03-03", montant: 64800, mode: "Chèque", reference: "CHQ-0345678", notes: "" },
      ]},
    },
  });

  const facture029 = await prisma.facture.create({
    data: {
      ref: "FAC-2026-029", clientId: attijariwafa.id, commandeId: commande002.id, projetRef: "PRJ-002",
      statut: "Envoyée", dateFacture: "2026-04-01", dateEcheance: "2026-05-01",
      objet: "Situation 2 — Habillage agences ATW (70%)",
      lignes: { create: [
        { typeItem: "Service", ref: "SRV-002", designation: "Vitrophanie agences 1 à 7 — 70%", quantite: 1, unite: "forfait", prixUnitaire: 76000, remise: 0, tva: 20, ordre: 1 },
      ]},
    },
  });

  const facture031 = await prisma.facture.create({
    data: {
      ref: "FAC-2026-031", clientId: ocp.id, commandeId: commande001.id, projetRef: "PRJ-001",
      statut: "Payée", dateFacture: "2026-02-01", dateEcheance: "2026-03-01",
      objet: "Acompte 30% — Signalétique OCP Jorf Lasfar",
      lignes: { create: [
        { typeItem: "Service", ref: "SRV-001", designation: "Acompte 30% — Signalétique OCP", quantite: 1, unite: "forfait", prixUnitaire: 135000, remise: 0, tva: 20, ordre: 1 },
      ]},
      paiements: { create: [
        { date: "2026-02-05", montant: 162000, mode: "Virement", reference: "VIR-2026-00031" },
      ]},
    },
  });

  await prisma.facture.create({
    data: {
      ref: "FAC-2026-032", clientId: maroctelecom.id, projetRef: "PRJ-003",
      statut: "En retard", dateFacture: "2026-02-15", dateEcheance: "2026-03-15",
      objet: "Acompte 30% — Signalétique MT Lot 1",
      lignes: { create: [
        { typeItem: "Service", ref: "SRV-002", designation: "Acompte signalétique réseau MT", quantite: 1, unite: "forfait", prixUnitaire: 96000, remise: 0, tva: 20, ordre: 1 },
      ]},
    },
  });

  // ──────────────────────────────────────────────────────────────────────────
  // FRAIS
  // ──────────────────────────────────────────────────────────────────────────
  console.log('→ Frais...');
  await prisma.frais.createMany({ data: [
    { categorie: "Transport",       description: "Carburant déplacement OCP Jorf Lasfar",   montant: 650,  date: "2026-04-03", employe: "Karim Benali",     statut: "Approuvé",   projetRef: "PRJ-001" },
    { categorie: "Repas",           description: "Déjeuner équipe chantier OCP",             montant: 280,  date: "2026-04-03", employe: "Karim Benali",     statut: "En attente", projetRef: "PRJ-001" },
    { categorie: "Matériel",        description: "Location nacelle élévatrice",               montant: 3500, date: "2026-03-15", employe: "Mounir Tazi",      statut: "Approuvé",   projetRef: "PRJ-001" },
    { categorie: "Transport",       description: "Transport équipe agences Attijariwafa",    montant: 920,  date: "2026-03-10", employe: "Rachid Amrani",    statut: "Approuvé",   projetRef: "PRJ-002" },
    { categorie: "Sous-traitance",  description: "Sous-traitance installation MT agences",   montant: 15000, date: "2026-02-20", fournisseur: "SignaExpress",  statut: "Approuvé",   projetRef: "PRJ-003" },
    { categorie: "Matériel",        description: "Location outillage spécialisé",             montant: 2200, date: "2026-03-05", fournisseur: "OutilPro MA",   statut: "Approuvé",   projetRef: "PRJ-003" },
    { categorie: "Administratif",   description: "Badge sécurité aéroport CMN",              montant: 800,  date: "2026-01-10", employe: "Youssef Tahiri",   statut: "Remboursé",  projetRef: "PRJ-004" },
    { categorie: "Transport",       description: "Déplacements agences ATW — mars",          montant: 1880, date: "2026-03-30", employe: "Rachid Amrani",    statut: "En attente", projetRef: "PRJ-002" },
    { categorie: "Repas",           description: "Repas équipe — déplacement Meknès",        montant: 450,  date: "2026-03-25", employe: "Samira El Idrissi", statut: "Approuvé",  projetRef: "" },
    { categorie: "Matériel",        description: "Fournitures bureau et consommables",        montant: 340,  date: "2026-04-01", employe: "",                  statut: "En attente", projetRef: "" },
  ]});

  // ──────────────────────────────────────────────────────────────────────────
  // INTERVENTIONS
  // ──────────────────────────────────────────────────────────────────────────
  console.log('→ Interventions...');
  await prisma.intervention.create({
    data: {
      ref: "INT-001", client: "OCP Group", type: "Installation", statut: "En cours",
      priorite: "Haute", technicien: "Karim Benali", date: "2026-04-03", heure: "09:00", duree: 4,
      description: "Installation panneaux signalétiques site OCP Jorf Lasfar",
      notes: "Accès site nécessite badge sécurité. Contact site : Ahmed Idrissi 06XX",
      taches: { create: [
        { label: "Déchargement matériel",    done: true,  ordre: 1 },
        { label: "Pose structure aluminium", done: true,  ordre: 2 },
        { label: "Fixation panneaux",        done: false, ordre: 3 },
        { label: "Câblage LED",              done: false, ordre: 4 },
        { label: "Test et validation",       done: false, ordre: 5 },
      ]},
      materiel: { create: [
        { articleRef: "ART-003", designation: "Profilé aluminium 3m",   quantite: 6 },
        { articleRef: "ART-007", designation: "LED SMD 5050 blanc froid", quantite: 200 },
      ]},
    },
  });

  await prisma.intervention.create({
    data: {
      ref: "INT-002", client: "Marjane Holding", type: "SAV", statut: "Planifié",
      priorite: "Urgente", technicien: "Youssef Tahiri", date: "2026-04-04", heure: "08:00", duree: 2,
      description: "Panneau enseigne défaillant — rétroéclairage éteint", ticketRef: "SAV-003",
      taches: { create: [
        { label: "Diagnostic panne",        done: false, ordre: 1 },
        { label: "Remplacement driver LED", done: false, ordre: 2 },
        { label: "Test allumage",           done: false, ordre: 3 },
      ]},
      materiel: { create: [
        { articleRef: "ART-008", designation: "Transformateur 12V 150W", quantite: 1 },
      ]},
    },
  });

  await prisma.intervention.create({
    data: {
      ref: "INT-003", client: "Lydec", type: "Maintenance", statut: "Planifié",
      priorite: "Normale", technicien: "Karim Benali", date: "2026-04-07", heure: "10:00", duree: 3,
      description: "Maintenance préventive signalétique agences Casablanca",
      notes: "5 agences à traiter — prévoir journée complète",
      taches: { create: [
        { label: "Nettoyage faces vitrées",  done: false, ordre: 1 },
        { label: "Vérification fixations",   done: false, ordre: 2 },
        { label: "Test LED",                 done: false, ordre: 3 },
      ]},
    },
  });

  await prisma.intervention.create({
    data: {
      ref: "INT-004", client: "Attijariwafa Bank", type: "Installation", statut: "Terminé",
      priorite: "Normale", technicien: "Mounir Tazi", date: "2026-03-28", heure: "08:30", duree: 5,
      description: "Habillage vitrine agence Bd Mohammed V Casablanca",
      notes: "Travaux réalisés hors horaires ouverture.",
      taches: { create: [
        { label: "Préparation surface", done: true, ordre: 1 },
        { label: "Pose vinyle",         done: true, ordre: 2 },
        { label: "Finitions",           done: true, ordre: 3 },
      ]},
      materiel: { create: [
        { articleRef: "ART-001", designation: "Vinyle adhésif blanc 1.52m", quantite: 2 },
      ]},
    },
  });

  await prisma.intervention.create({
    data: {
      ref: "INT-005", client: "Total Maroc", type: "SAV", statut: "Planifié",
      priorite: "Haute", technicien: "Youssef Tahiri", date: "2026-04-05", heure: "09:00", duree: 2,
      description: "Réparation décollement vinyle façade station service", ticketRef: "SAV-001",
      taches: { create: [
        { label: "Retrait vinyle décollé", done: false, ordre: 1 },
        { label: "Nettoyage surface",      done: false, ordre: 2 },
        { label: "Repose vinyle",          done: false, ordre: 3 },
      ]},
      materiel: { create: [
        { articleRef: "ART-001", designation: "Vinyle adhésif blanc 1.52m", quantite: 1 },
      ]},
    },
  });

  // ──────────────────────────────────────────────────────────────────────────
  // TICKETS SAV
  // ──────────────────────────────────────────────────────────────────────────
  console.log('→ Tickets SAV...');
  await prisma.ticketSAV.createMany({ data: [
    { ref: "SAV-001", client: "Total Maroc",      sujet: "Décollement vinyle façade",                  description: "Le vinyle posé en janvier se décolle sur le côté gauche de la façade. Surface d'environ 2m². Intervention urgente souhaitée avant visite direction.", statut: "En cours", priorite: "Haute",   date: "2026-04-02", interventionRef: "INT-005" },
    { ref: "SAV-002", client: "Holmarcom",         sujet: "Problème éclairage enseigne parking",        description: "L'enseigne lumineuse du parking s'éteint aléatoirement la nuit. Problème depuis 2 semaines.", statut: "En cours", priorite: "Normale", date: "2026-04-01" },
    { ref: "SAV-003", client: "Marjane Holding",   sujet: "Rétroéclairage éteint — enseigne entrée",   description: "Le rétroéclairage LED de l'enseigne principale (entrée nord) ne fonctionne plus. Panne totale.", statut: "En cours", priorite: "Urgente", date: "2026-03-31", interventionRef: "INT-002" },
    { ref: "SAV-004", client: "Crédit du Maroc",   sujet: "Vérification conformité signalétique",       description: "Demande de vérification de la conformité de la signalétique selon nouvelles normes charte graphique 2026.", statut: "Résolu", priorite: "Normale", date: "2026-03-25" },
    { ref: "SAV-005", client: "Inwi",              sujet: "Devis remplacement totems agence Rabat",     description: "Les totems de l'agence Rabat centre ont vieilli et ne correspondent plus à la nouvelle charte. Demande de devis pour remplacement.", statut: "Ouvert", priorite: "Normale", date: "2026-04-03" },
  ]});

  // ──────────────────────────────────────────────────────────────────────────
  // PROJETS
  // ──────────────────────────────────────────────────────────────────────────
  console.log('→ Projets...');
  const prj001 = await prisma.projet.create({
    data: {
      ref: "PRJ-001", nom: "Signalétique complète OCP Jorf Lasfar", client: "OCP Group",
      description: "Conception, fabrication et installation de la signalétique complète du site industriel OCP Jorf Lasfar : totems, panneaux directionnels, signalisation de sécurité et habillage bureaux.",
      responsable: "Karim Benali", statut: "En cours", priorite: "Haute",
      dateDebut: "2026-03-01", dateFin: "2026-05-30", budget: 450000, avancement: 45,
      factureRefs: JSON.stringify(["FAC-2026-031"]),
      materiaux: { create: [
        { articleRef: "ART-003", designation: "Profilé aluminium 3m",      quantite: 40,   coutUnit: 120 },
        { articleRef: "ART-007", designation: "LED SMD 5050 blanc froid",   quantite: 2000, coutUnit: 2.5 },
        { articleRef: "ART-001", designation: "Vinyle adhésif blanc 1.52m", quantite: 10,   coutUnit: 350 },
      ]},
      depenses: { create: [
        { label: "Location nacelle",    montant: 3500, date: "2026-03-15", categorie: "Matériel" },
        { label: "Transport équipe",    montant: 1200, date: "2026-04-01", categorie: "Transport" },
      ]},
    },
  });

  const prj002 = await prisma.projet.create({
    data: {
      ref: "PRJ-002", nom: "Habillage agences Attijariwafa Bank", client: "Attijariwafa Bank",
      description: "Renouvellement de l'habillage visuel de 8 agences bancaires selon la nouvelle charte graphique 2026. Vitrophanie, totems et enseignes extérieures.",
      responsable: "Mounir Tazi", statut: "En cours", priorite: "Normale",
      dateDebut: "2026-02-15", dateFin: "2026-04-30", budget: 180000, avancement: 70,
      factureRefs: JSON.stringify(["FAC-2026-028", "FAC-2026-029"]),
      materiaux: { create: [
        { articleRef: "ART-001", designation: "Vinyle adhésif blanc 1.52m", quantite: 20, coutUnit: 350 },
        { articleRef: "ART-004", designation: "Panneau Dibond 3mm blanc",   quantite: 16, coutUnit: 280 },
      ]},
      depenses: { create: [
        { label: "Déplacements agences", montant: 2800, date: "2026-03-10", categorie: "Transport" },
      ]},
    },
  });

  const prj003 = await prisma.projet.create({
    data: {
      ref: "PRJ-003", nom: "Signalétique réseau Maroc Telecom", client: "Maroc Telecom",
      description: "Mise à jour signalétique 12 agences région Casablanca-Settat selon nouvelle charte MT 2026.",
      responsable: "Samira El Idrissi", statut: "En retard", priorite: "Urgente",
      dateDebut: "2026-01-15", dateFin: "2026-03-31", budget: 320000, avancement: 55,
      factureRefs: JSON.stringify([]),
      materiaux: { create: [
        { articleRef: "ART-001", designation: "Vinyle adhésif blanc 1.52m",  quantite: 30, coutUnit: 350 },
        { articleRef: "ART-003", designation: "Profilé aluminium 3m",         quantite: 24, coutUnit: 120 },
        { articleRef: "ART-008", designation: "Transformateur 12V 150W",      quantite: 12, coutUnit: 180 },
      ]},
      depenses: { create: [
        { label: "Sous-traitance installation", montant: 15000, date: "2026-02-20", categorie: "Sous-traitance" },
        { label: "Location outillage",          montant: 2200,  date: "2026-03-05", categorie: "Matériel" },
      ]},
    },
  });

  const prj004 = await prisma.projet.create({
    data: {
      ref: "PRJ-004", nom: "Totem LED aéroport CMN", client: "Royal Air Maroc",
      description: "Conception et installation de 6 totems LED haute luminosité dans les zones départ et arrivée du terminal 1.",
      responsable: "Youssef Tahiri", statut: "Terminé", priorite: "Haute",
      dateDebut: "2026-01-01", dateFin: "2026-02-28", budget: 250000, avancement: 100,
      factureRefs: JSON.stringify(["FAC-2026-015", "FAC-2026-022"]),
      materiaux: { create: [
        { articleRef: "ART-007", designation: "LED SMD 5050 blanc froid", quantite: 3000, coutUnit: 2.5 },
        { articleRef: "ART-003", designation: "Profilé aluminium 3m",     quantite: 18,   coutUnit: 120 },
      ]},
      depenses: { create: [
        { label: "Badge sécurité aéroport", montant: 800, date: "2026-01-10", categorie: "Administratif" },
      ]},
    },
  });

  const prj005 = await prisma.projet.create({
    data: {
      ref: "PRJ-005", nom: "Panneau LED stade Casablanca", client: "Widad AC",
      description: "Fabrication et installation d'un panneau LED grand format 12m x 4m pour le stade de Casablanca.",
      responsable: "Karim Benali", statut: "Planifié", priorite: "Normale",
      dateDebut: "2026-05-01", dateFin: "2026-07-31", budget: 600000, avancement: 0,
      factureRefs: JSON.stringify([]),
    },
  });

  // ──────────────────────────────────────────────────────────────────────────
  // TÂCHES PROJETS
  // ──────────────────────────────────────────────────────────────────────────
  console.log('→ Tâches projets...');
  const [tch001, tch002, tch003, tch004, tch005,
         tch006, tch007, tch008,
         tch009, tch010, tch011] = await Promise.all([
    prisma.tacheProjet.create({ data: { ref: "TCH-001", nom: "Conception maquette signalétique", projetId: prj001.id, assigneA: "Karim Benali",     statut: "Terminé",  priorite: "Haute",   deadline: "2026-03-10", description: "Création des maquettes et validation client" } }),
    prisma.tacheProjet.create({ data: { ref: "TCH-002", nom: "Fabrication totems (x6)",           projetId: prj001.id, assigneA: "Mounir Tazi",     statut: "Terminé",  priorite: "Haute",   deadline: "2026-03-25", description: "Fabrication structure aluminium et intégration LED" } }),
    prisma.tacheProjet.create({ data: { ref: "TCH-003", nom: "Installation panneaux phase 1",     projetId: prj001.id, assigneA: "Karim Benali",    statut: "En cours", priorite: "Haute",   deadline: "2026-04-10", description: "Installation 40% des panneaux directionnels" } }),
    prisma.tacheProjet.create({ data: { ref: "TCH-004", nom: "Installation panneaux phase 2",     projetId: prj001.id, assigneA: "Youssef Tahiri", statut: "À faire",  priorite: "Normale", deadline: "2026-05-05", description: "Installation des 60% restants" } }),
    prisma.tacheProjet.create({ data: { ref: "TCH-005", nom: "Réception et validation finale",    projetId: prj001.id, assigneA: "Karim Benali",    statut: "À faire",  priorite: "Haute",   deadline: "2026-05-25", description: "Réception client et levée de réserves" } }),
    prisma.tacheProjet.create({ data: { ref: "TCH-006", nom: "Vitrophanie agences 1 à 4",        projetId: prj002.id, assigneA: "Rachid Amrani",   statut: "Terminé",  priorite: "Normale", deadline: "2026-03-15" } }),
    prisma.tacheProjet.create({ data: { ref: "TCH-007", nom: "Vitrophanie agences 5 à 8",        projetId: prj002.id, assigneA: "Rachid Amrani",   statut: "En cours", priorite: "Normale", deadline: "2026-04-20" } }),
    prisma.tacheProjet.create({ data: { ref: "TCH-008", nom: "Pose enseignes extérieures",       projetId: prj002.id, assigneA: "Mounir Tazi",     statut: "À faire",  priorite: "Haute",   deadline: "2026-04-28" } }),
    prisma.tacheProjet.create({ data: { ref: "TCH-009", nom: "Audit signalétique existante",     projetId: prj003.id, assigneA: "Samira El Idrissi", statut: "Terminé", priorite: "Haute",  deadline: "2026-02-01" } }),
    prisma.tacheProjet.create({ data: { ref: "TCH-010", nom: "Fabrication supports",             projetId: prj003.id, assigneA: "Mounir Tazi",     statut: "En cours", priorite: "Urgente", deadline: "2026-03-20" } }),
    prisma.tacheProjet.create({ data: { ref: "TCH-011", nom: "Installation réseau agences",      projetId: prj003.id, assigneA: "Samira El Idrissi", statut: "À faire", priorite: "Urgente", deadline: "2026-04-15" } }),
  ]);

  // ──────────────────────────────────────────────────────────────────────────
  // FEUILLE DE TEMPS
  // ──────────────────────────────────────────────────────────────────────────
  console.log('→ Feuille de temps...');
  await prisma.tempsEntry.createMany({ data: [
    { employeId: karim.id,   employeNom: "Karim Benali",     projetId: prj001.id, tacheId: tch001.id, heures: 8,  date: "2026-03-05", description: "Conception et maquettage",            tauxHoraire: 150 },
    { employeId: karim.id,   employeNom: "Karim Benali",     projetId: prj001.id, tacheId: tch001.id, heures: 6,  date: "2026-03-06", description: "Révisions maquette client",           tauxHoraire: 150 },
    { employeId: mounir.id,  employeNom: "Mounir Tazi",      projetId: prj001.id, tacheId: tch002.id, heures: 10, date: "2026-03-15", description: "Fabrication structure alu",           tauxHoraire: 120 },
    { employeId: mounir.id,  employeNom: "Mounir Tazi",      projetId: prj001.id, tacheId: tch002.id, heures: 10, date: "2026-03-16", description: "Intégration LED",                    tauxHoraire: 120 },
    { employeId: karim.id,   employeNom: "Karim Benali",     projetId: prj001.id, tacheId: tch003.id, heures: 9,  date: "2026-04-03", description: "Installation panneaux directionnels", tauxHoraire: 150 },
    { employeId: youssef.id, employeNom: "Youssef Tahiri",   projetId: prj001.id, tacheId: tch003.id, heures: 9,  date: "2026-04-03", description: "Aide installation",                  tauxHoraire: 120 },
    { employeId: rachid.id,  employeNom: "Rachid Amrani",    projetId: prj002.id, tacheId: tch006.id, heures: 8,  date: "2026-03-10", description: "Pose vitrophanie agences 1-2",        tauxHoraire: 110 },
    { employeId: rachid.id,  employeNom: "Rachid Amrani",    projetId: prj002.id, tacheId: tch006.id, heures: 8,  date: "2026-03-12", description: "Pose vitrophanie agences 3-4",        tauxHoraire: 110 },
    { employeId: rachid.id,  employeNom: "Rachid Amrani",    projetId: prj002.id, tacheId: tch007.id, heures: 7,  date: "2026-04-01", description: "Début agences 5-6",                  tauxHoraire: 110 },
    { employeId: samira.id,  employeNom: "Samira El Idrissi",projetId: prj003.id, tacheId: tch009.id, heures: 6,  date: "2026-01-20", description: "Audit signalétique Casablanca",       tauxHoraire: 130 },
    { employeId: mounir.id,  employeNom: "Mounir Tazi",      projetId: prj003.id, tacheId: tch010.id, heures: 8,  date: "2026-03-10", description: "Fabrication supports MT",             tauxHoraire: 120 },
    { employeId: youssef.id, employeNom: "Youssef Tahiri",   projetId: prj004.id,                     heures: 8,  date: "2026-01-20", description: "Installation totems T1",              tauxHoraire: 120 },
    { employeId: youssef.id, employeNom: "Youssef Tahiri",   projetId: prj004.id,                     heures: 8,  date: "2026-02-10", description: "Câblage et tests LED",                tauxHoraire: 120 },
    { employeId: karim.id,   employeNom: "Karim Benali",     projetId: prj004.id,                     heures: 5,  date: "2026-02-20", description: "Réception et validation",             tauxHoraire: 150 },
  ]});

  console.log('\n✅  Seeding complete!');
  console.log('   Clients        : 12');
  console.log('   Articles       : 16 (8 produits + 8 services)');
  console.log('   Mouvements stock: 5');
  console.log('   Employés       : 5');
  console.log('   Devis          : 5');
  console.log('   Commandes      : 3');
  console.log('   Factures       : 6');
  console.log('   Frais          : 10');
  console.log('   Interventions  : 5');
  console.log('   Tickets SAV    : 5');
  console.log('   Projets        : 5');
  console.log('   Tâches projets : 11');
  console.log('   Feuille temps  : 14 entrées');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
