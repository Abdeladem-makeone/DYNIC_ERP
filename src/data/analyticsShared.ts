// ─── Source de données partagée : Analyse & Rapports ─────────────────────────

// ─── CA + Dépenses mensuels (12 mois glissants) ───────────────────────────────

export interface MoisData {
  mois: string;
  ca: number;
  depenses: number;
  marge: number;
  caFacture: number; // CA réellement facturé (payé)
}

export const MONTHLY_DATA: MoisData[] = [
  { mois: "Avr 25", ca: 280000, depenses: 195000, marge: 85000, caFacture: 260000 },
  { mois: "Mai 25", ca: 320000, depenses: 210000, marge: 110000, caFacture: 305000 },
  { mois: "Jun 25", ca: 290000, depenses: 198000, marge: 92000, caFacture: 275000 },
  { mois: "Jul 25", ca: 185000, depenses: 162000, marge: 23000, caFacture: 170000 },
  { mois: "Aoû 25", ca: 215000, depenses: 175000, marge: 40000, caFacture: 198000 },
  { mois: "Sep 25", ca: 345000, depenses: 225000, marge: 120000, caFacture: 328000 },
  { mois: "Oct 25", ca: 420000, depenses: 262000, marge: 158000, caFacture: 410000 },
  { mois: "Nov 25", ca: 385000, depenses: 248000, marge: 137000, caFacture: 370000 },
  { mois: "Déc 25", ca: 458000, depenses: 285000, marge: 173000, caFacture: 445000 },
  { mois: "Jan 26", ca: 525000, depenses: 312000, marge: 213000, caFacture: 500000 },
  { mois: "Fév 26", ca: 492000, depenses: 298000, marge: 194000, caFacture: 465000 },
  { mois: "Mar 26", ca: 582000, depenses: 342000, marge: 240000, caFacture: 540000 },
];

// CA avril 2026 en cours
export const CA_MOIS_EN_COURS = 248000;
export const DEP_MOIS_EN_COURS = 148000;

// ─── Répartition CA par type de prestation ────────────────────────────────────

export const CA_PAR_SERVICE = [
  { service: "Conception graphique", ca: 185000, color: "#6366f1" },
  { service: "Impression grand format", ca: 342000, color: "#14b8a6" },
  { service: "Installation terrain", ca: 268000, color: "#f59e0b" },
  { service: "Signalétique LED", ca: 420000, color: "#10b981" },
  { service: "Habillage véhicule", ca: 95000, color: "#8b5cf6" },
  { service: "Maintenance SAV", ca: 72000, color: "#ef4444" },
];

// ─── Interventions par type (données réelles simulées) ────────────────────────

export const INT_PAR_TYPE = [
  { type: "Installation", count: 42, color: "#14b8a6" },
  { type: "SAV",          count: 31, color: "#f59e0b" },
  { type: "Maintenance",  count: 18, color: "#6366f1" },
];

// ─── Prévisions (6 mois) ──────────────────────────────────────────────────────

export interface PrevisionMois {
  mois: string;
  optimiste: number;
  realiste: number;
  critique: number;
  depPrev: number;
}

// Base : Mar 26 = 582 K
// Optimiste : +15%/mois, Réaliste : +7%, Critique : −5% (saison + concurrence)
// Juillet/Août : correction saisonnière appliquée
export const PREVISIONS: PrevisionMois[] = [
  { mois: "Avr 26", optimiste: 670000, realiste: 623000, critique: 553000, depPrev: 372000 },
  { mois: "Mai 26", optimiste: 770000, realiste: 667000, critique: 525000, depPrev: 395000 },
  { mois: "Jun 26", optimiste: 885000, realiste: 713000, critique: 499000, depPrev: 418000 },
  { mois: "Jul 26", optimiste: 620000, realiste: 570000, critique: 399000, depPrev: 340000 },
  { mois: "Aoû 26", optimiste: 713000, realiste: 610000, critique: 379000, depPrev: 362000 },
  { mois: "Sep 26", optimiste: 820000, realiste: 652000, critique: 360000, depPrev: 388000 },
];

// ─── Charge de travail prévision ─────────────────────────────────────────────

export const CHARGE_PREV = [
  { mois: "Avr 26", interventions: 22, projets: 5, heuresMO: 680 },
  { mois: "Mai 26", interventions: 25, projets: 6, heuresMO: 760 },
  { mois: "Jun 26", interventions: 28, projets: 7, heuresMO: 840 },
  { mois: "Jul 26", interventions: 18, projets: 5, heuresMO: 560 },
  { mois: "Aoû 26", interventions: 20, projets: 5, heuresMO: 600 },
  { mois: "Sep 26", interventions: 26, projets: 8, heuresMO: 780 },
];

// ─── Activité récente ─────────────────────────────────────────────────────────

export const RECENT_FACTURES = [
  { ref: "FAC-2026-031", client: "OCP Group",          montant: 162000, statut: "Payée",     date: "2026-04-02" },
  { ref: "FAC-2026-029", client: "Attijariwafa Bank",  montant: 91200,  statut: "Envoyée",   date: "2026-04-01" },
  { ref: "FAC-2026-032", client: "Maroc Telecom",      montant: 115200, statut: "En retard", date: "2026-02-15" },
  { ref: "FAC-2026-028", client: "Attijariwafa Bank",  montant: 64800,  statut: "Payée",     date: "2026-02-28" },
  { ref: "FAC-2026-022", client: "Royal Air Maroc",    montant: 150000, statut: "Payée",     date: "2026-03-05" },
];

export const RECENT_CLIENTS = [
  { nom: "Widad AC",         type: "Client",   date: "2026-04-01", ville: "Casablanca" },
  { nom: "Crédit du Maroc",  type: "Client",   date: "2026-03-25", ville: "Casablanca" },
  { nom: "Holmarcom",        type: "Client",   date: "2026-03-15", ville: "Casablanca" },
  { nom: "Centrale Danone",  type: "Client",   date: "2026-02-20", ville: "Meknès" },
];

// ─── Modèles de rapports ──────────────────────────────────────────────────────

export interface RapportTemplate {
  id: string;
  titre: string;
  description: string;
  module: string;
  icon: string;
  derniereGen: string;
}

export const RAPPORT_TEMPLATES: RapportTemplate[] = [
  { id: "ca-mensuel",       titre: "CA mensuel",                   description: "Chiffre d'affaires par mois avec comparaison N-1",               module: "Finance",    icon: "💰", derniereGen: "2026-04-01" },
  { id: "marges",           titre: "Analyse des marges",           description: "Marge brute par client, projet et type de prestation",           module: "Finance",    icon: "📊", derniereGen: "2026-04-01" },
  { id: "tresorerie",       titre: "État de trésorerie",           description: "Entrées/sorties de cash, solde bancaire prévisionnel",           module: "Finance",    icon: "🏦", derniereGen: "2026-03-31" },
  { id: "bilan-depenses",   titre: "Bilan dépenses",               description: "Notes de frais par catégorie, par employé et par projet",        module: "Finance",    icon: "💸", derniereGen: "2026-04-03" },
  { id: "interventions-tech",titre: "Interventions par technicien",description: "Charge, type et durée des interventions par technicien",         module: "Services",   icon: "🔧", derniereGen: "2026-04-03" },
  { id: "sav-kpi",          titre: "KPI SAV",                      description: "Taux résolution, délai moyen, tickets par client",               module: "Services",   icon: "🎫", derniereGen: "2026-04-02" },
  { id: "rentabilite-projets",titre: "Rentabilité projets",        description: "Budget vs réel, marge, coûts MO et matériaux par projet",        module: "Projets",    icon: "🏗️", derniereGen: "2026-04-03" },
  { id: "suivi-taches",     titre: "Suivi tâches",                 description: "Avancement, retards et charge par employé",                      module: "Projets",    icon: "✅", derniereGen: "2026-04-02" },
  { id: "inventaire",       titre: "Inventaire complet",           description: "Stocks, valeur, seuil min et rotation par article",              module: "Stock",      icon: "📦", derniereGen: "2026-04-01" },
  { id: "mouvements-stock", titre: "Mouvements de stock",          description: "Entrées/sorties par article et période",                         module: "Stock",      icon: "🔄", derniereGen: "2026-04-03" },
  { id: "presence",         titre: "Rapport de présence",          description: "Pointage, retards, absences et congés par employé",              module: "Équipe",     icon: "🕐", derniereGen: "2026-04-03" },
  { id: "cout-mo",          titre: "Coût main d'œuvre",            description: "Heures travaillées et coût par employé et par projet",           module: "Équipe",     icon: "👷", derniereGen: "2026-04-02" },
  { id: "pipeline-crm",     titre: "Pipeline commercial",          description: "Devis par statut, taux conversion, CA prévisionnel",             module: "CRM",        icon: "🎯", derniereGen: "2026-04-01" },
  { id: "top-clients",      titre: "Top clients",                  description: "Classement clients par CA, fréquence et type de prestation",     module: "CRM",        icon: "👥", derniereGen: "2026-03-31" },
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

export const fmt = (n: number) =>
  n >= 1000000
    ? `${(n / 1000000).toFixed(2)} M`
    : n >= 1000
    ? `${(n / 1000).toFixed(0)} K`
    : String(n);

export const fmtMAD = (n: number) => `${n.toLocaleString("fr-MA")} MAD`;

export const pct = (a: number, b: number) => (b === 0 ? 0 : Math.round((a / b) * 100));

export const totalCA = MONTHLY_DATA.reduce((s, m) => s + m.ca, 0);
export const totalDep = MONTHLY_DATA.reduce((s, m) => s + m.depenses, 0);
export const totalMarge = MONTHLY_DATA.reduce((s, m) => s + m.marge, 0);
export const margePct = pct(totalMarge, totalCA);
