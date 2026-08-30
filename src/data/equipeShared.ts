// ─── Source de données partagée : Équipe ───────────────────────────────────

export type RoleType       = "Admin" | "Manager" | "Commercial" | "Technicien" | "Comptable" | "Poseur";
export type EquipeType     = "Admin" | "Commercial" | "Studio" | "Terrain";
export type StatutEmploye  = "Actif" | "Inactif";
export type StatutPresence = "Présent" | "Absent" | "Retard" | "Congé";
export type PermissionLevel = "none" | "read" | "write" | "full";

export const MODULES_ERP = ["CRM", "Ventes", "Finance", "Stock", "Production", "Services", "Projets", "Équipe", "Paramètres"] as const;
export type ModuleERP = typeof MODULES_ERP[number];
export type ModulePermissions = Record<ModuleERP, PermissionLevel>;

export interface Employe {
  ref: string;
  prenom: string;
  nom: string;
  email: string;
  telephone: string;
  poste: string;
  role: RoleType;
  equipe: EquipeType;
  tauxHoraire: number;
  salaireMensuel: number;
  statut: StatutEmploye;
  dateEmbauche: string;
  adresse: string;
  cin: string;
}

export interface Presence {
  id: number;
  employeRef: string;
  date: string;
  heureEntree: string;
  heureSortie: string;
  statut: StatutPresence;
  notes: string;
}

export interface Role {
  id: string;
  nom: RoleType;
  description: string;
  couleur: string;
  permissions: ModulePermissions;
}

// ─── Helper ───────────────────────────────────────────────────────────────────

export const fullName = (e: Employe): string => `${e.prenom} ${e.nom}`;

// ─── Données employés ─────────────────────────────────────────────────────────

let _employes: Employe[] = [
  { ref: "EMP-001", prenom: "Karim",   nom: "Benali",      email: "k.benali@dynic.ma",      telephone: "0661 23 45 67", poste: "Chef de projet", role: "Manager",    equipe: "Terrain",    tauxHoraire: 150, salaireMensuel: 18000, statut: "Actif",   dateEmbauche: "2020-03-01", adresse: "12 Rue Ibn Battouta, Casablanca", cin: "BH123456" },
  { ref: "EMP-002", prenom: "Mounir",  nom: "Tazi",        email: "m.tazi@dynic.ma",        telephone: "0662 34 56 78", poste: "Technicien fabrication", role: "Technicien", equipe: "Studio", tauxHoraire: 120, salaireMensuel: 14400, statut: "Actif",   dateEmbauche: "2021-06-15", adresse: "34 Bd Zerktouni, Casablanca",     cin: "BE234567" },
  { ref: "EMP-003", prenom: "Youssef", nom: "Tahiri",      email: "y.tahiri@dynic.ma",      telephone: "0663 45 67 89", poste: "Technicien terrain",     role: "Technicien", equipe: "Terrain", tauxHoraire: 120, salaireMensuel: 14400, statut: "Actif",  dateEmbauche: "2021-09-01", adresse: "78 Rue Moulay Rachid, Casablanca", cin: "BF345678" },
  { ref: "EMP-004", prenom: "Rachid",  nom: "Amrani",      email: "r.amrani@dynic.ma",      telephone: "0664 56 78 90", poste: "Poseur applicateur",     role: "Poseur",     equipe: "Terrain", tauxHoraire: 110, salaireMensuel: 13200, statut: "Actif",  dateEmbauche: "2022-01-10", adresse: "56 Av Hassan II, Mohammedia",      cin: "BG456789" },
  { ref: "EMP-005", prenom: "Samira",  nom: "El Idrissi",  email: "s.elidrissi@dynic.ma",   telephone: "0665 67 89 01", poste: "Responsable commerciale", role: "Commercial", equipe: "Commercial", tauxHoraire: 130, salaireMensuel: 15600, statut: "Actif", dateEmbauche: "2020-07-01", adresse: "23 Rue Tariq Ibn Ziad, Rabat",   cin: "AA567890" },
  { ref: "EMP-006", prenom: "Nadia",   nom: "Bensouda",    email: "n.bensouda@dynic.ma",    telephone: "0666 78 90 12", poste: "Comptable",              role: "Comptable",  equipe: "Admin",   tauxHoraire: 100, salaireMensuel: 12000, statut: "Actif",   dateEmbauche: "2021-02-01", adresse: "89 Av Mohammed V, Casablanca",     cin: "BK678901" },
  { ref: "EMP-007", prenom: "Hassan",  nom: "El Mansouri", email: "h.mansouri@dynic.ma",    telephone: "0667 89 01 23", poste: "Directeur général",      role: "Admin",      equipe: "Admin",   tauxHoraire: 200, salaireMensuel: 30000, statut: "Actif",   dateEmbauche: "2019-01-01", adresse: "1 Rue des Entreprises, Casablanca", cin: "BL789012" },
  { ref: "EMP-008", prenom: "Khadija", nom: "Moussaoui",   email: "k.moussaoui@dynic.ma",   telephone: "0668 90 12 34", poste: "Assistante administrative", role: "Admin",   equipe: "Admin",   tauxHoraire: 85,  salaireMensuel: 10200, statut: "Inactif", dateEmbauche: "2022-04-01", adresse: "45 Rue Al Inara, Casablanca",      cin: "BM890123" },
];

// ─── Données présence (2 dernières semaines) ──────────────────────────────────

let _nextPresenceId = 100;

let _presence: Presence[] = [
  // Semaine 24–28 mars
  { id: 1,  employeRef: "EMP-001", date: "2026-03-24", heureEntree: "08:05", heureSortie: "17:30", statut: "Présent", notes: "" },
  { id: 2,  employeRef: "EMP-002", date: "2026-03-24", heureEntree: "08:00", heureSortie: "17:00", statut: "Présent", notes: "" },
  { id: 3,  employeRef: "EMP-003", date: "2026-03-24", heureEntree: "08:45", heureSortie: "17:00", statut: "Retard",  notes: "Embouteillage" },
  { id: 4,  employeRef: "EMP-004", date: "2026-03-24", heureEntree: "08:00", heureSortie: "17:00", statut: "Présent", notes: "" },
  { id: 5,  employeRef: "EMP-005", date: "2026-03-24", heureEntree: "09:00", heureSortie: "18:00", statut: "Présent", notes: "" },
  { id: 6,  employeRef: "EMP-006", date: "2026-03-24", heureEntree: "08:00", heureSortie: "17:00", statut: "Présent", notes: "" },

  { id: 7,  employeRef: "EMP-001", date: "2026-03-25", heureEntree: "08:00", heureSortie: "17:00", statut: "Présent", notes: "" },
  { id: 8,  employeRef: "EMP-002", date: "2026-03-25", heureEntree: "08:00", heureSortie: "17:00", statut: "Présent", notes: "" },
  { id: 9,  employeRef: "EMP-003", date: "2026-03-25", heureEntree: "",      heureSortie: "",      statut: "Absent",  notes: "Maladie" },
  { id: 10, employeRef: "EMP-004", date: "2026-03-25", heureEntree: "08:00", heureSortie: "17:00", statut: "Présent", notes: "" },
  { id: 11, employeRef: "EMP-005", date: "2026-03-25", heureEntree: "09:00", heureSortie: "18:00", statut: "Présent", notes: "" },
  { id: 12, employeRef: "EMP-006", date: "2026-03-25", heureEntree: "08:00", heureSortie: "17:00", statut: "Présent", notes: "" },

  { id: 13, employeRef: "EMP-001", date: "2026-03-26", heureEntree: "08:00", heureSortie: "17:00", statut: "Présent", notes: "" },
  { id: 14, employeRef: "EMP-002", date: "2026-03-26", heureEntree: "08:15", heureSortie: "17:00", statut: "Retard",  notes: "" },
  { id: 15, employeRef: "EMP-003", date: "2026-03-26", heureEntree: "08:00", heureSortie: "17:00", statut: "Présent", notes: "" },
  { id: 16, employeRef: "EMP-004", date: "2026-03-26", heureEntree: "",      heureSortie: "",      statut: "Congé",   notes: "Congé annuel" },
  { id: 17, employeRef: "EMP-005", date: "2026-03-26", heureEntree: "09:00", heureSortie: "18:00", statut: "Présent", notes: "" },
  { id: 18, employeRef: "EMP-006", date: "2026-03-26", heureEntree: "08:00", heureSortie: "17:00", statut: "Présent", notes: "" },

  { id: 19, employeRef: "EMP-001", date: "2026-03-27", heureEntree: "08:00", heureSortie: "17:30", statut: "Présent", notes: "" },
  { id: 20, employeRef: "EMP-002", date: "2026-03-27", heureEntree: "08:00", heureSortie: "17:00", statut: "Présent", notes: "" },
  { id: 21, employeRef: "EMP-003", date: "2026-03-27", heureEntree: "08:00", heureSortie: "17:00", statut: "Présent", notes: "" },
  { id: 22, employeRef: "EMP-004", date: "2026-03-27", heureEntree: "",      heureSortie: "",      statut: "Congé",   notes: "Congé annuel" },
  { id: 23, employeRef: "EMP-005", date: "2026-03-27", heureEntree: "",      heureSortie: "",      statut: "Absent",  notes: "Visite client externe" },
  { id: 24, employeRef: "EMP-006", date: "2026-03-27", heureEntree: "08:00", heureSortie: "17:00", statut: "Présent", notes: "" },

  { id: 25, employeRef: "EMP-001", date: "2026-03-28", heureEntree: "07:30", heureSortie: "18:00", statut: "Présent", notes: "Chantier ATW" },
  { id: 26, employeRef: "EMP-002", date: "2026-03-28", heureEntree: "07:30", heureSortie: "17:30", statut: "Présent", notes: "Chantier ATW" },
  { id: 27, employeRef: "EMP-003", date: "2026-03-28", heureEntree: "08:00", heureSortie: "17:00", statut: "Présent", notes: "" },
  { id: 28, employeRef: "EMP-004", date: "2026-03-28", heureEntree: "",      heureSortie: "",      statut: "Congé",   notes: "Congé annuel" },
  { id: 29, employeRef: "EMP-005", date: "2026-03-28", heureEntree: "09:00", heureSortie: "18:00", statut: "Présent", notes: "" },
  { id: 30, employeRef: "EMP-006", date: "2026-03-28", heureEntree: "08:00", heureSortie: "17:00", statut: "Présent", notes: "" },

  // Semaine 31 mars – 3 avril
  { id: 31, employeRef: "EMP-001", date: "2026-03-31", heureEntree: "08:00", heureSortie: "17:30", statut: "Présent", notes: "" },
  { id: 32, employeRef: "EMP-002", date: "2026-03-31", heureEntree: "08:00", heureSortie: "17:00", statut: "Présent", notes: "" },
  { id: 33, employeRef: "EMP-003", date: "2026-03-31", heureEntree: "08:00", heureSortie: "17:00", statut: "Présent", notes: "" },
  { id: 34, employeRef: "EMP-004", date: "2026-03-31", heureEntree: "08:00", heureSortie: "17:00", statut: "Présent", notes: "" },
  { id: 35, employeRef: "EMP-005", date: "2026-03-31", heureEntree: "09:00", heureSortie: "18:00", statut: "Présent", notes: "" },
  { id: 36, employeRef: "EMP-006", date: "2026-03-31", heureEntree: "08:30", heureSortie: "17:00", statut: "Retard",  notes: "" },

  { id: 37, employeRef: "EMP-001", date: "2026-04-01", heureEntree: "08:00", heureSortie: "17:00", statut: "Présent", notes: "" },
  { id: 38, employeRef: "EMP-002", date: "2026-04-01", heureEntree: "08:00", heureSortie: "17:00", statut: "Présent", notes: "" },
  { id: 39, employeRef: "EMP-003", date: "2026-04-01", heureEntree: "08:00", heureSortie: "17:00", statut: "Présent", notes: "" },
  { id: 40, employeRef: "EMP-004", date: "2026-04-01", heureEntree: "08:00", heureSortie: "17:00", statut: "Présent", notes: "" },
  { id: 41, employeRef: "EMP-005", date: "2026-04-01", heureEntree: "",      heureSortie: "",      statut: "Absent",  notes: "Salon professionnel" },
  { id: 42, employeRef: "EMP-006", date: "2026-04-01", heureEntree: "08:00", heureSortie: "17:00", statut: "Présent", notes: "" },

  { id: 43, employeRef: "EMP-001", date: "2026-04-02", heureEntree: "08:00", heureSortie: "17:00", statut: "Présent", notes: "" },
  { id: 44, employeRef: "EMP-002", date: "2026-04-02", heureEntree: "08:00", heureSortie: "17:00", statut: "Présent", notes: "" },
  { id: 45, employeRef: "EMP-003", date: "2026-04-02", heureEntree: "07:45", heureSortie: "17:00", statut: "Présent", notes: "" },
  { id: 46, employeRef: "EMP-004", date: "2026-04-02", heureEntree: "08:00", heureSortie: "17:00", statut: "Présent", notes: "" },
  { id: 47, employeRef: "EMP-005", date: "2026-04-02", heureEntree: "09:00", heureSortie: "18:30", statut: "Présent", notes: "" },
  { id: 48, employeRef: "EMP-006", date: "2026-04-02", heureEntree: "08:00", heureSortie: "17:00", statut: "Présent", notes: "" },

  { id: 49, employeRef: "EMP-001", date: "2026-04-03", heureEntree: "07:00", heureSortie: "",      statut: "Présent", notes: "Chantier OCP Jorf Lasfar" },
  { id: 50, employeRef: "EMP-002", date: "2026-04-03", heureEntree: "08:00", heureSortie: "",      statut: "Présent", notes: "" },
  { id: 51, employeRef: "EMP-003", date: "2026-04-03", heureEntree: "07:00", heureSortie: "",      statut: "Présent", notes: "Chantier OCP" },
  { id: 52, employeRef: "EMP-004", date: "2026-04-03", heureEntree: "08:30", heureSortie: "",      statut: "Retard",  notes: "" },
  { id: 53, employeRef: "EMP-005", date: "2026-04-03", heureEntree: "09:00", heureSortie: "",      statut: "Présent", notes: "" },
  { id: 54, employeRef: "EMP-006", date: "2026-04-03", heureEntree: "08:00", heureSortie: "",      statut: "Présent", notes: "" },
];

// ─── Données rôles ────────────────────────────────────────────────────────────

const fullPermissions: ModulePermissions = {
  CRM: "full", Ventes: "full", Finance: "full", Stock: "full",
  Production: "full", Services: "full", Projets: "full", Équipe: "full", Paramètres: "full",
};

let _roles: Role[] = [
  {
    id: "admin",
    nom: "Admin",
    description: "Accès complet à tous les modules et paramètres système",
    couleur: "rose",
    permissions: { ...fullPermissions },
  },
  {
    id: "manager",
    nom: "Manager",
    description: "Accès complet sauf configuration système",
    couleur: "purple",
    permissions: {
      CRM: "full", Ventes: "full", Finance: "write", Stock: "full",
      Production: "full", Services: "full", Projets: "full", Équipe: "write", Paramètres: "read",
    },
  },
  {
    id: "commercial",
    nom: "Commercial",
    description: "CRM, devis et commandes — pas d'accès finance ni production",
    couleur: "blue",
    permissions: {
      CRM: "full", Ventes: "write", Finance: "none", Stock: "read",
      Production: "none", Services: "read", Projets: "read", Équipe: "none", Paramètres: "none",
    },
  },
  {
    id: "technicien",
    nom: "Technicien",
    description: "Gestion terrain : interventions, stock et temps",
    couleur: "amber",
    permissions: {
      CRM: "read", Ventes: "none", Finance: "none", Stock: "read",
      Production: "read", Services: "write", Projets: "read", Équipe: "none", Paramètres: "none",
    },
  },
  {
    id: "comptable",
    nom: "Comptable",
    description: "Accès complet Finance, lecture sur les autres modules",
    couleur: "green",
    permissions: {
      CRM: "read", Ventes: "read", Finance: "full", Stock: "read",
      Production: "read", Services: "read", Projets: "read", Équipe: "none", Paramètres: "none",
    },
  },
  {
    id: "poseur",
    nom: "Poseur",
    description: "Consultation des interventions et saisie du temps",
    couleur: "gray",
    permissions: {
      CRM: "none", Ventes: "none", Finance: "none", Stock: "read",
      Production: "read", Services: "read", Projets: "none", Équipe: "none", Paramètres: "none",
    },
  },
];

let _empCounter = 9;

// ─── Accesseurs ───────────────────────────────────────────────────────────────

export const getEmployes     = (): Employe[] => [..._employes];
export const getEmploye      = (ref: string) => _employes.find(e => e.ref === ref) ?? null;
export const getEmployeByName = (name: string) => _employes.find(e => fullName(e) === name) ?? null;
export const newEmployeRef   = () => `EMP-${String(_empCounter++).padStart(3, "0")}`;

export const getPresence     = (date?: string, employeRef?: string): Presence[] => {
  let list = [..._presence];
  if (date) list = list.filter(p => p.date === date);
  if (employeRef) list = list.filter(p => p.employeRef === employeRef);
  return list;
};
export const getPresenceById = (id: number) => _presence.find(p => p.id === id) ?? null;
export const newPresenceId   = () => _nextPresenceId++;

export const getRoles        = (): Role[] => [..._roles];
export const getRole         = (id: string) => _roles.find(r => r.id === id) ?? null;

// ─── Mutateurs ────────────────────────────────────────────────────────────────

export const saveEmploye = (data: Employe): Employe => {
  const idx = _employes.findIndex(e => e.ref === data.ref);
  if (idx === -1) _employes = [data, ..._employes];
  else _employes = [..._employes.slice(0, idx), data, ..._employes.slice(idx + 1)];
  return data;
};

export const toggleEmployeStatut = (ref: string): Employe | null => {
  const idx = _employes.findIndex(e => e.ref === ref);
  if (idx === -1) return null;
  const updated = { ..._employes[idx], statut: (_employes[idx].statut === "Actif" ? "Inactif" : "Actif") as StatutEmploye };
  _employes = [..._employes.slice(0, idx), updated, ..._employes.slice(idx + 1)];
  return updated;
};

export const savePresence = (data: Presence): Presence => {
  const idx = _presence.findIndex(p => p.id === data.id);
  if (idx === -1) _presence = [data, ..._presence];
  else _presence = [..._presence.slice(0, idx), data, ..._presence.slice(idx + 1)];
  return data;
};

export const deletePresence = (id: number): void => {
  _presence = _presence.filter(p => p.id !== id);
};

export const saveRole = (data: Role): Role => {
  const idx = _roles.findIndex(r => r.id === data.id);
  if (idx === -1) _roles = [data, ..._roles];
  else _roles = [..._roles.slice(0, idx), data, ..._roles.slice(idx + 1)];
  return data;
};

export const updatePermission = (roleId: string, module: ModuleERP, level: PermissionLevel): void => {
  const idx = _roles.findIndex(r => r.id === roleId);
  if (idx === -1) return;
  _roles[idx] = { ..._roles[idx], permissions: { ..._roles[idx].permissions, [module]: level } };
};
