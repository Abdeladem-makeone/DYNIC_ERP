/**
 * DYNIC ERP — prisma/seed.js  (câblé sur `npx prisma db seed`)
 * ─────────────────────────────────────────────────────────────────────────────
 * Données de démonstration CRM / Ventes / Finance / Services / Projets,
 * alignées sur le schéma actuel (enums + FK normalisées).
 *
 * Complémentaire de :
 *   - seed-admin.js        → rôle Admin + utilisateur admin
 *   - seed-referentiel.js  → stock_config (unités, catégories…)
 *   - seed-metier.js       → fournisseurs, matières, achats, produits composés
 *
 * Idempotent : upsert par clé unique + remplacement des lignes enfants.
 * Relançable sans erreur.
 */
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
const d = (s) => new Date(`${s}T00:00:00.000Z`);

/** Calcule sousTotal / montantTva / total + `ordre` & `total` par ligne. */
function totaux(lignes) {
  let sousTotal = 0;
  let montantTva = 0;
  const withTotals = lignes.map((l, i) => {
    const ht  = l.prixUnitaire * l.quantite * (1 - (l.remise || 0) / 100);
    const tva = ht * ((l.tva ?? 20) / 100);
    sousTotal  += ht;
    montantTva += tva;
    return { ...l, ordre: i, total: round2(ht) };
  });
  return {
    lignes:     withTotals,
    sousTotal:  round2(sousTotal),
    montantTva: round2(montantTva),
    total:      round2(sousTotal + montantTva),
  };
}

async function main() {
  console.log('🌱  Seed démo (CRM / Ventes / Finance / Services / Projets)…\n');

  // ── Rôle équipe (Employe.roleId est requis) ────────────────────────────────
  const roleEquipe = await prisma.role.upsert({
    where:  { nom: 'Équipe' },
    update: {},
    create: { nom: 'Équipe', description: 'Rôle par défaut — équipe terrain & commerciale', permissions: {} },
  });

  // ── Clients ───────────────────────────────────────────────────────────────
  console.log('→ Clients');
  const clientsData = [
    { nom: 'OCP Group',          email: 'achats@ocp.ma',            telephone: '0522 23 53 53', ville: 'Casablanca', adresse: '2 Rue Al Abtal, Hay Erraha',          type: 'ENTREPRISE', statut: 'CLIENT',   ice: '001987654000023', rc: '12345', formeJuridique: 'SA', capitalSocial: 8287500000 },
    { nom: 'Attijariwafa Bank',  email: 'travaux@attijariwafa.com', telephone: '0522 22 88 88', ville: 'Casablanca', adresse: '2 Boulevard Moulay Youssef',          type: 'ENTREPRISE', statut: 'CLIENT',   ice: '001789012000034', rc: '45612', formeJuridique: 'SA' },
    { nom: 'Royal Air Maroc',    email: 's.tazi@ram.ma',            telephone: '0520 08 08 00', ville: 'Casablanca', adresse: 'Aéroport International CMN',           type: 'ENTREPRISE', statut: 'CLIENT',   ice: '001654321000067', rc: '23111', formeJuridique: 'SA' },
    { nom: 'Marjane Holding',    email: 'travaux@marjane.ma',       telephone: '0522 96 20 00', ville: 'Casablanca', adresse: 'Twin Center, Tour Ouest',             type: 'ENTREPRISE', statut: 'CLIENT',   ice: '001234890000090', rc: '45678', formeJuridique: 'SA' },
    { nom: 'Inwi',               email: 'm.berrada@inwi.ma',        telephone: '0520 10 10 10', ville: 'Rabat',      adresse: '65 Rue Abou Faris Al Marini',        type: 'ENTREPRISE', statut: 'PROSPECT', ice: '001321456000089', rc: '33221', formeJuridique: 'SA' },
    { nom: 'Résidence Al Mansour', email: 'syndic@almansour.ma',    telephone: '06 12 34 56 78', ville: 'Rabat',     adresse: 'Avenue Mohammed VI',                type: 'ENTREPRISE', statut: 'CLIENT',   ice: '002345678900045', rc: '19087' },
  ];
  const clients = {};
  for (const c of clientsData) {
    const row = await prisma.client.upsert({
      where:  { ice: c.ice },
      update: c,
      create: c,
    });
    clients[c.nom] = row;
  }

  // ── Produits (catalogue vente : services + produits finis) ─────────────────
  console.log('→ Produits');
  const produitsData = [
    { reference: 'SRV-CONC', nom: 'Conception graphique',            type: 'SERVICE', categorie: 'Studio',      unite: 'forfait',  prix: 3500, tva: 20 },
    { reference: 'SRV-IMPR', nom: 'Impression grand format',         type: 'SERVICE', categorie: 'Production',   unite: 'm²',       prix: 85,   tva: 20 },
    { reference: 'SRV-DECO', nom: 'Découpe et finition',             type: 'SERVICE', categorie: 'Production',   unite: 'm²',       prix: 45,   tva: 20 },
    { reference: 'SRV-POSE', nom: 'Pose et installation',            type: 'SERVICE', categorie: 'Terrain',     unite: 'jour',     prix: 2500, tva: 20 },
    { reference: 'SRV-MONT', nom: 'Montage stand / structure',       type: 'SERVICE', categorie: 'Terrain',     unite: 'forfait',  prix: 5000, tva: 20 },
    { reference: 'SRV-TRAN', nom: 'Transport et livraison',          type: 'SERVICE', categorie: 'Logistique',  unite: 'forfait',  prix: 800,  tva: 20 },
    { reference: 'PF-VINYLE', nom: 'Vinyle adhésif blanc 1.52m',     type: 'PRODUIT_FINI', categorie: 'Matière', unite: 'rouleau', prix: 450, cout: 300, tva: 20, stockMin: 20 },
    { reference: 'PF-DIBOND', nom: 'Panneau Dibond 3mm blanc',       type: 'PRODUIT_FINI', categorie: 'Matière', unite: 'plaque',  prix: 350, cout: 240, tva: 20, stockMin: 10 },
    { reference: 'PF-ALU3M',  nom: 'Profilé aluminium 3m',           type: 'PRODUIT_FINI', categorie: 'Matière', unite: 'barre',   prix: 120, cout: 78,  tva: 20, stockMin: 30 },
    { reference: 'PF-LED50',  nom: 'LED SMD 5050 blanc froid (lot 100)', type: 'PRODUIT_FINI', categorie: 'Composant', unite: 'lot', prix: 95, cout: 55, tva: 20, stockMin: 500 },
  ];
  const produits = {};
  for (const p of produitsData) {
    const row = await prisma.produit.upsert({
      where:  { reference: p.reference },
      update: p,
      create: p,
    });
    produits[p.reference] = row;
  }

  // ── Employés ──────────────────────────────────────────────────────────────
  console.log('→ Employés');
  const employesData = [
    { nom: 'Benali',     prenom: 'Karim',   email: 'k.benali@dynic.ma',    telephone: '0661 23 45 67', poste: 'Chef de projet / Terrain', equipe: 'Terrain',     salaireHoraire: 150, dateEmbauche: d('2022-03-01') },
    { nom: 'Tazi',       prenom: 'Mounir',  email: 'm.tazi@dynic.ma',      telephone: '0662 34 56 78', poste: 'Technicien fabrication',   equipe: 'Atelier',     salaireHoraire: 120, dateEmbauche: d('2021-09-15') },
    { nom: 'Tahiri',     prenom: 'Youssef', email: 'y.tahiri@dynic.ma',    telephone: '0663 45 67 89', poste: 'Technicien terrain',       equipe: 'Terrain',     salaireHoraire: 120, dateEmbauche: d('2023-01-10') },
    { nom: 'El Idrissi', prenom: 'Samira',  email: 's.elidrissi@dynic.ma', telephone: '0665 67 89 01', poste: 'Responsable commerciale',  equipe: 'Commercial',  salaireHoraire: 130, dateEmbauche: d('2020-06-01') },
  ];
  const employes = {};
  for (const e of employesData) {
    const row = await prisma.employe.upsert({
      where:  { email: e.email },
      update: { ...e, roleId: roleEquipe.id },
      create: { ...e, roleId: roleEquipe.id },
    });
    employes[e.prenom] = row;
  }

  // ── Helper : upsert doc (devis/commande/facture) par numéro + lignes ──────
  async function upsertDevis(numero, base, lignes) {
    const t = totaux(lignes);
    const existing = await prisma.devis.findUnique({ where: { numero }, select: { id: true } });
    if (existing) await prisma.ligneDevis.deleteMany({ where: { devisId: existing.id } });
    return prisma.devis.upsert({
      where:  { numero },
      update: { ...base, sousTotal: t.sousTotal, montantTva: t.montantTva, total: t.total, lignes: { create: t.lignes } },
      create: { numero, ...base, sousTotal: t.sousTotal, montantTva: t.montantTva, total: t.total, lignes: { create: t.lignes } },
    });
  }
  async function upsertCommande(numero, base, lignes) {
    const t = totaux(lignes);
    const existing = await prisma.commande.findUnique({ where: { numero }, select: { id: true } });
    if (existing) await prisma.ligneCommande.deleteMany({ where: { commandeId: existing.id } });
    return prisma.commande.upsert({
      where:  { numero },
      update: { ...base, sousTotal: t.sousTotal, montantTva: t.montantTva, total: t.total, lignes: { create: t.lignes } },
      create: { numero, ...base, sousTotal: t.sousTotal, montantTva: t.montantTva, total: t.total, lignes: { create: t.lignes } },
    });
  }
  async function upsertFacture(numero, base, lignes, paiements = []) {
    const t = totaux(lignes);
    const montantPaye = round2(paiements.reduce((s, p) => s + p.montant, 0));
    const existing = await prisma.facture.findUnique({ where: { numero }, select: { id: true } });
    if (existing) {
      await prisma.ligneFacture.deleteMany({ where: { factureId: existing.id } });
      await prisma.paiement.deleteMany({ where: { factureId: existing.id } });
    }
    return prisma.facture.upsert({
      where:  { numero },
      update: { ...base, sousTotal: t.sousTotal, montantTva: t.montantTva, total: t.total, montantPaye,
                lignes: { create: t.lignes }, paiements: { create: paiements } },
      create: { numero, ...base, sousTotal: t.sousTotal, montantTva: t.montantTva, total: t.total, montantPaye,
                lignes: { create: t.lignes }, paiements: { create: paiements } },
    });
  }

  const L = (ref, designation, quantite, prixUnitaire, opts = {}) => ({
    produitId: produits[ref]?.id ?? null,
    designation, quantite, prixUnitaire,
    unite: produits[ref]?.unite ?? 'forfait',
    remise: opts.remise ?? 0,
    tva: opts.tva ?? 20,
  });

  // ── Devis ─────────────────────────────────────────────────────────────────
  console.log('→ Devis');
  const dv1 = await upsertDevis('DEV-0001', {
    clientId: clients['OCP Group'].id, statut: 'ACCEPTE',
    date: d('2026-01-10'), validite: d('2026-02-10'),
    objet: 'Signalétique complète site OCP Jorf Lasfar',
    conditions: 'Acompte 30% à la commande. Solde à réception.',
    acompte: 135000, remiseGlobal: 0,
  }, [
    L('SRV-CONC', 'Conception graphique signalétique', 1, 12000),
    L('SRV-IMPR', 'Impression grand format panneaux',   180, 85, { remise: 5 }),
    L('SRV-POSE', 'Pose et installation',               10, 2500),
    L('PF-ALU3M', 'Profilé aluminium 3m',               40, 120),
    L('PF-LED50', 'LED SMD 5050 blanc froid (lot 100)', 20, 95, { remise: 10 }),
  ]);

  const dv2 = await upsertDevis('DEV-0002', {
    clientId: clients['Attijariwafa Bank'].id, statut: 'ACCEPTE',
    date: d('2026-01-25'), validite: d('2026-02-25'),
    objet: 'Habillage 8 agences Attijariwafa Bank',
    conditions: 'Paiement 30 jours fin de mois.',
    acompte: 54000,
  }, [
    L('SRV-CONC', 'Conception graphique charte 2026', 1, 8000),
    L('PF-VINYLE', 'Vinyle adhésif blanc 1.52m',      20, 450),
    L('PF-DIBOND', 'Panneau Dibond 3mm blanc',        16, 350),
    L('SRV-POSE', 'Pose et installation (8 agences)', 6, 2500, { remise: 5 }),
  ]);

  await upsertDevis('DEV-0003', {
    clientId: clients['Inwi'].id, statut: 'ENVOYE',
    date: d('2026-03-20'), validite: d('2026-04-20'),
    objet: 'Remplacement totems agence Rabat Centre',
  }, [
    L('SRV-CONC', 'Conception nouvelle charte Inwi', 1, 5000),
    L('SRV-MONT', 'Fabrication et pose totems (x3)', 3, 8500),
    L('SRV-TRAN', 'Transport et livraison Rabat',    1, 800),
  ]);

  await upsertDevis('DEV-0004', {
    clientId: clients['Résidence Al Mansour'].id, statut: 'BROUILLON',
    date: d('2026-04-01'), validite: d('2026-05-01'),
    objet: 'Signalétique parties communes — Lot 2',
  }, [
    L('SRV-IMPR', 'Impression grand format', 60, 85, { remise: 8 }),
    L('SRV-POSE', 'Pose et installation',    4, 2500),
  ]);

  // ── Commandes (converties depuis devis acceptés) ──────────────────────────
  console.log('→ Commandes');
  const cmd1 = await upsertCommande('CMD-0001', {
    clientId: clients['OCP Group'].id, devisId: dv1.id, statut: 'EN_COURS',
    date: d('2026-01-18'), livraison: d('2026-05-30'),
    objet: 'Signalétique complète site OCP Jorf Lasfar', acompteRecu: 135000,
  }, [
    L('SRV-CONC', 'Conception graphique signalétique', 1, 12000),
    L('SRV-IMPR', 'Impression grand format panneaux',   180, 85, { remise: 5 }),
    L('SRV-POSE', 'Pose et installation',               10, 2500),
    L('PF-ALU3M', 'Profilé aluminium 3m',               40, 120),
    L('PF-LED50', 'LED SMD 5050 blanc froid (lot 100)', 20, 95, { remise: 10 }),
  ]);

  const cmd2 = await upsertCommande('CMD-0002', {
    clientId: clients['Attijariwafa Bank'].id, devisId: dv2.id, statut: 'CONFIRMEE',
    date: d('2026-02-05'), livraison: d('2026-04-30'),
    objet: 'Habillage 8 agences Attijariwafa Bank', acompteRecu: 54000,
  }, [
    L('SRV-CONC', 'Conception graphique charte 2026', 1, 8000),
    L('PF-VINYLE', 'Vinyle adhésif blanc 1.52m',      20, 450),
    L('PF-DIBOND', 'Panneau Dibond 3mm blanc',        16, 350),
    L('SRV-POSE', 'Pose et installation (8 agences)', 6, 2500, { remise: 5 }),
  ]);

  // ── Projets (créés avant les factures qui les référencent) ────────────────
  console.log('→ Projets / Tâches / Temps');
  const prj1 = await upsertProjet('PRJ-0001', {
    clientId: clients['OCP Group'].id, responsableId: employes['Karim'].id,
    nom: 'Signalétique OCP Jorf Lasfar',
    description: 'Conception, fabrication et pose de la signalétique complète du site industriel.',
    statut: 'EN_COURS', budget: 450000, progression: 45,
    dateDebut: d('2026-03-01'), dateFin: d('2026-05-30'),
  });
  const prj2 = await upsertProjet('PRJ-0002', {
    clientId: clients['Attijariwafa Bank'].id, responsableId: employes['Mounir'].id,
    nom: 'Habillage agences Attijariwafa Bank',
    description: 'Renouvellement habillage visuel de 8 agences — charte 2026.',
    statut: 'EN_COURS', budget: 180000, progression: 70,
    dateDebut: d('2026-02-15'), dateFin: d('2026-04-30'),
  });
  const prj3 = await upsertProjet('PRJ-0003', {
    clientId: clients['Royal Air Maroc'].id, responsableId: employes['Youssef'].id,
    nom: 'Totems LED aéroport CMN',
    description: '6 totems LED haute luminosité, zones départ et arrivée du terminal 1.',
    statut: 'TERMINE', budget: 250000, progression: 100,
    dateDebut: d('2026-01-01'), dateFin: d('2026-02-28'),
  });

  async function upsertProjet(numero, data) {
    return prisma.projet.upsert({ where: { numero }, update: data, create: { numero, ...data } });
  }

  // Tâches + temps (remplacés à chaque exécution)
  await prisma.temps.deleteMany({ where: { tache: { projet: { numero: { in: ['PRJ-0001', 'PRJ-0002', 'PRJ-0003'] } } } } });
  await prisma.tache.deleteMany({ where: { projet: { numero: { in: ['PRJ-0001', 'PRJ-0002', 'PRJ-0003'] } } } });

  const tachesData = [
    { projetId: prj1.id, employeId: employes['Karim'].id,   nom: 'Conception maquette signalétique', statut: 'TERMINEE',  priorite: 'HAUTE',   deadline: d('2026-03-10'), estimee: 16 },
    { projetId: prj1.id, employeId: employes['Mounir'].id,  nom: 'Fabrication totems (x6)',          statut: 'TERMINEE',  priorite: 'HAUTE',   deadline: d('2026-03-25'), estimee: 40 },
    { projetId: prj1.id, employeId: employes['Karim'].id,   nom: 'Installation panneaux phase 1',    statut: 'EN_COURS',  priorite: 'HAUTE',   deadline: d('2026-04-10'), estimee: 24 },
    { projetId: prj1.id, employeId: employes['Youssef'].id, nom: 'Installation panneaux phase 2',    statut: 'A_FAIRE',   priorite: 'NORMALE', deadline: d('2026-05-05'), estimee: 32 },
    { projetId: prj2.id, employeId: employes['Youssef'].id, nom: 'Vitrophanie agences 1 à 4',        statut: 'TERMINEE',  priorite: 'NORMALE', deadline: d('2026-03-15'), estimee: 24 },
    { projetId: prj2.id, employeId: employes['Youssef'].id, nom: 'Vitrophanie agences 5 à 8',        statut: 'EN_COURS',  priorite: 'NORMALE', deadline: d('2026-04-20'), estimee: 24 },
    { projetId: prj3.id, employeId: employes['Youssef'].id, nom: 'Câblage et tests LED',             statut: 'TERMINEE',  priorite: 'HAUTE',   deadline: d('2026-02-10'), estimee: 20 },
  ];
  const taches = [];
  for (const t of tachesData) taches.push(await prisma.tache.create({ data: t }));

  await prisma.temps.createMany({ data: [
    { tacheId: taches[0].id, employeId: employes['Karim'].id,   heures: 8, date: d('2026-03-05'), notes: 'Conception et maquettage' },
    { tacheId: taches[0].id, employeId: employes['Karim'].id,   heures: 6, date: d('2026-03-06'), notes: 'Révisions client' },
    { tacheId: taches[1].id, employeId: employes['Mounir'].id,  heures: 10, date: d('2026-03-15'), notes: 'Fabrication structure alu' },
    { tacheId: taches[1].id, employeId: employes['Mounir'].id,  heures: 10, date: d('2026-03-16'), notes: 'Intégration LED' },
    { tacheId: taches[2].id, employeId: employes['Karim'].id,   heures: 9, date: d('2026-04-03'), notes: 'Pose panneaux directionnels' },
    { tacheId: taches[2].id, employeId: employes['Youssef'].id, heures: 9, date: d('2026-04-03'), notes: 'Aide installation' },
    { tacheId: taches[4].id, employeId: employes['Youssef'].id, heures: 8, date: d('2026-03-10'), notes: 'Pose vitrophanie agences 1-2' },
    { tacheId: taches[5].id, employeId: employes['Youssef'].id, heures: 7, date: d('2026-04-01'), notes: 'Début agences 5-6' },
    { tacheId: taches[6].id, employeId: employes['Youssef'].id, heures: 8, date: d('2026-02-08'), notes: 'Câblage totems T1' },
  ]});

  // ── Factures + paiements ─────────────────────────────────────────────────
  console.log('→ Factures / Paiements');
  await upsertFacture('FAC-0001', {
    clientId: clients['Royal Air Maroc'].id, projetId: prj3.id, statut: 'PAYEE',
    date: d('2026-01-20'), echeance: d('2026-02-20'),
    objet: 'Acompte 50% — Totems LED CMN',
  }, [ L('SRV-MONT', 'Acompte 50% — Totems LED Terminal 1', 1, 125000) ],
     [ { montant: 150000, mode: 'VIREMENT', date: d('2026-01-22'), reference: 'VIR-2026-00045', notes: 'Acompte reçu' } ]);

  await upsertFacture('FAC-0002', {
    clientId: clients['Royal Air Maroc'].id, projetId: prj3.id, statut: 'PAYEE',
    date: d('2026-03-05'), echeance: d('2026-04-05'),
    objet: 'Solde 50% — Totems LED CMN',
  }, [ L('SRV-MONT', 'Solde 50% — Totems LED Terminal 1', 1, 125000) ],
     [ { montant: 150000, mode: 'VIREMENT', date: d('2026-03-08'), reference: 'VIR-2026-00082', notes: 'Solde réglé' } ]);

  await upsertFacture('FAC-0003', {
    clientId: clients['Attijariwafa Bank'].id, commandeId: cmd2.id, projetId: prj2.id,
    statut: 'PARTIELLEMENT_PAYEE', date: d('2026-02-28'), echeance: d('2026-03-31'),
    objet: 'Acompte 30% — Habillage agences ATW',
  }, [ L('SRV-CONC', 'Acompte 30% — Habillage 8 agences', 1, 54000) ],
     [ { montant: 40000, mode: 'CHEQUE', date: d('2026-03-03'), reference: 'CHQ-0345678' } ]);

  await upsertFacture('FAC-0004', {
    clientId: clients['OCP Group'].id, commandeId: cmd1.id, projetId: prj1.id,
    statut: 'EN_RETARD', date: d('2026-02-01'), echeance: d('2026-03-01'),
    objet: 'Acompte 30% — Signalétique OCP Jorf Lasfar',
  }, [ L('SRV-CONC', 'Acompte 30% — Signalétique OCP', 1, 135000) ]);

  // ── Dépenses ─────────────────────────────────────────────────────────────
  console.log('→ Dépenses');
  await prisma.depense.deleteMany({});
  await prisma.depense.createMany({ data: [
    { categorie: 'TRANSPORT',      montant: 650,   date: d('2026-04-03'), description: 'Carburant déplacement OCP Jorf Lasfar', statut: 'APPROUVEE',  projetId: prj1.id, employeId: employes['Karim'].id },
    { categorie: 'REPAS',          montant: 280,   date: d('2026-04-03'), description: 'Déjeuner équipe chantier OCP',          statut: 'EN_ATTENTE', projetId: prj1.id, employeId: employes['Karim'].id },
    { categorie: 'MATERIEL',       montant: 3500,  date: d('2026-03-15'), description: 'Location nacelle élévatrice',            statut: 'APPROUVEE',  projetId: prj1.id, employeId: employes['Mounir'].id },
    { categorie: 'TRANSPORT',      montant: 920,   date: d('2026-03-10'), description: 'Transport équipe agences Attijariwafa', statut: 'APPROUVEE',  projetId: prj2.id, employeId: employes['Youssef'].id },
    { categorie: 'SOUS_TRAITANCE', montant: 15000, date: d('2026-02-20'), description: 'Sous-traitance installation réseau',     statut: 'APPROUVEE',  fournisseur: 'SignaExpress' },
    { categorie: 'AUTRE',          montant: 800,   date: d('2026-01-10'), description: 'Badge sécurité aéroport CMN',            statut: 'REMBOURSEE', projetId: prj3.id, employeId: employes['Youssef'].id },
  ]});

  // ── Interventions + tickets SAV ──────────────────────────────────────────
  console.log('→ Interventions / Tickets SAV');
  const tk1 = await prisma.supportTicket.upsert({
    where:  { numero: 'SAV-0001' },
    update: {},
    create: {
      numero: 'SAV-0001', clientId: clients['Marjane Holding'].id, employeId: employes['Youssef'].id,
      statut: 'EN_COURS', priorite: 'URGENTE',
      sujet: 'Rétroéclairage éteint — enseigne entrée nord',
      message: 'Le rétroéclairage LED de l\'enseigne principale ne fonctionne plus. Panne totale.',
    },
  });
  await prisma.supportTicket.upsert({
    where:  { numero: 'SAV-0002' },
    update: {},
    create: {
      numero: 'SAV-0002', clientId: clients['Inwi'].id,
      statut: 'OUVERT', priorite: 'NORMALE',
      sujet: 'Devis remplacement totems agence Rabat',
      message: 'Les totems de l\'agence Rabat centre ont vieilli. Demande de devis pour remplacement.',
    },
  });

  await prisma.intervention.upsert({
    where:  { numero: 'INT-0001' },
    update: {},
    create: {
      numero: 'INT-0001', clientId: clients['OCP Group'].id, employeId: employes['Karim'].id,
      type: 'INSTALLATION', statut: 'EN_COURS', priorite: 'HAUTE',
      date: d('2026-04-03'), duree: 4,
      description: 'Installation panneaux signalétiques site OCP Jorf Lasfar',
      rapport: 'Accès site nécessite badge sécurité.',
    },
  });
  await prisma.intervention.upsert({
    where:  { numero: 'INT-0002' },
    update: {},
    create: {
      numero: 'INT-0002', clientId: clients['Marjane Holding'].id, employeId: employes['Youssef'].id,
      type: 'REPARATION', statut: 'PLANIFIEE', priorite: 'URGENTE',
      date: d('2026-04-04'), duree: 2, ticketId: tk1.id,
      description: 'Panneau enseigne défaillant — rétroéclairage éteint',
    },
  });
  await prisma.intervention.upsert({
    where:  { numero: 'INT-0003' },
    update: {},
    create: {
      numero: 'INT-0003', clientId: clients['Attijariwafa Bank'].id, employeId: employes['Mounir'].id,
      type: 'MAINTENANCE', statut: 'TERMINEE', priorite: 'NORMALE',
      date: d('2026-03-28'), duree: 5,
      description: 'Habillage vitrine agence Bd Mohammed V',
      rapport: 'Travaux réalisés hors horaires d\'ouverture. RAS.',
    },
  });

  // ── Présences (5 derniers jours ouvrés) ─────────────────────────────────
  console.log('→ Présences');
  const base = new Date();
  const jours = [];
  for (let i = 1; jours.length < 5; i++) {
    const dt = new Date(base); dt.setUTCDate(base.getUTCDate() - i); dt.setUTCHours(0, 0, 0, 0);
    if (dt.getUTCDay() !== 0 && dt.getUTCDay() !== 6) jours.push(dt);
  }
  for (const emp of Object.values(employes)) {
    for (const jour of jours) {
      const statut = Math.random() < 0.12 ? 'TELETRAVAIL' : 'PRESENT';
      await prisma.presence.upsert({
        where:  { employeId_date: { employeId: emp.id, date: jour } },
        update: { statut },
        create: {
          employeId: emp.id, date: jour, statut,
          entree: new Date(jour.getTime() + 9 * 3600_000),
          sortie: new Date(jour.getTime() + 18 * 3600_000),
        },
      });
    }
  }

  console.log('\n✅  Seed démo terminé.');
  console.log(`   Clients ${clientsData.length} · Produits ${produitsData.length} · Employés ${employesData.length}`);
  console.log('   Devis 4 · Commandes 2 · Factures 4 (+ paiements)');
  console.log('   Projets 3 · Tâches 7 · Temps 9 · Dépenses 6');
  console.log('   Interventions 3 · Tickets SAV 2 · Présences 5 j/employé');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
