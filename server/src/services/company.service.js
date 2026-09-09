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
  modalitesPaiement: '50 % à la commande, 50 % à la livraison.',
  smtpHost:  '',
  smtpPort:  '587',
  smtpUser:  '',
  smtpPass:  '',
  smtpActif: false,
  whatsappActif:   false,
  whatsappPhoneId: '',
  whatsappToken:   '',
  tauxDevises: [
    { code: 'EUR', taux: 10.85 },
    { code: 'USD', taux: 10.00 },
  ],
};

// Allowed fields to write (prevents overwriting system fields)
const ALLOWED = [
  'nom', 'ice', 'if_fiscal', 'rc', 'patente', 'cnss',
  'adresse', 'telephone', 'email', 'site', 'logoUrl',
  'devise', 'formatMontant', 'tauxTva', 'tauxDevises',
  'mentionsDevis', 'mentionsFacture', 'modalitesPaiement',
  'smtpHost', 'smtpPort', 'smtpUser', 'smtpPass', 'smtpActif',
  'whatsappActif', 'whatsappPhoneId', 'whatsappToken',
];

export const companyService = {
  async get() {
    const company = await prisma.company.findFirst();
    if (!company) return DEFAULTS;
    // Ne jamais renvoyer le mot de passe SMTP en clair — tous les utilisateurs
    // authentifiés peuvent lire /api/company. On expose seulement un booléen.
    const { smtpPass, whatsappToken, ...safe } = company;
    return {
      ...safe,
      tauxDevises: safe.tauxDevises ?? DEFAULTS.tauxDevises,
      modalitesPaiement: safe.modalitesPaiement ?? DEFAULTS.modalitesPaiement,
      smtpPassDefini: Boolean(smtpPass),
      whatsappTokenDefini: Boolean(whatsappToken),
    };
  },

  async upsert(data) {
    const clean = Object.fromEntries(
      Object.entries(data).filter(([k]) => ALLOWED.includes(k))
    );
    // GET ne renvoie ni smtpPass ni whatsappToken : un PUT sans nouvelle valeur
    // ne doit pas les effacer.
    if (clean.smtpPass === '' || clean.smtpPass == null) delete clean.smtpPass;
    if (clean.whatsappToken === '' || clean.whatsappToken == null) delete clean.whatsappToken;

    const existing = await prisma.company.findFirst();
    if (existing) {
      return prisma.company.update({ where: { id: existing.id }, data: clean });
    }
    return prisma.company.create({ data: { ...DEFAULTS, ...clean } });
  },
};
