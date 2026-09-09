// ─── Source de données partagée : Stock ────────────────────────────────────────
// Importée par CataloguePage ET InventairePage pour garantir la cohérence.

export interface StockItem {
  ref: string;
  designation: string;
  categorie: string;
  stock: number;
  unite: string;
  seuil: number;
  emplacement: string;
  statut: "OK" | "Alerte";
}

export interface Mouvement {
  id: number;
  date: string;
  article: string;
  ref: string;
  type: "Entrée" | "Sortie";
  quantite: number;
  motif: string;
}

// ─── Données initiales ─────────────────────────────────────────────────────────

let _stock: StockItem[] = [
  { ref: "ART-001", designation: "Vinyle adhésif blanc 1.52m",   categorie: "Matière première", stock: 45,   unite: "rouleaux", seuil: 20,  emplacement: "Magasin A - Rack 1",    statut: "OK" },
  { ref: "ART-002", designation: "Encre éco-solvant Cyan 1L",    categorie: "Consommable",      stock: 8,    unite: "bidons",   seuil: 15,  emplacement: "Magasin B - Étagère 3",  statut: "Alerte" },
  { ref: "ART-003", designation: "Profilé aluminium 3m",          categorie: "Matière première", stock: 120,  unite: "barres",   seuil: 30,  emplacement: "Magasin C - Sol",        statut: "OK" },
  { ref: "ART-004", designation: "Panneau Dibond 3mm blanc",      categorie: "Matière première", stock: 5,    unite: "plaques",  seuil: 10,  emplacement: "Magasin A - Rack 4",    statut: "Alerte" },
  { ref: "ART-005", designation: "Toile polyester 320g",          categorie: "Matière première", stock: 32,   unite: "rouleaux", seuil: 10,  emplacement: "Magasin A - Rack 2",    statut: "OK" },
  { ref: "ART-006", designation: "Encre éco-solvant Magenta 1L", categorie: "Consommable",      stock: 6,    unite: "bidons",   seuil: 15,  emplacement: "Magasin B - Étagère 3",  statut: "Alerte" },
  { ref: "ART-007", designation: "LED SMD 5050 blanc froid",      categorie: "Composant",        stock: 2500, unite: "pièces",   seuil: 500, emplacement: "Magasin B - Tiroir 12",  statut: "OK" },
  { ref: "ART-008", designation: "Transformateur 12V 150W",       categorie: "Composant",        stock: 18,   unite: "pièces",   seuil: 10,  emplacement: "Magasin B - Étagère 5",  statut: "OK" },
];

let _mouvements: Mouvement[] = [
  { id: 1, date: "2026-04-02", ref: "ART-001", article: "Vinyle adhésif blanc 1.52m",  type: "Sortie",  quantite: 5,    motif: "OF-2026-028 — Panneaux OCP" },
  { id: 2, date: "2026-04-01", ref: "ART-002", article: "Encre éco-solvant Cyan 1L",   type: "Entrée",  quantite: 10,   motif: "BC-2026-067 — PrintSupply" },
  { id: 3, date: "2026-03-30", ref: "ART-003", article: "Profilé aluminium 3m",          type: "Entrée",  quantite: 50,   motif: "BC-2026-065 — AluMaroc" },
  { id: 4, date: "2026-03-28", ref: "ART-004", article: "Panneau Dibond 3mm blanc",     type: "Sortie",  quantite: 8,    motif: "OF-2026-026 — Habillage véhicule" },
  { id: 5, date: "2026-03-25", ref: "ART-007", article: "LED SMD 5050 blanc froid",     type: "Entrée",  quantite: 1000, motif: "BC-2026-064 — LEDPro Import" },
];

let _nextId = 10;

// ─── Accesseurs (lecture) ─────────────────────────────────────────────────────

export const getStockItems = (): StockItem[] => [..._stock];

export const getStockItem = (ref: string): StockItem | null =>
  _stock.find(s => s.ref === ref) ?? null;

export const getMouvements = (ref?: string): Mouvement[] =>
  ref ? [..._mouvements].filter(m => m.ref === ref) : [..._mouvements];

// ─── Mutateurs (écriture) ─────────────────────────────────────────────────────

export const applyMouvement = (
  ref: string,
  type: "Entrée" | "Sortie",
  quantite: number,
  motif: string,
): StockItem | null => {
  const idx = _stock.findIndex(s => s.ref === ref);
  if (idx === -1) return null;

  const item = _stock[idx];
  const newStock = type === "Entrée"
    ? item.stock + quantite
    : Math.max(0, item.stock - quantite);

  const updated: StockItem = {
    ...item,
    stock: newStock,
    statut: newStock <= item.seuil ? "Alerte" : "OK",
  };

  _stock = [..._stock.slice(0, idx), updated, ..._stock.slice(idx + 1)];

  _mouvements = [{
    id: _nextId++,
    date: new Date().toISOString().slice(0, 10),
    ref,
    article: item.designation,
    type,
    quantite,
    motif: motif || "Ajustement manuel",
  }, ..._mouvements];

  return updated;
};
