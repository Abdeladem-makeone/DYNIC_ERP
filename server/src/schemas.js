import { z } from 'zod';

// ─── Helpers ──────────────────────────────────────────────────────────────────

const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}(T.*)?$/, 'Date invalide (YYYY-MM-DD attendu)').optional();
const positiveDecimal = z.union([z.number().positive(), z.string().regex(/^\d+(\.\d+)?$/)]);

// M5 — devise (ISO 4217) + taux de change (base / devise) optionnels, défaut MAD/1.
const devise     = z.string().trim().min(3).max(3).optional();
const tauxChange = z.union([z.number().positive(), z.string().regex(/^\d+(\.\d+)?$/)]).optional();
const pct0to100 = z.union([z.number().min(0).max(100), z.string().regex(/^\d+(\.\d+)?$/)]).optional();

const ligneSchema = z.object({
  ordre:        z.number().int().min(0).optional(),
  designation:  z.string().min(1, 'Désignation requise'),
  description:  z.string().optional(),
  quantite:     z.union([z.number().positive('Quantité doit être > 0'), z.string()]),
  unite:        z.string().optional().default('pcs'),
  prixUnitaire: z.preprocess(
    (v) => typeof v === 'string' ? parseFloat(v) : v,
    z.number().positive('Prix unitaire doit être > 0')
  ),
  remise:       z.union([z.number().min(0).max(100), z.string()]).optional().default(0),
  tva:          z.union([z.number().min(0).max(100), z.string()]).optional().default(20),
}).passthrough();

// ─── Clients ─────────────────────────────────────────────────────────────────

export const clientCreateSchema = z.object({
  nom:       z.string().min(1, 'Le nom est requis').max(200),
  type:      z.enum(['PARTICULIER', 'ENTREPRISE', 'PROFESSION_LIBERALE']).optional(),
  email:     z.string().email('Email invalide').optional().or(z.literal('')).optional(),
  telephone: z.string().optional(),
  adresse:   z.string().optional(),
  ville:     z.string().optional(),
  pays:      z.string().optional().default('Maroc'),
  ice:       z.string().optional(),
  notes:     z.string().optional(),
}).passthrough();

export const clientUpdateSchema = clientCreateSchema.partial();

// ─── Devis ───────────────────────────────────────────────────────────────────

export const devisCreateSchema = z.object({
  clientId:     z.string().min(1, 'Client requis'),
  objet:        z.string().max(500).optional(),
  date:         dateStr,
  validite:     dateStr,
  statut:       z.enum(['BROUILLON', 'ENVOYE', 'ACCEPTE', 'REFUSE', 'EXPIRE']).optional(),
  notes:        z.string().optional(),
  conditions:   z.string().optional(),
  conditionsVisibles: z.boolean().optional(),
  acompte:      positiveDecimal.optional(),
  devise:       devise,
  tauxChange:   tauxChange,
  remiseGlobal: pct0to100,
  lignes:       z.array(ligneSchema).min(1, 'Au moins une ligne est requise'),
}).passthrough();

export const devisUpdateSchema = devisCreateSchema.partial();

// ─── Commandes ───────────────────────────────────────────────────────────────

export const commandeCreateSchema = z.object({
  clientId:  z.string().min(1, 'Client requis'),
  objet:     z.string().max(500).optional(),
  date:      dateStr,
  livraison: dateStr,
  statut:    z.enum(['EN_ATTENTE', 'CONFIRMEE', 'EN_COURS', 'LIVREE', 'ANNULEE']).optional(),
  devise:    devise,
  tauxChange: tauxChange,
  notes:     z.string().optional(),
  lignes:    z.array(ligneSchema).min(1, 'Au moins une ligne est requise'),
}).passthrough();

export const commandeUpdateSchema = commandeCreateSchema.partial();

// Facturation d'une commande — solde (défaut), pourcentage, ou lignes choisies.
export const facturerSchema = z.object({
  mode:   z.enum(['solde', 'pourcentage', 'lignes']).optional(),
  valeur: z.union([z.number(), z.string().regex(/^\d+(\.\d+)?$/)]).optional(),
  lignes: z.array(z.object({
    ligneId:  z.string().min(1),
    quantite: z.union([z.number().positive(), z.string().regex(/^\d+(\.\d+)?$/)]),
  })).optional(),
}).passthrough();

// ─── Factures ────────────────────────────────────────────────────────────────

// LOG-6 — PARTIELLEMENT_PAYEE / PAYEE sont *dérivés* du règlement : non saisissables.
const factureStatutManuel = z.enum(['BROUILLON', 'ENVOYEE', 'EN_ATTENTE', 'EN_RETARD', 'ANNULEE']);

export const factureCreateSchema = z.object({
  clientId:  z.string().min(1, 'Client requis'),
  objet:     z.string().max(500).optional(),
  date:      dateStr,
  echeance:  dateStr,
  devise:    devise,
  tauxChange: tauxChange,
  statut:    factureStatutManuel.optional(),
  notes:     z.string().optional(),
  lignes:    z.array(ligneSchema).min(1, 'Au moins une ligne est requise'),
}).passthrough();

export const factureUpdateSchema = z.object({
  statut: factureStatutManuel.optional(),
  notes:  z.string().optional(),
  objet:  z.string().optional(),
  echeance: dateStr,
}).partial().passthrough();

// ─── Avoirs / notes de crédit (M2, LOG-4) ────────────────────────────────────

export const avoirCreateSchema = z.object({
  clientId:  z.string().min(1, 'Client requis'),
  factureId: z.string().optional(),
  motif:     z.string().max(500).optional(),
  date:      dateStr,
  notes:     z.string().optional(),
  devise:    devise,
  tauxChange: tauxChange,
  lignes:    z.array(ligneSchema).min(1, 'Au moins une ligne est requise'),
}).passthrough();

export const avoirFromFactureSchema = z.object({
  motif:  z.string().max(500).optional(),
  date:   dateStr,
  notes:  z.string().optional(),
  lignes: z.array(ligneSchema).optional(),
}).passthrough();

export const avoirUpdateSchema = z.object({
  statut: z.enum(['BROUILLON', 'EMIS', 'ANNULE']).optional(),
  motif:  z.string().max(500).optional(),
  notes:  z.string().optional(),
}).passthrough();

// ─── Pièces jointes (M12) ────────────────────────────────────────────────────

export const ENTITES_FICHIER = [
  'Client', 'Facture', 'Devis', 'Commande', 'Avoir', 'Depense',
  'Produit', 'Intervention', 'Projet', 'Employe',
];

export const fichierCreateSchema = z.object({
  nom:        z.string().min(1, 'Nom de fichier requis').max(255),
  entityType: z.enum(ENTITES_FICHIER),
  entityId:   z.string().min(1, 'entityId requis'),
  // data URL base64 : data:<mime>;base64,<...>
  data:       z.string().regex(/^data:[^;]+;base64,.+/, 'Attendu : data:<mime>;base64,<contenu>'),
}).passthrough();

// ─── RH — congés & contrats (M9) ─────────────────────────────────────────────

export const congeCreateSchema = z.object({
  employeId: z.string().min(1, 'Employé requis'),
  type:      z.enum(['CONGE_PAYE', 'MALADIE', 'SANS_SOLDE', 'RECUPERATION', 'AUTRE']).optional(),
  dateDebut: z.string().regex(/^\d{4}-\d{2}-\d{2}(T.*)?$/, 'Date invalide'),
  dateFin:   z.string().regex(/^\d{4}-\d{2}-\d{2}(T.*)?$/, 'Date invalide'),
  nbJours:   z.union([z.number().positive(), z.string().regex(/^\d+(\.\d+)?$/)]).optional(),
  motif:     z.string().max(500).optional(),
}).passthrough();

export const congeDecisionSchema = z.object({
  decision:    z.enum(['APPROUVE', 'REFUSE']),
  commentaire: z.string().max(500).optional(),
}).passthrough();

export const contratCreateSchema = z.object({
  employeId:      z.string().min(1, 'Employé requis'),
  type:           z.enum(['CDI', 'CDD', 'STAGE', 'INTERIM', 'FREELANCE']).optional(),
  dateDebut:      z.string().regex(/^\d{4}-\d{2}-\d{2}(T.*)?$/, 'Date invalide'),
  dateFin:        z.string().regex(/^\d{4}-\d{2}-\d{2}(T.*)?$/, 'Date invalide').optional(),
  salaireMensuel: z.union([z.number().nonnegative(), z.string().regex(/^\d+(\.\d+)?$/)]).optional(),
  poste:          z.string().max(120).optional(),
  tempsPartielPct: z.union([z.number().min(1).max(100), z.string().regex(/^\d+(\.\d+)?$/)]).optional(),
  fichierUrl:     z.string().optional(),
  actif:          z.boolean().optional(),
  notes:          z.string().optional(),
}).passthrough();

// ─── Factures fournisseurs / dettes (M10) ────────────────────────────────────

export const factureFournisseurCreateSchema = z.object({
  fournisseur:   z.string().min(1, 'Fournisseur requis'),
  fournisseurId: z.string().optional(),
  achatId:       z.string().optional(),
  refFournisseur: z.string().max(120).optional(),
  date:          dateStr,
  echeance:      dateStr,
  notes:         z.string().optional(),
  lignes:        z.array(ligneSchema).min(1, 'Au moins une ligne est requise'),
}).passthrough();

export const factureFournisseurUpdateSchema = z.object({
  statut:        z.enum(['A_PAYER', 'ANNULEE']).optional(),
  echeance:      dateStr,
  refFournisseur: z.string().max(120).optional(),
  notes:         z.string().optional(),
}).passthrough();

export const paiementFournisseurSchema = z.object({
  montant:   z.union([z.number().positive('Montant doit être > 0'), z.string().regex(/^\d+(\.\d+)?$/, 'Montant invalide')]),
  mode:      z.enum(['CASH', 'VIREMENT', 'CHEQUE', 'CARTE', 'MOBILE']).optional(),
  date:      z.string().regex(/^\d{4}-\d{2}-\d{2}(T.*)?$/, 'Date invalide').optional(),
  reference: z.string().optional(),
  notes:     z.string().optional(),
}).passthrough();

// ─── Paiements ───────────────────────────────────────────────────────────────

export const paiementSchema = z.object({
  montant:   z.union([z.number().positive('Montant doit être > 0'), z.string().regex(/^\d+(\.\d+)?$/, 'Montant invalide')]),
  // Aligné sur l'enum Prisma PaiementMode.
  mode:      z.enum(['CASH', 'VIREMENT', 'CHEQUE', 'CARTE', 'MOBILE'], { required_error: 'Mode de paiement requis' }),
  date:      z.string({ required_error: 'Date requise' }).regex(/^\d{4}-\d{2}-\d{2}(T.*)?$/, 'Date invalide'),
  reference: z.string().optional(),
  notes:     z.string().optional(),
}).passthrough();

// ─── Dépenses ────────────────────────────────────────────────────────────────

export const depenseCreateSchema = z.object({
  montant:     z.union([z.number().positive('Montant doit être > 0'), z.string().regex(/^\d+(\.\d+)?$/, 'Montant invalide')]),
  // Aligné sur l'enum Prisma DepenseCategorie.
  categorie:   z.enum([
    'SALAIRE', 'LOYER', 'MATERIEL', 'TRANSPORT', 'REPAS',
    'HOTEL', 'MARKETING', 'SOUS_TRAITANCE', 'IMPOTS', 'AUTRE',
  ]).optional(),
  date:        z.string({ required_error: 'Date requise' }).regex(/^\d{4}-\d{2}-\d{2}(T.*)?$/, 'Date invalide'),
  description: z.string().optional(),
  fournisseur: z.string().optional(),
  justificatif: z.string().optional(),
  employeId:   z.string().optional(),
  projetId:    z.string().optional(),
});   // strip par défaut : pas de `.passthrough()` — évite d'injecter des champs
      // inconnus (ex: `libelle`) directement dans Prisma.

// ─── Module Machines ─────────────────────────────────────────────────────────

const decimalStr = z.union([z.number().nonnegative(), z.string().regex(/^\d+(\.\d+)?$/)]);
const intStr     = z.union([z.number().int().nonnegative(), z.string().regex(/^\d+$/)]);

export const machineCreateSchema = z.object({
  nom:            z.string().min(1, 'Le nom de la machine est requis').max(200),
  type:           z.enum(['LASER_CO2', 'CNC_ROUTER', 'IMPRIMANTE_UV', 'GRAVEUR', 'AUTRE']).optional(),
  modele:         z.string().max(120).optional(),
  marque:         z.string().max(120).optional(),
  numeroSerie:    z.string().max(120).optional(),
  fournisseurId:  z.string().optional(),
  localisation:   z.string().max(200).optional(),
  surfaceTravail: z.string().max(60).optional(),
  puissance:      z.string().max(60).optional(),
  dateAchat:      dateStr,
  garantieFin:    dateStr,
  prixAchat:      decimalStr.optional(),
  tauxHoraire:    decimalStr.optional(),
  coutFeuille:    decimalStr.or(z.literal('')).optional().nullable(),
  coutPiece:      decimalStr.or(z.literal('')).optional().nullable(),
  actif:          z.boolean().optional(),
  notes:          z.string().optional(),
}).passthrough();

export const machineUpdateSchema = machineCreateSchema.partial();

export const machineComposantSchema = z.object({
  libelle:                  z.string().min(1, 'Le libellé est requis').max(200),
  produitId:               z.string().optional().nullable(),
  dureeVieHeures:          decimalStr.optional().nullable(),
  heuresDepuisRemplacement: decimalStr.optional(),
  stockMini:               decimalStr.optional(),
  dateDernierRemplacement:  dateStr,
  notes:                    z.string().optional(),
  actif:                    z.boolean().optional(),
}).passthrough();

export const jobProductionCreateSchema = z.object({
  titre:             z.string().min(1, 'Le titre est requis').max(200),
  machineId:         z.string().min(1, 'Machine requise'),
  projetId:          z.string().optional().nullable(),
  matierePremiereId: z.string().optional().nullable(),
  matiereLibre:      z.string().max(200).optional(),
  description:       z.string().optional(),
  epaisseurMm:       decimalStr.optional().nullable(),
  quantite:          intStr.optional(),
  longueurDecoupeM:  decimalStr.optional().nullable(),
  surfaceM2:         decimalStr.optional().nullable(),
  tempsEstimeMin:    intStr.optional().nullable(),
  tempsReelMin:      intStr.optional().nullable(),
  statut:            z.enum(['PLANIFIE', 'EN_COURS', 'TERMINE', 'ANNULE']).optional(),
  fichierUrl:        z.string().optional(),
  dateDebut:         dateStr,
  dateFin:           dateStr,
}).passthrough();

export const jobProductionUpdateSchema = jobProductionCreateSchema.partial();

export const decoupeCreateSchema = z.object({
  machineId:         z.string().min(1, 'Machine requise'),
  matierePremiereId: z.string().optional().nullable(),
  matiereLibre:      z.string().max(200).optional(),
  epaisseurMm:       z.union([z.number().positive('Épaisseur > 0'), z.string().regex(/^\d+(\.\d+)?$/)]),
  puissancePct:      intStr.optional().nullable(),
  vitesse:           intStr.optional().nullable(),
  passes:            intStr.optional(),
  coutM2:            decimalStr.optional().nullable(),
  coutMinute:        decimalStr.optional().nullable(),
  notes:             z.string().optional(),
}).passthrough();

export const decoupeUpdateSchema = decoupeCreateSchema.partial();
