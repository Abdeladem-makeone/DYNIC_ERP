// ─── Source de données partagée : Services & Support ──────────────────────────

export type Priorite = "Normale" | "Haute" | "Urgente";
export type StatutIntervention = "Planifié" | "En cours" | "Terminé" | "Annulé";
export type TypeIntervention = "Installation" | "SAV" | "Maintenance";
export type StatutTicket = "Ouvert" | "En cours" | "Résolu" | "Fermé";

export interface Tache { id: number; label: string; done: boolean; }
export interface MaterielItem { ref: string; designation: string; quantite: number; }

export interface Intervention {
  ref: string;
  client: string;
  type: TypeIntervention;
  statut: StatutIntervention;
  priorite: Priorite;
  technicien: string;
  date: string;
  heure: string;
  duree: number;
  description: string;
  taches: Tache[];
  materiel: MaterielItem[];
  notes: string;
  ticketRef?: string;
}

export interface TicketSAV {
  ref: string;
  client: string;
  sujet: string;
  description: string;
  statut: StatutTicket;
  priorite: Priorite;
  date: string;
  interventionRef?: string;
}

// ─── Données initiales ────────────────────────────────────────────────────────

let _interventions: Intervention[] = [
  {
    ref: "INT-001", client: "OCP Group", type: "Installation", statut: "En cours",
    priorite: "Haute", technicien: "Karim Benali", date: "2026-04-03", heure: "09:00", duree: 4,
    description: "Installation panneaux signalétiques site OCP Jorf Lasfar",
    taches: [
      { id: 1, label: "Déchargement matériel", done: true },
      { id: 2, label: "Pose structure aluminium", done: true },
      { id: 3, label: "Fixation panneaux", done: false },
      { id: 4, label: "Câblage LED", done: false },
      { id: 5, label: "Test et validation", done: false },
    ],
    materiel: [
      { ref: "ART-003", designation: "Profilé aluminium 3m", quantite: 6 },
      { ref: "ART-007", designation: "LED SMD 5050 blanc froid", quantite: 200 },
    ],
    notes: "Accès site nécessite badge sécurité. Contact site : Ahmed Idrissi 06XX",
  },
  {
    ref: "INT-002", client: "Marjane Holding", type: "SAV", statut: "Planifié",
    priorite: "Urgente", technicien: "Youssef Tahiri", date: "2026-04-04", heure: "08:00", duree: 2,
    description: "Panneau enseigne défaillant — rétroéclairage éteint",
    taches: [
      { id: 1, label: "Diagnostic panne", done: false },
      { id: 2, label: "Remplacement driver LED", done: false },
      { id: 3, label: "Test allumage", done: false },
    ],
    materiel: [
      { ref: "ART-008", designation: "Transformateur 12V 150W", quantite: 1 },
    ],
    notes: "",
    ticketRef: "SAV-003",
  },
  {
    ref: "INT-003", client: "Lydec", type: "Maintenance", statut: "Planifié",
    priorite: "Normale", technicien: "Karim Benali", date: "2026-04-07", heure: "10:00", duree: 3,
    description: "Maintenance préventive signalétique agences Casablanca",
    taches: [
      { id: 1, label: "Nettoyage faces vitrées", done: false },
      { id: 2, label: "Vérification fixations", done: false },
      { id: 3, label: "Test LED", done: false },
    ],
    materiel: [],
    notes: "5 agences à traiter — prévoir journée complète",
  },
  {
    ref: "INT-004", client: "Attijariwafa Bank", type: "Installation", statut: "Terminé",
    priorite: "Normale", technicien: "Mounir Tazi", date: "2026-03-28", heure: "08:30", duree: 5,
    description: "Habillage vitrine agence Bd Mohammed V Casablanca",
    taches: [
      { id: 1, label: "Préparation surface", done: true },
      { id: 2, label: "Pose vinyle", done: true },
      { id: 3, label: "Finitions", done: true },
    ],
    materiel: [
      { ref: "ART-001", designation: "Vinyle adhésif blanc 1.52m", quantite: 2 },
    ],
    notes: "Travaux réalisés hors horaires ouverture.",
  },
  {
    ref: "INT-005", client: "Total Maroc", type: "SAV", statut: "Planifié",
    priorite: "Haute", technicien: "Youssef Tahiri", date: "2026-04-05", heure: "09:00", duree: 2,
    description: "Réparation décollement vinyle façade station service",
    taches: [
      { id: 1, label: "Retrait vinyle décollé", done: false },
      { id: 2, label: "Nettoyage surface", done: false },
      { id: 3, label: "Repose vinyle", done: false },
    ],
    materiel: [
      { ref: "ART-001", designation: "Vinyle adhésif blanc 1.52m", quantite: 1 },
    ],
    notes: "",
    ticketRef: "SAV-001",
  },
];

let _tickets: TicketSAV[] = [
  {
    ref: "SAV-001", client: "Total Maroc", sujet: "Décollement vinyle façade",
    description: "Le vinyle posé en janvier se décolle sur le côté gauche de la façade. Surface d'environ 2m². Intervention urgente souhaitée avant visite direction.",
    statut: "En cours", priorite: "Haute", date: "2026-04-02",
    interventionRef: "INT-005",
  },
  {
    ref: "SAV-002", client: "Holmarcom", sujet: "Problème éclairage enseigne parking",
    description: "L'enseigne lumineuse du parking s'éteint aléatoirement la nuit. Problème depuis 2 semaines.",
    statut: "En cours", priorite: "Normale", date: "2026-04-01",
  },
  {
    ref: "SAV-003", client: "Marjane Holding", sujet: "Rétroéclairage éteint — enseigne entrée",
    description: "Le rétroéclairage LED de l'enseigne principale (entrée nord) ne fonctionne plus. Panne totale.",
    statut: "En cours", priorite: "Urgente", date: "2026-03-31",
    interventionRef: "INT-002",
  },
  {
    ref: "SAV-004", client: "Crédit du Maroc", sujet: "Vérification conformité signalétique",
    description: "Demande de vérification de la conformité de la signalétique selon nouvelles normes charte graphique 2026.",
    statut: "Résolu", priorite: "Normale", date: "2026-03-25",
  },
  {
    ref: "SAV-005", client: "Inwi", sujet: "Devis remplacement totems agence Rabat",
    description: "Les totems de l'agence Rabat centre ont vieilli et ne correspondent plus à la nouvelle charte. Demande de devis pour remplacement.",
    statut: "Ouvert", priorite: "Normale", date: "2026-04-03",
  },
];

let _intCounter = 6;
let _savCounter = 6;

// ─── Accesseurs ───────────────────────────────────────────────────────────────

export const getInterventions = (): Intervention[] => [..._interventions];
export const getIntervention = (ref: string): Intervention | null =>
  _interventions.find(i => i.ref === ref) ?? null;
export const getTickets = (): TicketSAV[] => [..._tickets];
export const getTicket = (ref: string): TicketSAV | null =>
  _tickets.find(t => t.ref === ref) ?? null;
export const newInterventionRef = () => `INT-${String(_intCounter++).padStart(3, "0")}`;
export const newTicketRef = () => `SAV-${String(_savCounter++).padStart(3, "0")}`;

// ─── Mutateurs ────────────────────────────────────────────────────────────────

export const saveIntervention = (data: Intervention): Intervention => {
  const idx = _interventions.findIndex(i => i.ref === data.ref);
  if (idx === -1) {
    _interventions = [data, ..._interventions];
  } else {
    _interventions = [..._interventions.slice(0, idx), data, ..._interventions.slice(idx + 1)];
  }
  return data;
};

export const setInterventionStatut = (ref: string, statut: StatutIntervention): Intervention | null => {
  const idx = _interventions.findIndex(i => i.ref === ref);
  if (idx === -1) return null;
  const updated = { ..._interventions[idx], statut };
  _interventions = [..._interventions.slice(0, idx), updated, ..._interventions.slice(idx + 1)];
  return updated;
};

export const toggleTache = (intRef: string, tacheId: number): Intervention | null => {
  const idx = _interventions.findIndex(i => i.ref === intRef);
  if (idx === -1) return null;
  const item = _interventions[idx];
  const updated = {
    ...item,
    taches: item.taches.map(t => t.id === tacheId ? { ...t, done: !t.done } : t),
  };
  _interventions = [..._interventions.slice(0, idx), updated, ..._interventions.slice(idx + 1)];
  return updated;
};

export const updateInterventionDate = (ref: string, date: string, heure: string): Intervention | null => {
  const idx = _interventions.findIndex(i => i.ref === ref);
  if (idx === -1) return null;
  const updated = { ..._interventions[idx], date, heure };
  _interventions = [..._interventions.slice(0, idx), updated, ..._interventions.slice(idx + 1)];
  return updated;
};

export const saveTicket = (data: TicketSAV): TicketSAV => {
  const idx = _tickets.findIndex(t => t.ref === data.ref);
  if (idx === -1) {
    _tickets = [data, ..._tickets];
  } else {
    _tickets = [..._tickets.slice(0, idx), data, ..._tickets.slice(idx + 1)];
  }
  return data;
};

export const linkTicketToIntervention = (ticketRef: string, intRef: string): void => {
  const idx = _tickets.findIndex(t => t.ref === ticketRef);
  if (idx === -1) return;
  _tickets = [
    ..._tickets.slice(0, idx),
    { ..._tickets[idx], interventionRef: intRef, statut: "En cours" as StatutTicket },
    ..._tickets.slice(idx + 1),
  ];
};
