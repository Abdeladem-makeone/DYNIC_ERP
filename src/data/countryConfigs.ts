// ─── Configurations pays pour le wizard de setup ─────────────────────────────

export type PlanComptableEntry = {
  code: string;
  nom: string;
  type: 'actif' | 'passif' | 'charge' | 'produit' | 'tresorerie' | 'capitaux';
  classe: string; // "1" | "2" | ... | "7"
};

export type CountryConfig = {
  code: string;          // ISO 3166-1 alpha-2
  flag: string;
  nom: { fr: string; en: string; ar: string; es: string };
  langueParDefaut: string;   // code i18n
  devise: string;            // ISO 4217
  deviseSymbole: string;
  fuseau: string;            // IANA timezone
  fuseauOffset: string;      // affichage "+1" | "-5" etc.
  planComptableNom: string | null;   // "CGNC" | "PCG" | null
  planComptable: PlanComptableEntry[];
  i18nLocale: string;        // pour Intl.* (dates, montants)
  // Ajustement ±h — Maroc change parfois son heure (Ramadan, DST)
  fuseauAjustable?: boolean;
};

// ─── Plan Comptable Marocain (CGNC) ──────────────────────────────────────────

const CGNC_MA: PlanComptableEntry[] = [
  // Classe 1 — Comptes de financement permanent
  { code: '1111', nom: 'Capital social',                    type: 'capitaux',  classe: '1' },
  { code: '1181', nom: 'Résultats nets en instance d\'affectation', type: 'capitaux', classe: '1' },
  { code: '1411', nom: 'Emprunts obligataires',             type: 'passif',    classe: '1' },
  { code: '1481', nom: 'Dettes de financement diverses',    type: 'passif',    classe: '1' },
  // Classe 2 — Actif immobilisé
  { code: '2210', nom: 'Immobilisations en non-valeurs',    type: 'actif',     classe: '2' },
  { code: '2310', nom: 'Immobilisations incorporelles',     type: 'actif',     classe: '2' },
  { code: '2340', nom: 'Immobilisations corporelles',       type: 'actif',     classe: '2' },
  { code: '2410', nom: 'Titres de participation',           type: 'actif',     classe: '2' },
  // Classe 3 — Actif circulant (hors trésorerie)
  { code: '3111', nom: 'Marchandises',                      type: 'actif',     classe: '3' },
  { code: '3121', nom: 'Matières premières',                type: 'actif',     classe: '3' },
  { code: '3411', nom: 'Clients',                           type: 'actif',     classe: '3' },
  { code: '3421', nom: 'Clients — effets à recevoir',       type: 'actif',     classe: '3' },
  { code: '3423', nom: 'Clients — retenues de garantie',    type: 'actif',     classe: '3' },
  { code: '3441', nom: 'Personnel — débiteur',              type: 'actif',     classe: '3' },
  { code: '3455', nom: 'État — TVA récupérable',            type: 'actif',     classe: '3' },
  { code: '3456', nom: 'État — créances fiscales',          type: 'actif',     classe: '3' },
  // Classe 4 — Passif circulant (hors trésorerie)
  { code: '4411', nom: 'Fournisseurs',                      type: 'passif',    classe: '4' },
  { code: '4415', nom: 'Fournisseurs — effets à payer',     type: 'passif',    classe: '4' },
  { code: '4431', nom: 'Clients créditeurs',                type: 'passif',    classe: '4' },
  { code: '4441', nom: 'Personnel — créditeur',             type: 'passif',    classe: '4' },
  { code: '4443', nom: 'Organismes sociaux',                type: 'passif',    classe: '4' },
  { code: '4452', nom: 'État — impôts sur les bénéfices',   type: 'passif',    classe: '4' },
  { code: '4455', nom: 'État — TVA facturée',               type: 'passif',    classe: '4' },
  { code: '4458', nom: 'État — autres impôts',              type: 'passif',    classe: '4' },
  // Classe 5 — Trésorerie
  { code: '5141', nom: 'Banques — CCP débiteurs',           type: 'tresorerie', classe: '5' },
  { code: '5161', nom: 'Caisse',                            type: 'tresorerie', classe: '5' },
  // Classe 6 — Charges
  { code: '6111', nom: 'Achats de marchandises',            type: 'charge',    classe: '6' },
  { code: '6121', nom: 'Achats de matières premières',      type: 'charge',    classe: '6' },
  { code: '6141', nom: 'Achats de travaux, études, prestations', type: 'charge', classe: '6' },
  { code: '6161', nom: 'Achats non stockés de matières',    type: 'charge',    classe: '6' },
  { code: '6171', nom: 'Achats d\'emballages',              type: 'charge',    classe: '6' },
  { code: '6211', nom: 'Transports sur achats',             type: 'charge',    classe: '6' },
  { code: '6271', nom: 'Frais de personnel',                type: 'charge',    classe: '6' },
  { code: '6311', nom: 'Charges financières',               type: 'charge',    classe: '6' },
  { code: '6551', nom: 'Dotations aux amortissements',      type: 'charge',    classe: '6' },
  { code: '6561', nom: 'Dotations aux provisions',          type: 'charge',    classe: '6' },
  // Classe 7 — Produits
  { code: '7111', nom: 'Ventes de marchandises',            type: 'produit',   classe: '7' },
  { code: '7121', nom: 'Ventes de biens produits',          type: 'produit',   classe: '7' },
  { code: '7131', nom: 'Ventes de travaux et services',     type: 'produit',   classe: '7' },
  { code: '7141', nom: 'Variation de stocks produits',      type: 'produit',   classe: '7' },
  { code: '7311', nom: 'Produits financiers',               type: 'produit',   classe: '7' },
  { code: '7511', nom: 'Produits non courants',             type: 'produit',   classe: '7' },
];

// ─── Plan Comptable Français (PCG) ───────────────────────────────────────────

const PCG_FR: PlanComptableEntry[] = [
  // Classe 1 — Comptes de capitaux
  { code: '101',   nom: 'Capital',                           type: 'capitaux',  classe: '1' },
  { code: '164',   nom: 'Emprunts auprès des établissements de crédit', type: 'passif', classe: '1' },
  // Classe 2 — Comptes d'immobilisations
  { code: '205',   nom: 'Concessions, brevets, licences',    type: 'actif',     classe: '2' },
  { code: '211',   nom: 'Terrains',                          type: 'actif',     classe: '2' },
  { code: '215',   nom: 'Installations techniques',          type: 'actif',     classe: '2' },
  // Classe 3 — Comptes de stocks
  { code: '370',   nom: 'Stocks de marchandises',            type: 'actif',     classe: '3' },
  // Classe 4 — Comptes de tiers
  { code: '401',   nom: 'Fournisseurs',                      type: 'passif',    classe: '4' },
  { code: '411',   nom: 'Clients',                           type: 'actif',     classe: '4' },
  { code: '421',   nom: 'Personnel — rémunérations dues',    type: 'passif',    classe: '4' },
  { code: '431',   nom: 'Sécurité sociale',                  type: 'passif',    classe: '4' },
  { code: '4456',  nom: 'Taxes sur chiffre d\'affaires déductibles', type: 'actif', classe: '4' },
  { code: '4457',  nom: 'Taxes sur chiffre d\'affaires collectées',  type: 'passif', classe: '4' },
  { code: '444',   nom: 'État — impôts sur les bénéfices',   type: 'passif',    classe: '4' },
  // Classe 5 — Comptes financiers
  { code: '512',   nom: 'Banques',                           type: 'tresorerie', classe: '5' },
  { code: '530',   nom: 'Caisse',                            type: 'tresorerie', classe: '5' },
  // Classe 6 — Comptes de charges
  { code: '601',   nom: 'Achats de matières premières',      type: 'charge',    classe: '6' },
  { code: '607',   nom: 'Achats de marchandises',            type: 'charge',    classe: '6' },
  { code: '641',   nom: 'Rémunérations du personnel',        type: 'charge',    classe: '6' },
  { code: '661',   nom: 'Charges d\'intérêts',               type: 'charge',    classe: '6' },
  { code: '681',   nom: 'Dotations aux amortissements',      type: 'charge',    classe: '6' },
  // Classe 7 — Comptes de produits
  { code: '701',   nom: 'Ventes de produits finis',          type: 'produit',   classe: '7' },
  { code: '707',   nom: 'Ventes de marchandises',            type: 'produit',   classe: '7' },
  { code: '708',   nom: 'Produits des activités annexes',    type: 'produit',   classe: '7' },
  { code: '761',   nom: 'Produits de participations',        type: 'produit',   classe: '7' },
];

// ─── Plan Comptable Espagnol (PGC) ───────────────────────────────────────────

const PGC_ES: PlanComptableEntry[] = [
  { code: '100',  nom: 'Capital social',                     type: 'capitaux',  classe: '1' },
  { code: '170',  nom: 'Deudas a largo plazo con entidades de crédito', type: 'passif', classe: '1' },
  { code: '210',  nom: 'Terrenos y bienes naturales',        type: 'actif',     classe: '2' },
  { code: '300',  nom: 'Mercaderías',                        type: 'actif',     classe: '3' },
  { code: '400',  nom: 'Proveedores',                        type: 'passif',    classe: '4' },
  { code: '430',  nom: 'Clientes',                           type: 'actif',     classe: '4' },
  { code: '472',  nom: 'Hacienda pública, IVA soportado',    type: 'actif',     classe: '4' },
  { code: '477',  nom: 'Hacienda pública, IVA repercutido',  type: 'passif',    classe: '4' },
  { code: '572',  nom: 'Bancos e instituciones de crédito',  type: 'tresorerie', classe: '5' },
  { code: '570',  nom: 'Caja',                               type: 'tresorerie', classe: '5' },
  { code: '600',  nom: 'Compras de mercaderías',             type: 'charge',    classe: '6' },
  { code: '640',  nom: 'Sueldos y salarios',                 type: 'charge',    classe: '6' },
  { code: '700',  nom: 'Ventas de mercaderías',              type: 'produit',   classe: '7' },
  { code: '705',  nom: 'Prestaciones de servicios',          type: 'produit',   classe: '7' },
];

// ─── GAAP simplifié (USA) ─────────────────────────────────────────────────────

const GAAP_US: PlanComptableEntry[] = [
  { code: '1000', nom: 'Cash and Cash Equivalents',          type: 'tresorerie', classe: '1' },
  { code: '1100', nom: 'Accounts Receivable',                type: 'actif',     classe: '1' },
  { code: '1200', nom: 'Inventory',                          type: 'actif',     classe: '1' },
  { code: '1500', nom: 'Property, Plant & Equipment',        type: 'actif',     classe: '1' },
  { code: '2000', nom: 'Accounts Payable',                   type: 'passif',    classe: '2' },
  { code: '2100', nom: 'Short-term Debt',                    type: 'passif',    classe: '2' },
  { code: '2500', nom: 'Long-term Debt',                     type: 'passif',    classe: '2' },
  { code: '3000', nom: 'Common Stock',                       type: 'capitaux',  classe: '3' },
  { code: '3100', nom: 'Retained Earnings',                  type: 'capitaux',  classe: '3' },
  { code: '4000', nom: 'Revenue',                            type: 'produit',   classe: '4' },
  { code: '5000', nom: 'Cost of Goods Sold',                 type: 'charge',    classe: '5' },
  { code: '6000', nom: 'Operating Expenses',                 type: 'charge',    classe: '6' },
  { code: '6100', nom: 'Payroll Expense',                    type: 'charge',    classe: '6' },
  { code: '6200', nom: 'Rent Expense',                       type: 'charge',    classe: '6' },
  { code: '7000', nom: 'Other Income',                       type: 'produit',   classe: '7' },
];

// ─── Configs par pays ─────────────────────────────────────────────────────────

export const COUNTRY_CONFIGS: Record<string, CountryConfig> = {
  MA: {
    code: 'MA', flag: '🇲🇦',
    nom: { fr: 'Maroc', en: 'Morocco', ar: 'المغرب', es: 'Marruecos' },
    langueParDefaut: 'fr',
    devise: 'MAD', deviseSymbole: 'د.م.',
    fuseau: 'Africa/Casablanca', fuseauOffset: '+1',
    planComptableNom: 'CGNC',
    planComptable: CGNC_MA,
    i18nLocale: 'fr-MA',
    fuseauAjustable: true,
  },
  FR: {
    code: 'FR', flag: '🇫🇷',
    nom: { fr: 'France', en: 'France', ar: 'فرنسا', es: 'Francia' },
    langueParDefaut: 'fr',
    devise: 'EUR', deviseSymbole: '€',
    fuseau: 'Europe/Paris', fuseauOffset: '+1',
    planComptableNom: 'PCG',
    planComptable: PCG_FR,
    i18nLocale: 'fr-FR',
  },
  ES: {
    code: 'ES', flag: '🇪🇸',
    nom: { fr: 'Espagne', en: 'Spain', ar: 'إسبانيا', es: 'España' },
    langueParDefaut: 'es',
    devise: 'EUR', deviseSymbole: '€',
    fuseau: 'Europe/Madrid', fuseauOffset: '+1',
    planComptableNom: 'PGC',
    planComptable: PGC_ES,
    i18nLocale: 'es-ES',
  },
  US: {
    code: 'US', flag: '🇺🇸',
    nom: { fr: 'États-Unis', en: 'United States', ar: 'الولايات المتحدة', es: 'Estados Unidos' },
    langueParDefaut: 'en',
    devise: 'USD', deviseSymbole: '$',
    fuseau: 'America/New_York', fuseauOffset: '-5',
    planComptableNom: 'US-GAAP',
    planComptable: GAAP_US,
    i18nLocale: 'en-US',
  },
  GB: {
    code: 'GB', flag: '🇬🇧',
    nom: { fr: 'Royaume-Uni', en: 'United Kingdom', ar: 'المملكة المتحدة', es: 'Reino Unido' },
    langueParDefaut: 'en',
    devise: 'GBP', deviseSymbole: '£',
    fuseau: 'Europe/London', fuseauOffset: '+0',
    planComptableNom: null,
    planComptable: [],
    i18nLocale: 'en-GB',
  },
  DZ: {
    code: 'DZ', flag: '🇩🇿',
    nom: { fr: 'Algérie', en: 'Algeria', ar: 'الجزائر', es: 'Argelia' },
    langueParDefaut: 'ar',
    devise: 'DZD', deviseSymbole: 'دج',
    fuseau: 'Africa/Algiers', fuseauOffset: '+1',
    planComptableNom: 'PCN',
    planComptable: [], // Prêt pour ajout futur
    i18nLocale: 'ar-DZ',
  },
  TN: {
    code: 'TN', flag: '🇹🇳',
    nom: { fr: 'Tunisie', en: 'Tunisia', ar: 'تونس', es: 'Túnez' },
    langueParDefaut: 'ar',
    devise: 'TND', deviseSymbole: 'د.ت',
    fuseau: 'Africa/Tunis', fuseauOffset: '+1',
    planComptableNom: 'SCE',
    planComptable: [],
    i18nLocale: 'ar-TN',
  },
  SA: {
    code: 'SA', flag: '🇸🇦',
    nom: { fr: 'Arabie Saoudite', en: 'Saudi Arabia', ar: 'المملكة العربية السعودية', es: 'Arabia Saudita' },
    langueParDefaut: 'ar',
    devise: 'SAR', deviseSymbole: 'ر.س',
    fuseau: 'Asia/Riyadh', fuseauOffset: '+3',
    planComptableNom: 'SOCPA',
    planComptable: [],
    i18nLocale: 'ar-SA',
    fuseauAjustable: true,
  },
  AE: {
    code: 'AE', flag: '🇦🇪',
    nom: { fr: 'Émirats arabes unis', en: 'United Arab Emirates', ar: 'الإمارات العربية المتحدة', es: 'Emiratos Árabes Unidos' },
    langueParDefaut: 'ar',
    devise: 'AED', deviseSymbole: 'د.إ',
    fuseau: 'Asia/Dubai', fuseauOffset: '+4',
    planComptableNom: null,
    planComptable: [],
    i18nLocale: 'ar-AE',
  },
  CA: {
    code: 'CA', flag: '🇨🇦',
    nom: { fr: 'Canada', en: 'Canada', ar: 'كندا', es: 'Canadá' },
    langueParDefaut: 'fr',
    devise: 'CAD', deviseSymbole: 'CA$',
    fuseau: 'America/Toronto', fuseauOffset: '-5',
    planComptableNom: null,
    planComptable: [],
    i18nLocale: 'fr-CA',
  },
  BE: {
    code: 'BE', flag: '🇧🇪',
    nom: { fr: 'Belgique', en: 'Belgium', ar: 'بلجيكا', es: 'Bélgica' },
    langueParDefaut: 'fr',
    devise: 'EUR', deviseSymbole: '€',
    fuseau: 'Europe/Brussels', fuseauOffset: '+1',
    planComptableNom: 'PCMN',
    planComptable: [],
    i18nLocale: 'fr-BE',
  },
  CH: {
    code: 'CH', flag: '🇨🇭',
    nom: { fr: 'Suisse', en: 'Switzerland', ar: 'سويسرا', es: 'Suiza' },
    langueParDefaut: 'fr',
    devise: 'CHF', deviseSymbole: 'CHF',
    fuseau: 'Europe/Zurich', fuseauOffset: '+1',
    planComptableNom: 'CO',
    planComptable: [],
    i18nLocale: 'fr-CH',
  },
};

/** Liste triée pour le Select — d'abord MA, FR, ES, US puis le reste alphabétique */
export const COUNTRY_LIST = [
  COUNTRY_CONFIGS['MA'],
  COUNTRY_CONFIGS['FR'],
  COUNTRY_CONFIGS['ES'],
  COUNTRY_CONFIGS['US'],
  COUNTRY_CONFIGS['GB'],
  COUNTRY_CONFIGS['BE'],
  COUNTRY_CONFIGS['CH'],
  COUNTRY_CONFIGS['CA'],
  COUNTRY_CONFIGS['DZ'],
  COUNTRY_CONFIGS['TN'],
  COUNTRY_CONFIGS['SA'],
  COUNTRY_CONFIGS['AE'],
].filter(Boolean) as CountryConfig[];

/** Résout l'offset UTC final avec l'ajustement ±h */
export function resolveOffset(baseOffset: string, adjust: number): string {
  const base = parseInt(baseOffset, 10);
  const total = base + adjust;
  if (total === 0) return '+0';
  return total > 0 ? `+${total}` : `${total}`;
}
