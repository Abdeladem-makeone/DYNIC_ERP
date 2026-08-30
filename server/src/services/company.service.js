import { prisma } from '../db.js';

const DEFAULTS = {
  nom:            'Mon Entreprise',
  ice:            '',
  if_fiscal:      '',
  rc:             '',
  patente:        '',
  cnss:           '',
  adresse:        '',
  telephone:      '',
  email:          '',
  site:           '',
  logoUrl:        null,
  devise:         'MAD',
  formatMontant:  'fr-MA',
  tauxTva: [
    { label: 'TVA standard', value: '20', actif: true },
    { label: 'TVA réduite',  value: '14', actif: true },
    { label: 'TVA réduite',  value: '10', actif: true },
    { label: 'Exonéré',      value: '0',  actif: true },
  ],
  mentionsDevis:   "Ce devis est valable 30 jours à compter de sa date d'émission.",
  mentionsFacture: 'Tout retard de paiement entraîne des pénalités conformément à la loi.',
  smtpHost:  '',
  smtpPort:  '587',
  smtpUser:  '',
  smtpPass:  '',
  smtpActif: false,
};

// Allowed fields to write (prevents overwriting system fields)
const ALLOWED = [
  'nom', 'ice', 'if_fiscal', 'rc', 'patente', 'cnss',
  'adresse', 'telephone', 'email', 'site', 'logoUrl',
  'devise', 'formatMontant', 'tauxTva',
  'mentionsDevis', 'mentionsFacture',
  'smtpHost', 'smtpPort', 'smtpUser', 'smtpPass', 'smtpActif',
];

export const companyService = {
  async get() {
    const company = await prisma.company.findFirst();
    return company ?? DEFAULTS;
  },

  async upsert(data) {
    const clean = Object.fromEntries(
      Object.entries(data).filter(([k]) => ALLOWED.includes(k))
    );

    const existing = await prisma.company.findFirst();
    if (existing) {
      return prisma.company.update({ where: { id: existing.id }, data: clean });
    }
    return prisma.company.create({ data: { ...DEFAULTS, ...clean } });
  },
};
