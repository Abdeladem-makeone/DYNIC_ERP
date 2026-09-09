// ─── Catalogue partagé produits / services ─────────────────────────────────

export interface CatalogueItem {
  id?: number;
  dbId?: string;      // UUID Prisma (pour produitId dans les lignes)
  ref: string;
  designation: string;
  description?: string;
  unite: string;
  prixUnitaire: number;
  tva?: number;
  categorie?: string;
  type?: string;      // PRODUIT | SERVICE | COMPOSE
  cout?: number;      // coût de revient (BOM pour COMPOSE)
  imageUrl?: string | null;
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
  produitId?: string | null;  // UUID Prisma du produit sélectionné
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

// ─── Totaux document (remise globale % + acompte) ────────────────────────────
// Porté du prototype « DYNIC — Gestion commerciale » (calcDoc). Variante % only :
// l'API accepte remiseGlobal en pourcentage et acompte pour devis/commande.

export interface TvaGroup { taux: number; base: number; montant: number; }

export interface DocTotals {
  sousTotal: number;   // somme des lignes HT (avant remise globale)
  remise:    number;   // montant de la remise globale
  totalHT:   number;   // sousTotal - remise
  tvaGroups: TvaGroup[];
  totalTVA:  number;
  totalTTC:  number;
  acompte:   number;
  netAPayer: number;   // totalTTC - acompte
}

export const calcDoc = (
  lignes: Ligne[],
  opts: { remiseGlobalPct?: number; acompte?: number } = {},
): DocTotals => {
  const remiseGlobalPct = opts.remiseGlobalPct ?? 0;
  const acompte = opts.acompte ?? 0;

  const sousTotal = lignes.reduce((s, l) => s + ligneHT(l), 0);
  const remise    = +(sousTotal * remiseGlobalPct / 100).toFixed(2);
  const totalHT   = Math.max(0, +(sousTotal - remise).toFixed(2));
  const factor    = sousTotal > 0 ? totalHT / sousTotal : 1;

  const groups: Record<number, TvaGroup> = {};
  for (const l of lignes) {
    const adjHT = ligneHT(l) * factor;
    const taux  = l.tva || 0;
    if (!groups[taux]) groups[taux] = { taux, base: 0, montant: 0 };
    groups[taux].base    += adjHT;
    groups[taux].montant += adjHT * taux / 100;
  }
  const tvaGroups = Object.values(groups)
    .map(g => ({ taux: g.taux, base: +g.base.toFixed(2), montant: +g.montant.toFixed(2) }))
    .filter(g => g.base > 0)
    .sort((a, b) => a.taux - b.taux);

  const totalTVA  = +tvaGroups.reduce((s, g) => s + g.montant, 0).toFixed(2);
  const totalTTC  = +(totalHT + totalTVA).toFixed(2);
  const netAPayer = +(totalTTC - acompte).toFixed(2);

  return { sousTotal: +sousTotal.toFixed(2), remise, totalHT, tvaGroups, totalTVA, totalTTC, acompte, netAPayer };
};

// ─── Montant en toutes lettres (MAD) ────────────────────────────────────────
// Déplacé depuis components/forms/ApercuDocument.tsx pour partage avec DocumentA4.

const _U = ["","un","deux","trois","quatre","cinq","six","sept","huit","neuf","dix","onze","douze","treize","quatorze","quinze","seize","dix-sept","dix-huit","dix-neuf"];
const _T = ["","","vingt","trente","quarante","cinquante","soixante","soixante","quatre-vingt","quatre-vingt"];
function _diz(n: number): string {
  if (n < 20) return _U[n];
  const t = Math.floor(n / 10), u = n % 10;
  if (t === 7 || t === 9) return _T[t] + (u === 1 && t === 7 ? "-et-" : "-") + _U[10 + u];
  if (u === 0) return _T[t] + (t === 8 ? "s" : "");
  if (u === 1 && t !== 8) return _T[t] + "-et-un";
  return _T[t] + "-" + _U[u];
}
function _cent(n: number): string {
  if (n < 100) return _diz(n);
  const c = Math.floor(n / 100), r = n % 100;
  return (c === 1 ? "" : _U[c] + "-") + "cent" + (r === 0 && c > 1 ? "s" : r > 0 ? "-" + _diz(r) : "");
}
export function montantEnLettres(n: number): string {
  const entier = Math.floor(n), centimes = Math.round((n - entier) * 100);
  if (entier === 0) return "Zéro dirham";
  let s = "";
  if (entier >= 1_000_000) { const m = Math.floor(entier / 1_000_000); s += _cent(m) + (m === 1 ? " million " : " millions "); }
  if (entier >= 1_000) { const k = Math.floor(entier / 1_000) % 1_000; if (k === 1) s += "mille "; else if (k > 1) s += _cent(k) + " mille "; }
  const r = entier % 1_000; if (r > 0) s += _cent(r);
  s = s.trim() + (entier > 1 ? " dirhams" : " dirham");
  if (centimes > 0) s += " et " + _diz(centimes) + (centimes > 1 ? " centimes" : " centime");
  return s.charAt(0).toUpperCase() + s.slice(1);
}
