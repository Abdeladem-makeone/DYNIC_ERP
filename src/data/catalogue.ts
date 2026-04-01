// ─── Catalogue partagé produits / services ─────────────────────────────────

export interface CatalogueItem {
  id?: number;
  ref: string;
  designation: string;
  description?: string;
  unite: string;
  prixUnitaire: number;
  tva?: number;
  categorie?: string;
  // Conditionnement
  condActive?: boolean;
  condType?: string;   // Boîte, Carton, Rouleau…
  condQte?: number;    // nb d'unités de base par conditionnement
  condUnite?: string;  // label affiché
  // Stock
  stockActuel?: number;
  stockMin?: number;
  actif?: boolean;
}

export const CATALOGUE_PRODUITS: CatalogueItem[] = [
  { ref: "ART-001", designation: "Vinyle adhésif blanc 1.52m",     unite: "rouleau",  prixUnitaire: 450  },
  { ref: "ART-002", designation: "Encre éco-solvant Cyan 1L",       unite: "bidon",    prixUnitaire: 280  },
  { ref: "ART-003", designation: "Profilé aluminium 3m",             unite: "barre",    prixUnitaire: 120  },
  { ref: "ART-004", designation: "Panneau Dibond 3mm blanc",         unite: "plaque",   prixUnitaire: 350  },
  { ref: "ART-005", designation: "Toile polyester 320g",             unite: "rouleau",  prixUnitaire: 380  },
  { ref: "ART-006", designation: "Encre éco-solvant Magenta 1L",    unite: "bidon",    prixUnitaire: 280  },
  { ref: "ART-007", designation: "LED SMD 5050 blanc froid",         unite: "lot 100",  prixUnitaire: 95   },
  { ref: "ART-008", designation: "Transformateur 12V 150W",          unite: "pièce",    prixUnitaire: 220  },
  { ref: "NOUVEAU", designation: "— Nouveau produit —",              unite: "pcs",      prixUnitaire: 0    },
];

export const CATALOGUE_SERVICES: CatalogueItem[] = [
  { ref: "SRV-001", designation: "Conception graphique",             unite: "forfait",  prixUnitaire: 3500 },
  { ref: "SRV-002", designation: "Impression grand format",          unite: "m²",       prixUnitaire: 85   },
  { ref: "SRV-003", designation: "Découpe et finition",              unite: "m²",       prixUnitaire: 45   },
  { ref: "SRV-004", designation: "Pose et installation",             unite: "jour",     prixUnitaire: 2500 },
  { ref: "SRV-005", designation: "Montage stand / structure",        unite: "forfait",  prixUnitaire: 5000 },
  { ref: "SRV-006", designation: "Transport et livraison",           unite: "forfait",  prixUnitaire: 800  },
  { ref: "SRV-007", designation: "Habillage véhicule",               unite: "véhicule", prixUnitaire: 4500 },
  { ref: "SRV-008", designation: "Maintenance et retouches",         unite: "heure",    prixUnitaire: 350  },
  { ref: "NOUVEAU", designation: "— Nouveau service —",              unite: "forfait",  prixUnitaire: 0    },
];

export const UNITES = ["pcs", "m²", "ml", "rouleau", "barre", "plaque", "bidon", "lot", "forfait", "heure", "jour", "véhicule", "kg"];
export const TAUX_TVA = [0, 7, 10, 14, 20];

// ─── Types & helpers ─────────────────────────────────────────────────────────

export interface Ligne {
  id: number;
  typeItem: "Produit" | "Service";
  ref: string;
  designation: string;
  description: string;
  quantite: number;
  unite: string;
  prixUnitaire: number;
  remise: number;
  tva: number;
}

let _ligneId = 1;
export const nextLigneId = () => _ligneId++;

export const newLigne = (type: "Produit" | "Service"): Ligne => ({
  id: nextLigneId(),
  typeItem: type,
  ref: "",
  designation: "",
  description: "",
  quantite: 1,
  unite: type === "Service" ? "forfait" : "pcs",
  prixUnitaire: 0,
  remise: 0,
  tva: 20,
});

export const ligneHT  = (l: Ligne) => +(l.quantite * l.prixUnitaire * (1 - l.remise / 100)).toFixed(2);
export const ligneTVA = (l: Ligne) => +(ligneHT(l) * l.tva / 100).toFixed(2);
export const fmt = (n: number) => n.toLocaleString("fr-MA", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const calcTotaux = (lignes: Ligne[]) => {
  const ht  = lignes.reduce((s, l) => s + ligneHT(l), 0);
  const tva = lignes.reduce((s, l) => s + ligneTVA(l), 0);
  return { ht, tva, ttc: +(ht + tva).toFixed(2) };
};

export const tvaDetails = (lignes: Ligne[]) =>
  TAUX_TVA.filter(t => t > 0).map(taux => {
    const base = lignes.filter(l => l.tva === taux).reduce((s, l) => s + ligneHT(l), 0);
    return { taux, base, montant: +(base * taux / 100).toFixed(2) };
  }).filter(t => t.base > 0);
