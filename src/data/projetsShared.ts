// ─── Source de données partagée : Projets, Tâches, Feuille de temps ───────────

export type StatutProjet = "Planifié" | "En cours" | "En retard" | "Terminé" | "Annulé";
export type StatutTache  = "À faire" | "En cours" | "Terminé";
export type Priorite     = "Normale" | "Haute" | "Urgente";

export interface MateriauProjet {
  ref: string;
  designation: string;
  quantite: number;
  coutUnit: number; // MAD
}

export interface DepenseProjet {
  id: number;
  label: string;
  montant: number;
  date: string;
  categorie: string;
}

export interface Projet {
  ref: string;
  nom: string;
  client: string;
  description: string;
  responsable: string;
  statut: StatutProjet;
  priorite: Priorite;
  dateDebut: string;
  dateFin: string;
  budget: number;
  avancement: number; // 0–100
  materiaux: MateriauProjet[];
  depenses: DepenseProjet[];
  factureRefs: string[];
}

export interface Tache {
  ref: string;
  nom: string;
  projetRef: string;
  assigneA: string;
  statut: StatutTache;
  priorite: Priorite;
  deadline: string;
  description: string;
}

export interface TempsEntry {
  id: number;
  employe: string;
  projetRef: string;
  tacheRef?: string;
  heures: number;
  date: string;
  description: string;
  tauxHoraire: number; // MAD/h
}

// ─── Données ─────────────────────────────────────────────────────────────────

let _projets: Projet[] = [
  {
    ref: "PRJ-001",
    nom: "Signalétique complète OCP Jorf Lasfar",
    client: "OCP Group",
    description: "Conception, fabrication et installation de la signalétique complète du site industriel OCP Jorf Lasfar : totems, panneaux directionnels, signalisation de sécurité et habillage bureaux.",
    responsable: "Karim Benali",
    statut: "En cours",
    priorite: "Haute",
    dateDebut: "2026-03-01",
    dateFin: "2026-05-30",
    budget: 450000,
    avancement: 45,
    materiaux: [
      { ref: "ART-003", designation: "Profilé aluminium 3m", quantite: 40, coutUnit: 120 },
      { ref: "ART-007", designation: "LED SMD 5050 blanc froid", quantite: 2000, coutUnit: 2.5 },
      { ref: "ART-001", designation: "Vinyle adhésif blanc 1.52m", quantite: 10, coutUnit: 350 },
    ],
    depenses: [
      { id: 1, label: "Location nacelle", montant: 3500, date: "2026-03-15", categorie: "Matériel" },
      { id: 2, label: "Transport équipe", montant: 1200, date: "2026-04-01", categorie: "Transport" },
    ],
    factureRefs: ["FAC-2026-031"],
  },
  {
    ref: "PRJ-002",
    nom: "Habillage agences Attijariwafa Bank",
    client: "Attijariwafa Bank",
    description: "Renouvellement de l'habillage visuel de 8 agences bancaires selon la nouvelle charte graphique 2026. Vitrophanie, totems et enseignes extérieures.",
    responsable: "Mounir Tazi",
    statut: "En cours",
    priorite: "Normale",
    dateDebut: "2026-02-15",
    dateFin: "2026-04-30",
    budget: 180000,
    avancement: 70,
    materiaux: [
      { ref: "ART-001", designation: "Vinyle adhésif blanc 1.52m", quantite: 20, coutUnit: 350 },
      { ref: "ART-004", designation: "Panneau Dibond 3mm blanc", quantite: 16, coutUnit: 280 },
    ],
    depenses: [
      { id: 3, label: "Déplacements agences", montant: 2800, date: "2026-03-10", categorie: "Transport" },
    ],
    factureRefs: ["FAC-2026-028", "FAC-2026-029"],
  },
  {
    ref: "PRJ-003",
    nom: "Signalétique réseau Maroc Telecom",
    client: "Maroc Telecom",
    description: "Mise à jour signalétique 12 agences région Casablanca-Settat selon nouvelle charte MT 2026.",
    responsable: "Samira El Idrissi",
    statut: "En retard",
    priorite: "Urgente",
    dateDebut: "2026-01-15",
    dateFin: "2026-03-31",
    budget: 320000,
    avancement: 55,
    materiaux: [
      { ref: "ART-001", designation: "Vinyle adhésif blanc 1.52m", quantite: 30, coutUnit: 350 },
      { ref: "ART-003", designation: "Profilé aluminium 3m", quantite: 24, coutUnit: 120 },
      { ref: "ART-008", designation: "Transformateur 12V 150W", quantite: 12, coutUnit: 180 },
    ],
    depenses: [
      { id: 4, label: "Sous-traitance installation", montant: 15000, date: "2026-02-20", categorie: "Sous-traitance" },
      { id: 5, label: "Location outillage", montant: 2200, date: "2026-03-05", categorie: "Matériel" },
    ],
    factureRefs: [],
  },
  {
    ref: "PRJ-004",
    nom: "Totem LED aéroport CMN",
    client: "Royal Air Maroc",
    description: "Conception et installation de 6 totems LED haute luminosité dans les zones départ et arrivée du terminal 1.",
    responsable: "Youssef Tahiri",
    statut: "Terminé",
    priorite: "Haute",
    dateDebut: "2026-01-01",
    dateFin: "2026-02-28",
    budget: 250000,
    avancement: 100,
    materiaux: [
      { ref: "ART-007", designation: "LED SMD 5050 blanc froid", quantite: 3000, coutUnit: 2.5 },
      { ref: "ART-003", designation: "Profilé aluminium 3m", quantite: 18, coutUnit: 120 },
    ],
    depenses: [
      { id: 6, label: "Badge sécurité aéroport", montant: 800, date: "2026-01-10", categorie: "Administratif" },
    ],
    factureRefs: ["FAC-2026-015", "FAC-2026-022"],
  },
  {
    ref: "PRJ-005",
    nom: "Panneau LED stade Casablanca",
    client: "Widad AC",
    description: "Fabrication et installation d'un panneau LED grand format 12m x 4m pour le stade de Casablanca.",
    responsable: "Karim Benali",
    statut: "Planifié",
    priorite: "Normale",
    dateDebut: "2026-05-01",
    dateFin: "2026-07-31",
    budget: 600000,
    avancement: 0,
    materiaux: [],
    depenses: [],
    factureRefs: [],
  },
];

let _taches: Tache[] = [
  { ref: "TCH-001", nom: "Conception maquette signalétique", projetRef: "PRJ-001", assigneA: "Karim Benali",     statut: "Terminé",  priorite: "Haute",   deadline: "2026-03-10", description: "Création des maquettes et validation client" },
  { ref: "TCH-002", nom: "Fabrication totems (x6)",           projetRef: "PRJ-001", assigneA: "Mounir Tazi",     statut: "Terminé",  priorite: "Haute",   deadline: "2026-03-25", description: "Fabrication structure aluminium et intégration LED" },
  { ref: "TCH-003", nom: "Installation panneaux phase 1",     projetRef: "PRJ-001", assigneA: "Karim Benali",    statut: "En cours", priorite: "Haute",   deadline: "2026-04-10", description: "Installation 40% des panneaux directionnels" },
  { ref: "TCH-004", nom: "Installation panneaux phase 2",     projetRef: "PRJ-001", assigneA: "Youssef Tahiri", statut: "À faire",  priorite: "Normale", deadline: "2026-05-05", description: "Installation des 60% restants" },
  { ref: "TCH-005", nom: "Réception et validation finale",    projetRef: "PRJ-001", assigneA: "Karim Benali",    statut: "À faire",  priorite: "Haute",   deadline: "2026-05-25", description: "Réception client et levée de réserves" },

  { ref: "TCH-006", nom: "Vitrophanie agences 1 à 4",        projetRef: "PRJ-002", assigneA: "Rachid Amrani",   statut: "Terminé",  priorite: "Normale", deadline: "2026-03-15", description: "" },
  { ref: "TCH-007", nom: "Vitrophanie agences 5 à 8",        projetRef: "PRJ-002", assigneA: "Rachid Amrani",   statut: "En cours", priorite: "Normale", deadline: "2026-04-20", description: "" },
  { ref: "TCH-008", nom: "Pose enseignes extérieures",       projetRef: "PRJ-002", assigneA: "Mounir Tazi",     statut: "À faire",  priorite: "Haute",   deadline: "2026-04-28", description: "" },

  { ref: "TCH-009", nom: "Audit signalétique existante",     projetRef: "PRJ-003", assigneA: "Samira El Idrissi", statut: "Terminé", priorite: "Haute",  deadline: "2026-02-01", description: "" },
  { ref: "TCH-010", nom: "Fabrication supports",             projetRef: "PRJ-003", assigneA: "Mounir Tazi",     statut: "En cours", priorite: "Urgente", deadline: "2026-03-20", description: "" },
  { ref: "TCH-011", nom: "Installation réseau agences",      projetRef: "PRJ-003", assigneA: "Samira El Idrissi", statut: "À faire", priorite: "Urgente", deadline: "2026-04-15", description: "" },
];

let _temps: TempsEntry[] = [
  { id: 1,  employe: "Karim Benali",     projetRef: "PRJ-001", tacheRef: "TCH-001", heures: 8,  date: "2026-03-05", description: "Conception et maquettage", tauxHoraire: 150 },
  { id: 2,  employe: "Karim Benali",     projetRef: "PRJ-001", tacheRef: "TCH-001", heures: 6,  date: "2026-03-06", description: "Révisions maquette client", tauxHoraire: 150 },
  { id: 3,  employe: "Mounir Tazi",      projetRef: "PRJ-001", tacheRef: "TCH-002", heures: 10, date: "2026-03-15", description: "Fabrication structure alu", tauxHoraire: 120 },
  { id: 4,  employe: "Mounir Tazi",      projetRef: "PRJ-001", tacheRef: "TCH-002", heures: 10, date: "2026-03-16", description: "Intégration LED", tauxHoraire: 120 },
  { id: 5,  employe: "Karim Benali",     projetRef: "PRJ-001", tacheRef: "TCH-003", heures: 9,  date: "2026-04-03", description: "Installation panneaux directionnels", tauxHoraire: 150 },
  { id: 6,  employe: "Youssef Tahiri",   projetRef: "PRJ-001", tacheRef: "TCH-003", heures: 9,  date: "2026-04-03", description: "Aide installation", tauxHoraire: 120 },

  { id: 7,  employe: "Rachid Amrani",    projetRef: "PRJ-002", tacheRef: "TCH-006", heures: 8,  date: "2026-03-10", description: "Pose vitrophanie agences 1-2", tauxHoraire: 110 },
  { id: 8,  employe: "Rachid Amrani",    projetRef: "PRJ-002", tacheRef: "TCH-006", heures: 8,  date: "2026-03-12", description: "Pose vitrophanie agences 3-4", tauxHoraire: 110 },
  { id: 9,  employe: "Rachid Amrani",    projetRef: "PRJ-002", tacheRef: "TCH-007", heures: 7,  date: "2026-04-01", description: "Début agences 5-6", tauxHoraire: 110 },

  { id: 10, employe: "Samira El Idrissi", projetRef: "PRJ-003", tacheRef: "TCH-009", heures: 6, date: "2026-01-20", description: "Audit signalétique Casablanca", tauxHoraire: 130 },
  { id: 11, employe: "Mounir Tazi",      projetRef: "PRJ-003", tacheRef: "TCH-010", heures: 8,  date: "2026-03-10", description: "Fabrication supports MT", tauxHoraire: 120 },

  { id: 12, employe: "Youssef Tahiri",   projetRef: "PRJ-004", heures: 8,  date: "2026-01-20", description: "Installation totems T1", tauxHoraire: 120 },
  { id: 13, employe: "Youssef Tahiri",   projetRef: "PRJ-004", heures: 8,  date: "2026-02-10", description: "Câblage et tests LED", tauxHoraire: 120 },
  { id: 14, employe: "Karim Benali",     projetRef: "PRJ-004", heures: 5,  date: "2026-02-20", description: "Réception et validation", tauxHoraire: 150 },
];

let _pCounter = 6;
let _tCounter = 12;
let _eCounter = 15;

// ─── Accesseurs ───────────────────────────────────────────────────────────────

export const getProjets    = (): Projet[]      => [..._projets];
export const getProjet     = (ref: string)     => _projets.find(p => p.ref === ref) ?? null;
export const getTaches     = (projetRef?: string): Tache[] =>
  projetRef ? _taches.filter(t => t.projetRef === projetRef) : [..._taches];
export const getTache      = (ref: string)     => _taches.find(t => t.ref === ref) ?? null;
export const getTemps      = (projetRef?: string): TempsEntry[] =>
  projetRef ? _temps.filter(e => e.projetRef === projetRef) : [..._temps];
export const newProjetRef  = () => `PRJ-${String(_pCounter++).padStart(3, "0")}`;
export const newTacheRef   = () => `TCH-${String(_tCounter++).padStart(3, "0")}`;
export const newTempsId    = () => _eCounter++;

// ─── Calculs coûts ───────────────────────────────────────────────────────────

export const coutsMO = (projetRef: string): number =>
  getTemps(projetRef).reduce((s, e) => s + e.heures * e.tauxHoraire, 0);

export const coutsMat = (p: Projet): number =>
  p.materiaux.reduce((s, m) => s + m.quantite * m.coutUnit, 0);

export const coutsDepenses = (p: Projet): number =>
  p.depenses.reduce((s, d) => s + d.montant, 0);

export const coutTotal = (p: Projet): number =>
  coutsMat(p) + coutsMO(p.ref) + coutsDepenses(p);

export const marge = (p: Projet): number => p.budget - coutTotal(p);

// ─── Mutateurs ────────────────────────────────────────────────────────────────

export const saveProjet = (data: Projet): Projet => {
  const idx = _projets.findIndex(p => p.ref === data.ref);
  if (idx === -1) _projets = [data, ..._projets];
  else _projets = [..._projets.slice(0, idx), data, ..._projets.slice(idx + 1)];
  return data;
};

export const saveTache = (data: Tache): Tache => {
  const idx = _taches.findIndex(t => t.ref === data.ref);
  if (idx === -1) _taches = [data, ..._taches];
  else _taches = [..._taches.slice(0, idx), data, ..._taches.slice(idx + 1)];
  return data;
};

export const setTacheStatut = (ref: string, statut: StatutTache): Tache | null => {
  const idx = _taches.findIndex(t => t.ref === ref);
  if (idx === -1) return null;
  const updated = { ..._taches[idx], statut };
  _taches = [..._taches.slice(0, idx), updated, ..._taches.slice(idx + 1)];
  return updated;
};

export const saveTemps = (data: TempsEntry): TempsEntry => {
  const idx = _temps.findIndex(e => e.id === data.id);
  if (idx === -1) _temps = [data, ..._temps];
  else _temps = [..._temps.slice(0, idx), data, ..._temps.slice(idx + 1)];
  return data;
};

export const deleteTemps = (id: number): void => {
  _temps = _temps.filter(e => e.id !== id);
};

export const updateProjetAvancement = (ref: string): void => {
  const taches = getTaches(ref);
  if (taches.length === 0) return;
  const done = taches.filter(t => t.statut === "Terminé").length;
  const avancement = Math.round((done / taches.length) * 100);
  const idx = _projets.findIndex(p => p.ref === ref);
  if (idx === -1) return;
  _projets[idx] = { ..._projets[idx], avancement };
};
