import { useState, useRef, useCallback, useEffect, useMemo } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft, Save, X, Upload, ImageIcon, Plus, Trash2,
  Package, Layers, Wrench, Factory, Lock, AlertTriangle,
  TrendingUp, ShoppingBag, Calculator, Info, BookOpen,
  RefreshCw, Check,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { PageLoader } from "@/components/PageLoader";
import { apiFetch, apiGet } from "@/lib/api";
import { toast } from "@/components/ui/sonner";
import { fmt } from "@/data/catalogue";

// ═════════════════════════════════════════════════════════════════════════════
// TYPES
// ═════════════════════════════════════════════════════════════════════════════

type ProductType = "PRODUIT_FINI" | "MATIERE_PREMIERE" | "COMPOSE" | "SERVICE";
type TabId = "general" | "prix" | "stock" | "achats" | "nomenclature" | "comptabilite";

interface BomRow {
  _id: string;
  matiereId: string;
  varianteId: string;
  quantite: number;
  unite: string;
  coutUnitaire: number;
  designation: string;
}

interface GammeRow {
  _id: string;
  ordre: number;
  operation: string;
  poste: string;
  tempsMn: number;
  tauxHoraire: number;
}

interface FournAlt {
  _id: string;
  fournisseurId: string;
  nomFournisseur: string;
  refFournisseur: string;
  prixAchatHT: number | null;
  delaiLivraison: number | null;
  qteMinCommande: number | null;
}

interface ProduitForm {
  // Header
  nom: string;
  reference: string;
  type: ProductType;
  photo: string;
  peutEtreVendu: boolean;
  peutEtreAchete: boolean;
  gererStock: boolean;
  // General
  categorieId: string;
  sousCategorie: string;
  description: string;
  notesInternes: string;
  tags: string;
  marque: string;
  codeBarres: string;
  unitVente: string;
  unitAchat: string;
  // Prix
  prixVenteHT: number;
  tvaVente: number;
  prixMinVente: number | null;
  remiseMax: number;
  coutRevient: number;
  // Stock
  stockInitial: number;
  stockMinAlerte: number;
  stockMax: number | null;
  emplacement: string;
  methodeValorisation: "CMUP" | "FIFO";
  delaiReappro: number;
  // Achats
  fournisseurPrincipalId: string;
  refFournisseur: string;
  prixAchatHT: number | null;
  delaiLivraison: number | null;
  qteMinCommande: number;
  unitAchatFournisseur: string;
  // Nomenclature
  bom: BomRow[];
  gamme: GammeRow[];
  soustraitance: number;
  // Comptabilité
  compteVente: string;
  compteAchat: string;
  compteStock: string;
  tvaDed: number;
}

interface MatiereOption {
  id: string;
  reference: string;
  designation: string;
  unite: string;
  prixAchat: number;
  variantes: { id: string; reference: string; marque: string; prixAchat: number }[];
}

interface StockConfigItem { id: string; valeur: string; }
interface StockConfigGroup {
  unite:    StockConfigItem[];
  categorie: StockConfigItem[];
  marque:   StockConfigItem[];
  [key: string]: StockConfigItem[];
}

// ═════════════════════════════════════════════════════════════════════════════
// CONSTANTES
// ═════════════════════════════════════════════════════════════════════════════

const TAUX_FG = 0.15;

const TYPES_CONFIG = [
  {
    key: "PRODUIT_FINI" as ProductType,
    label: "Produit fini",
    icon: <Package size={18} />,
    hint: "Acheté et revendu tel quel. Stock géré en unités.",
    color: "teal",
  },
  {
    key: "MATIERE_PREMIERE" as ProductType,
    label: "Matière première",
    icon: <Layers size={18} />,
    hint: "Consommée en production. Jamais vendue seule. Gérée en m², ml, kg…",
    color: "purple",
  },
  {
    key: "COMPOSE" as ProductType,
    label: "Composé / fabriqué",
    icon: <Factory size={18} />,
    hint: "Fabriqué en interne. Coût calculé depuis la nomenclature.",
    color: "amber",
  },
  {
    key: "SERVICE" as ProductType,
    label: "Service",
    icon: <Wrench size={18} />,
    hint: "Prestation vendue au temps ou au forfait. Pas de stock.",
    color: "rose",
  },
];

const TYPE_COLORS: Record<string, string> = {
  teal:   "bg-teal-50 border-teal-400 text-teal-800",
  purple: "bg-purple-50 border-purple-400 text-purple-800",
  amber:  "bg-amber-50 border-amber-400 text-amber-800",
  rose:   "bg-rose-50 border-rose-400 text-rose-800",
};

const UNITES_VENTE = ["pcs", "m²", "ml", "rouleau", "barre", "plaque", "kg", "L", "heure", "forfait", "jour"];
const UNITES_ACHAT = ["pcs", "rouleau", "barre", "carton", "kg", "L", "plaque"];
const POSTES = ["Atelier découpe", "Impression", "Pose / Installation", "Finition", "Assemblage", "Contrôle qualité"];
const TAUX_TVA_LIST = [0, 7, 10, 14, 20];

const DEFAULT_COMPTES: Record<ProductType, { vente: string; achat: string; stock: string }> = {
  PRODUIT_FINI:     { vente: "7111", achat: "6111", stock: "3111" },
  MATIERE_PREMIERE: { vente: "",     achat: "6121", stock: "3121" },
  COMPOSE:          { vente: "7121", achat: "",     stock: "3141" },
  SERVICE:          { vente: "7061", achat: "",     stock: "" },
};

// ═════════════════════════════════════════════════════════════════════════════
// HELPERS
// ═════════════════════════════════════════════════════════════════════════════

function uid() { return Math.random().toString(36).slice(2); }

function calcMarge(prixVenteHT: number, coutRevient: number) {
  if (prixVenteHT <= 0) return null;
  return Math.round(((prixVenteHT - coutRevient) / prixVenteHT) * 1000) / 10;
}

function margeColor(m: number): string {
  if (m >= 35) return "text-emerald-700";
  if (m >= 15) return "text-amber-600";
  return "text-red-600";
}

function margeBarColor(m: number): string {
  if (m >= 35) return "bg-emerald-500";
  if (m >= 15) return "bg-amber-400";
  return "bg-red-500";
}

function calcCoutCompose(bom: BomRow[], gamme: GammeRow[], soustraitance: number) {
  const coutMatieres = bom.reduce((s, r) => s + r.coutUnitaire * r.quantite, 0);
  const coutMO = gamme.reduce((s, e) => s + (e.tempsMn / 60) * e.tauxHoraire, 0);
  const fg = (coutMatieres + coutMO + soustraitance) * TAUX_FG;
  return { coutMatieres, coutMO, fg, total: coutMatieres + coutMO + soustraitance + fg };
}

function defaultsForType(type: ProductType): Partial<ProduitForm> {
  const comptes = DEFAULT_COMPTES[type];
  const base: Partial<ProduitForm> = {
    compteVente: comptes.vente,
    compteAchat: comptes.achat,
    compteStock: comptes.stock,
  };
  if (type === "SERVICE") {
    base.peutEtreAchete = false;
    base.gererStock = false;
  }
  if (type === "MATIERE_PREMIERE") {
    base.peutEtreVendu = false;
  }
  return base;
}

function emptyForm(): ProduitForm {
  return {
    nom: "", reference: "", type: "PRODUIT_FINI", photo: "",
    peutEtreVendu: true, peutEtreAchete: true, gererStock: true,
    categorieId: "", sousCategorie: "", description: "", notesInternes: "",
    tags: "", marque: "", codeBarres: "", unitVente: "pcs", unitAchat: "pcs",
    prixVenteHT: 0, tvaVente: 20, prixMinVente: null, remiseMax: 15, coutRevient: 0,
    stockInitial: 0, stockMinAlerte: 0, stockMax: null, emplacement: "",
    methodeValorisation: "CMUP", delaiReappro: 7,
    fournisseurPrincipalId: "", refFournisseur: "", prixAchatHT: null,
    delaiLivraison: null, qteMinCommande: 1, unitAchatFournisseur: "pcs",
    bom: [], gamme: [], soustraitance: 0,
    compteVente: "7111", compteAchat: "6111", compteStock: "3111", tvaDed: 20,
  };
}

function apiToForm(p: any): ProduitForm {
  // Mapper le type DB → type spec
  let type: ProductType = "PRODUIT_FINI";
  if (p.type === "SERVICE")          type = "SERVICE";
  else if (p.type === "COMPOSE")     type = "COMPOSE";
  else if (p.type === "MATIERE_PREMIERE") type = "MATIERE_PREMIERE";
  else if (p.categorie === "Matière première") type = "MATIERE_PREMIERE"; // legacy

  const bom: BomRow[] = (p.compositions ?? []).map((c: any) => ({
    _id: c.id ?? uid(),
    matiereId:   c.matiereId   ?? "",
    varianteId:  c.varianteId  ?? "",
    quantite:    Number(c.quantite ?? 1),
    unite:       c.unite ?? "pcs",
    coutUnitaire: Number(c.variante?.prixAchat ?? c.matiere?.prixAchat ?? 0),
    designation: c.matiere?.designation ?? c.variante?.reference ?? "",
  }));

  const gamme: GammeRow[] = (p.gamme ?? []).map((e: any) => ({
    _id: e.id ?? uid(),
    ordre:       e.ordre,
    operation:   e.operation ?? "",
    poste:       e.poste ?? "",
    tempsMn:     Number(e.tempsMn ?? 0),
    tauxHoraire: Number(e.tauxHoraire ?? 0),
  }));

  return {
    nom:         p.nom ?? "",
    reference:   p.reference ?? "",
    type,
    photo:       p.imageUrl ?? "",
    peutEtreVendu:  p.vendable ?? true,
    peutEtreAchete: p.achatable ?? true,
    gererStock:     p.gererStock ?? true,
    categorieId:    p.categorie ?? "",
    sousCategorie:  p.sousCategorie ?? "",
    description:    p.description ?? "",
    notesInternes:  p.notesInternes ?? "",
    tags:           (Array.isArray(p.tags) ? p.tags.join(", ") : (p.etiquettes ?? "")),
    marque:         p.marque ?? "",
    codeBarres:     p.codeBarres ?? "",
    unitVente:      p.unite ?? "pcs",
    unitAchat:      p.uniteAchat ?? p.unite ?? "pcs",
    prixVenteHT:    Number(p.prix ?? 0),
    tvaVente:       Number(p.tva ?? 20),
    prixMinVente:   p.prixMinVente != null ? Number(p.prixMinVente) : null,
    remiseMax:      Number(p.remiseMax ?? 15),
    coutRevient:    Number(p.cout ?? 0),
    stockInitial:   0, // toujours 0 en édition (on ne réinitialise pas)
    stockMinAlerte: Number(p.stockMin ?? 0),
    stockMax:       p.stockMax != null ? Number(p.stockMax) : null,
    emplacement:    p.emplacement ?? "",
    methodeValorisation: p.methodeValorisation ?? "CMUP",
    delaiReappro:   Number(p.delaiReappro ?? 7),
    fournisseurPrincipalId: p.fournisseurPrincipalId ?? "",
    refFournisseur:  p.refFournisseur ?? "",
    prixAchatHT:     p.prixAchatHT != null ? Number(p.prixAchatHT) : null,
    delaiLivraison:  p.delaiLivraison ?? null,
    qteMinCommande:  Number(p.qteMinCommande ?? 1),
    unitAchatFournisseur: p.unitAchatFournisseur ?? "pcs",
    bom, gamme,
    soustraitance: 0,
    compteVente:   p.compteVente ?? "",
    compteAchat:   p.compteAchat ?? "",
    compteStock:   p.compteStock ?? "",
    tvaDed:        Number(p.tvaDed ?? 20),
  };
}

function formToApi(f: ProduitForm) {
  // Mapper type spec → type DB
  const dbType =
    f.type === "PRODUIT_FINI"     ? "PRODUIT_FINI" :
    f.type === "MATIERE_PREMIERE" ? "MATIERE_PREMIERE" :
    f.type === "COMPOSE"          ? "COMPOSE" : "SERVICE";

  const tags = f.tags
    .split(",")
    .map(t => t.trim())
    .filter(Boolean);

  return {
    nom:           f.nom.trim(),
    reference:     f.reference.trim() || undefined,
    type:          dbType,
    imageUrl:      f.photo || undefined,
    vendable:      f.peutEtreVendu,
    achatable:     f.peutEtreAchete,
    gererStock:    f.gererStock,
    categorie:     f.categorieId || undefined,
    sousCategorie: f.sousCategorie || undefined,
    description:   f.description || undefined,
    notesInternes: f.notesInternes || undefined,
    tags,
    marque:        f.marque || undefined,
    codeBarres:    f.codeBarres || undefined,
    unite:         f.unitVente,
    uniteAchat:    f.unitAchat !== f.unitVente ? f.unitAchat : undefined,
    prix:          f.prixVenteHT,
    tva:           f.tvaVente,
    prixMinVente:  f.prixMinVente,
    remiseMax:     f.remiseMax,
    cout:          f.coutRevient,
    stockMin:      f.stockMinAlerte,
    stockMax:      f.stockMax,
    emplacement:   f.emplacement || undefined,
    methodeValorisation: f.methodeValorisation,
    delaiReappro:  f.delaiReappro,
    fournisseurPrincipalId: f.fournisseurPrincipalId || undefined,
    refFournisseur: f.refFournisseur || undefined,
    prixAchatHT:   f.prixAchatHT,
    delaiLivraison: f.delaiLivraison,
    qteMinCommande: f.qteMinCommande,
    unitAchatFournisseur: f.unitAchatFournisseur || undefined,
    compteVente:   f.compteVente || undefined,
    compteAchat:   f.compteAchat || undefined,
    compteStock:   f.compteStock || undefined,
    tvaDed:        f.tvaDed,
    stockInitial:  f.stockInitial > 0 ? f.stockInitial : undefined,
    // BOM
    compositions: f.type === "COMPOSE"
      ? f.bom.filter(r => r.matiereId).map(r => ({
          matiereId:   r.matiereId,
          varianteId:  r.varianteId || undefined,
          quantite:    r.quantite,
          unite:       r.unite,
          coutUnitaire: r.coutUnitaire,
        }))
      : [],
    // Gamme
    gamme: f.type === "COMPOSE"
      ? f.gamme.filter(e => e.operation).map((e, i) => ({
          ordre:       i,
          operation:   e.operation,
          poste:       e.poste,
          tempsMn:     e.tempsMn,
          tauxHoraire: e.tauxHoraire,
        }))
      : [],
  };
}

// ═════════════════════════════════════════════════════════════════════════════
// SOUS-COMPOSANTS
// ═════════════════════════════════════════════════════════════════════════════

// ─── Upload photo ─────────────────────────────────────────────────────────────
function PhotoZone({ url, onChange }: { url: string; onChange: (u: string) => void }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  const handleFile = useCallback(async (file: File) => {
    if (!file.type.startsWith("image/")) { toast.error("Fichier non supporté"); return; }
    setUploading(true);
    try {
      const reader = new FileReader();
      reader.onload = async (e) => {
        const data = e.target?.result as string;
        const res = await apiFetch("/api/upload/logo", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ data }),
        });
        if (res.ok) { const json = await res.json(); onChange(json.url ?? ""); }
        else toast.error("Erreur lors de l'upload");
        setUploading(false);
      };
      reader.readAsDataURL(file);
    } catch { toast.error("Erreur upload"); setUploading(false); }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div
      className="relative w-28 h-28 rounded-xl border-2 border-dashed border-border bg-muted/30 flex items-center justify-center overflow-hidden cursor-pointer hover:border-primary/60 transition-colors group shrink-0"
      onClick={() => fileRef.current?.click()}
      onDrop={e => { e.preventDefault(); e.dataTransfer.files[0] && handleFile(e.dataTransfer.files[0]); }}
      onDragOver={e => e.preventDefault()}
    >
      {url ? (
        <>
          <img src={url} alt="photo" className="w-full h-full object-cover" />
          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
            <Upload size={18} className="text-white" />
          </div>
          <button type="button" className="absolute top-1 right-1 p-0.5 rounded-full bg-black/60 text-white opacity-0 group-hover:opacity-100 transition-opacity"
            onClick={e => { e.stopPropagation(); onChange(""); }}>
            <X size={10} />
          </button>
        </>
      ) : (
        <div className="flex flex-col items-center gap-1 text-muted-foreground">
          {uploading ? <div className="w-5 h-5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
            : <><ImageIcon size={24} /><span className="text-[10px] text-center px-1">Photo</span></>}
        </div>
      )}
      <input ref={fileRef} type="file" accept="image/*" className="hidden"
        onChange={e => e.target.files?.[0] && handleFile(e.target.files[0])} />
    </div>
  );
}

// ─── Ligne BOM ────────────────────────────────────────────────────────────────
function BomRowItem({ row, matieres, unitesOptions, onChange, onRemove }: {
  row: BomRow;
  matieres: MatiereOption[];
  unitesOptions: string[];
  onChange: (patch: Partial<BomRow>) => void;
  onRemove: () => void;
}) {
  const m = matieres.find(x => x.id === row.matiereId);
  const variantes = m?.variantes ?? [];

  return (
    <tr className="border-b last:border-0">
      <td className="p-2">
        <Select value={row.matiereId} onValueChange={v => {
          const mat = matieres.find(x => x.id === v);
          const va = mat?.variantes[0];
          onChange({
            matiereId: v,
            varianteId: va?.id ?? "",
            unite: mat?.unite ?? "pcs",
            coutUnitaire: Number(va?.prixAchat ?? mat?.prixAchat ?? 0),
            designation: mat?.designation ?? "",
          });
        }}>
          <SelectTrigger className="h-8 text-xs">
            <SelectValue placeholder="Choisir matière…" />
          </SelectTrigger>
          <SelectContent>
            {matieres.map(m => (
              <SelectItem key={m.id} value={m.id}>{m.designation} ({m.reference})</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </td>
      {variantes.length > 1 && (
        <td className="p-2">
          <Select value={row.varianteId} onValueChange={v => {
            const va = variantes.find(x => x.id === v);
            onChange({ varianteId: v, coutUnitaire: Number(va?.prixAchat ?? 0) });
          }}>
            <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Marque…" /></SelectTrigger>
            <SelectContent>
              {variantes.map(v => <SelectItem key={v.id} value={v.id}>{v.marque}</SelectItem>)}
            </SelectContent>
          </Select>
        </td>
      )}
      <td className="p-2 w-24">
        <Input type="number" min={0} step="0.01" value={row.quantite} className="h-8 text-xs"
          onChange={e => onChange({ quantite: Number(e.target.value) })} />
      </td>
      <td className="p-2 w-20">
        <Select value={row.unite} onValueChange={v => onChange({ unite: v })}>
          <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
          <SelectContent>{unitesOptions.map(u => <SelectItem key={u} value={u}>{u}</SelectItem>)}</SelectContent>
        </Select>
      </td>
      <td className="p-2 w-28 text-right text-xs text-muted-foreground">{fmt(row.coutUnitaire)} / u</td>
      <td className="p-2 w-28 text-right text-sm font-medium">{fmt(row.coutUnitaire * row.quantite)}</td>
      <td className="p-2 w-10">
        <button type="button" onClick={onRemove} className="text-muted-foreground hover:text-destructive">
          <Trash2 size={14} />
        </button>
      </td>
    </tr>
  );
}

// ─── Ligne Gamme ──────────────────────────────────────────────────────────────
function GammeRowItem({ row, index, onChange, onRemove }: {
  row: GammeRow; index: number;
  onChange: (patch: Partial<GammeRow>) => void;
  onRemove: () => void;
}) {
  const coutEtape = (row.tempsMn / 60) * row.tauxHoraire;
  return (
    <tr className="border-b last:border-0">
      <td className="p-2 w-10 text-center text-xs text-muted-foreground">{index + 1}</td>
      <td className="p-2">
        <Input value={row.operation} className="h-8 text-xs" placeholder="Nom de l'opération"
          onChange={e => onChange({ operation: e.target.value })} />
      </td>
      <td className="p-2">
        <Select value={row.poste} onValueChange={v => onChange({ poste: v })}>
          <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Poste…" /></SelectTrigger>
          <SelectContent>
            {POSTES.map(p => <SelectItem key={p} value={p}>{p}</SelectItem>)}
          </SelectContent>
        </Select>
      </td>
      <td className="p-2 w-24">
        <Input type="number" min={0} step="0.5" value={row.tempsMn} className="h-8 text-xs"
          onChange={e => onChange({ tempsMn: Number(e.target.value) })} />
      </td>
      <td className="p-2 w-28">
        <Input type="number" min={0} step="10" value={row.tauxHoraire} className="h-8 text-xs"
          onChange={e => onChange({ tauxHoraire: Number(e.target.value) })} />
      </td>
      <td className="p-2 w-24 text-right text-sm font-medium">{fmt(coutEtape)}</td>
      <td className="p-2 w-10">
        <button type="button" onClick={onRemove} className="text-muted-foreground hover:text-destructive">
          <Trash2 size={14} />
        </button>
      </td>
    </tr>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
// PAGE PRINCIPALE
// ═════════════════════════════════════════════════════════════════════════════

export default function ProduitFormPage() {
  const { produitId } = useParams<{ produitId?: string }>();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const isEdit = Boolean(produitId);

  const [form, setForm] = useState<ProduitForm>(emptyForm());
  const [activeTab, setActiveTab] = useState<TabId>("general");
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [refAuto, setRefAuto] = useState(!isEdit); // true = référence encore auto-générée

  // Chargement en mode édition
  const { isLoading } = useQuery({
    queryKey: ["produit", produitId],
    queryFn: () => apiGet<any>(`/api/produits/${produitId}`),
    enabled: isEdit,
    select: (data) => {
      const f = apiToForm(data);
      setForm(f);
      setRefAuto(false);
      setDirty(false);
      return data;
    },
  });

  // Fournisseurs (pour les selects)
  const { data: fournisseursData } = useQuery({
    queryKey: ["fournisseurs-catalogue"],
    queryFn: () => apiGet<{ items: { id: string; nom: string; code: string }[] }>("/api/fournisseurs?limit=200"),
    select: d => d.items ?? [],
  });
  const fournisseurs = fournisseursData ?? [];

  // Matières pour BOM
  const { data: matieresData } = useQuery({
    queryKey: ["matieres-catalogue"],
    queryFn: () => apiGet<MatiereOption[]>("/api/matieres/catalogue"),
  });
  const matieres: MatiereOption[] = matieresData ?? [];

  // Référentiels stock (unités, catégories, marques depuis StockConfig)
  const { data: stockConfig } = useQuery<StockConfigGroup>({
    queryKey: ["stock-config"],
    queryFn: () => apiGet<StockConfigGroup>("/api/stock-config"),
    staleTime: 5 * 60_000,
  });
  const cfgUnites     = stockConfig?.unite?.map(c => c.valeur)     ?? [];
  const cfgCategories = stockConfig?.categorie?.map(c => c.valeur) ?? [];
  const cfgMarques    = stockConfig?.marque?.map(c => c.valeur)    ?? [];
  // Fallback sur les listes hardcodées si la config est vide
  const unitesOptions      = cfgUnites.length > 0 ? cfgUnites : UNITES_VENTE;
  const unitesAchatOptions = cfgUnites.length > 0 ? cfgUnites : UNITES_ACHAT;

  // Nombre de produits pour auto-référence
  const { data: prodCount } = useQuery({
    queryKey: ["produits-count"],
    queryFn: () => apiGet<{ total: number }>("/api/produits?limit=1").then(d => (d as any).total ?? 0),
    enabled: !isEdit,
  });

  // ─── Setters ────────────────────────────────────────────────────────────────
  const set = <K extends keyof ProduitForm>(k: K, v: ProduitForm[K]) => {
    setForm(f => ({ ...f, [k]: v }));
    setDirty(true);
  };

  const setNom = (nom: string) => {
    setForm(f => {
      const updated = { ...f, nom };
      if (refAuto) {
        const prefix = nom.slice(0, 3).toUpperCase().replace(/\s/g, "").replace(/[^A-Z0-9]/g, "") || "PRD";
        const num = String((prodCount as number ?? 0) + 1).padStart(4, "0");
        updated.reference = `${prefix}-${num}`;
      }
      return updated;
    });
    setDirty(true);
  };

  const setType = (type: ProductType) => {
    setForm(f => ({
      ...f,
      type,
      activeTab: "general" as TabId,
      ...defaultsForType(type),
    }));
    setActiveTab("general");
    setDirty(true);
  };

  // ─── BOM helpers ────────────────────────────────────────────────────────────
  const addBomRow = () => set("bom", [...form.bom, { _id: uid(), matiereId: "", varianteId: "", quantite: 1, unite: "pcs", coutUnitaire: 0, designation: "" }]);
  const updateBomRow = (id: string, patch: Partial<BomRow>) => set("bom", form.bom.map(r => r._id === id ? { ...r, ...patch } : r));
  const removeBomRow = (id: string) => set("bom", form.bom.filter(r => r._id !== id));

  // ─── Gamme helpers ──────────────────────────────────────────────────────────
  const addGammeRow = () => set("gamme", [...form.gamme, { _id: uid(), ordre: form.gamme.length, operation: "", poste: POSTES[0], tempsMn: 30, tauxHoraire: 150 }]);
  const updateGammeRow = (id: string, patch: Partial<GammeRow>) => set("gamme", form.gamme.map(r => r._id === id ? { ...r, ...patch } : r));
  const removeGammeRow = (id: string) => set("gamme", form.gamme.filter(r => r._id !== id));

  // ─── Calculs dérivés (jamais stockés) ───────────────────────────────────────
  const prixTTC = form.prixVenteHT * (1 + form.tvaVente / 100);

  const coutCompose = useMemo(
    () => form.type === "COMPOSE" ? calcCoutCompose(form.bom, form.gamme, form.soustraitance) : null,
    [form.type, form.bom, form.gamme, form.soustraitance]
  );

  // Injecter automatiquement le coût calculé si COMPOSE
  const effectiveCout = form.type === "COMPOSE" && coutCompose ? coutCompose.total : form.coutRevient;

  const marge = useMemo(
    () => calcMarge(form.prixVenteHT, effectiveCout),
    [form.prixVenteHT, effectiveCout]
  );

  // ─── Onglets (tous toujours visibles, certains verrouillés) ─────────────────
  const tabsConfig: { id: TabId; label: string; icon: React.ReactNode; locked: boolean; lockMsg: string }[] = [
    { id: "general",      label: "Informations générales", icon: <Info size={14} />,       locked: false,    lockMsg: "" },
    { id: "prix",         label: "Prix & coûts",           icon: <TrendingUp size={14} />,  locked: false,    lockMsg: "" },
    { id: "stock",        label: "Stock",                  icon: <Package size={14} />,     locked: form.type === "SERVICE", lockMsg: "Aucun stock à gérer pour un service." },
    { id: "achats",       label: "Achats",                 icon: <ShoppingBag size={14} />, locked: !form.peutEtreAchete, lockMsg: "Activez 'Peut être acheté' pour accéder à cet onglet." },
    { id: "nomenclature", label: "Nomenclature",           icon: <Factory size={14} />,     locked: form.type !== "COMPOSE", lockMsg: "La nomenclature est disponible uniquement pour les produits de type Composé / fabriqué." },
    { id: "comptabilite", label: "Comptabilité",           icon: <Calculator size={14} />,  locked: false,    lockMsg: "" },
  ];

  const handleTabClick = (tab: typeof tabsConfig[0]) => {
    if (tab.locked) { toast.info(tab.lockMsg); return; }
    setActiveTab(tab.id);
  };

  // ─── Validation ─────────────────────────────────────────────────────────────
  const validate = () => {
    if (!form.nom.trim() || form.nom.trim().length < 2) {
      toast.error("Le nom du produit est requis (minimum 2 caractères)");
      setActiveTab("general");
      return false;
    }
    if (!form.categorieId) {
      toast.error("La catégorie est requise");
      setActiveTab("general");
      return false;
    }
    if (form.peutEtreVendu && form.prixVenteHT <= 0) {
      toast.error("Le prix de vente est requis si le produit peut être vendu");
      setActiveTab("prix");
      return false;
    }
    if (form.type === "COMPOSE" && form.bom.length === 0) {
      toast.error("Un produit composé doit avoir au moins une matière dans la nomenclature");
      setActiveTab("nomenclature");
      return false;
    }
    return true;
  };

  const warnIfNeeded = () => {
    if (marge !== null && marge < 15) toast.warning("Attention : marge faible sur ce produit");
    if (form.stockInitial > 0 && !form.fournisseurPrincipalId) toast.info("Pensez à renseigner un fournisseur");
    if (form.type === "COMPOSE" && form.gamme.length === 0) toast.info("Aucune étape de fabrication — le coût MO sera 0");
  };

  // ─── Sauvegarde ─────────────────────────────────────────────────────────────
  const handleSave = async (asBrouillon = false) => {
    if (!asBrouillon && !validate()) return;
    setSaving(true);
    try {
      const payload: any = formToApi(form);
      // Injecter coût calculé si COMPOSE
      if (form.type === "COMPOSE" && coutCompose) {
        payload.cout = +coutCompose.total.toFixed(2);
      }
      if (asBrouillon) payload.statut = "BROUILLON";

      const res = isEdit
        ? await apiFetch(`/api/produits/${produitId}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          })
        : await apiFetch("/api/produits", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        toast.error((body as any).error ?? "Erreur lors de la sauvegarde");
        return;
      }

      const saved = await res.json();
      qc.invalidateQueries({ queryKey: ["catalogue"] });
      qc.invalidateQueries({ queryKey: ["produits"] });

      if (!asBrouillon) warnIfNeeded();
      toast.success(isEdit ? "Produit mis à jour" : "Produit créé avec succès");
      setDirty(false);

      if (!asBrouillon) {
        navigate(`/stock/produits`);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    if (dirty && !window.confirm("Des modifications non sauvegardées seront perdues. Continuer ?")) return;
    navigate("/stock/produits");
  };

  if (isEdit && isLoading) return <PageLoader />;

  const currentTabCfg = tabsConfig.find(t => t.id === activeTab)!;

  // ═══════════════════════════════════════════════════════════════════════════
  // RENDU
  // ═══════════════════════════════════════════════════════════════════════════

  return (
    <div className="flex flex-col min-h-full bg-background">

      {/* ── Barre d'actions sticky ── */}
      <div className="sticky top-0 z-20 bg-background/95 backdrop-blur border-b px-6 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={handleCancel} className="gap-1">
            <ArrowLeft size={16} /> Retour
          </Button>
          <div className="h-4 w-px bg-border" />
          <span className="text-sm font-medium">{isEdit ? "Modifier le produit" : "Nouveau produit"}</span>
          {dirty && <Badge variant="outline" className="text-xs">Modifié</Badge>}
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => handleSave(true)} disabled={saving}>
            <BookOpen size={15} className="mr-1" /> Brouillon
          </Button>
          <Button size="sm" onClick={() => handleSave(false)} disabled={saving} className="gap-1 bg-emerald-600 hover:bg-emerald-700">
            {saving ? <RefreshCw size={15} className="animate-spin" /> : <Save size={15} />}
            Enregistrer
          </Button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-6 py-5 max-w-5xl mx-auto w-full">

        {/* ── HEADER CARD — Photo + Nom + Type + Toggles ── */}
        <div className="bg-card border rounded-xl p-5 mb-4">
          <div className="flex gap-4">
            <PhotoZone url={form.photo} onChange={v => set("photo", v)} />

            <div className="flex-1 space-y-3">
              {/* Nom */}
              <div>
                <Input
                  placeholder="Nom du produit *"
                  value={form.nom}
                  onChange={e => setNom(e.target.value)}
                  className="text-lg font-medium h-11"
                />
              </div>

              {/* Sélecteur de type — 4 boutons exclusifs */}
              <div className="grid grid-cols-4 gap-2">
                {TYPES_CONFIG.map(t => {
                  const active = form.type === t.key;
                  return (
                    <button
                      key={t.key}
                      type="button"
                      title={t.hint}
                      onClick={() => setType(t.key)}
                      className={`flex flex-col items-center gap-1 p-2 rounded-lg border-2 text-xs font-medium transition-all ${
                        active
                          ? TYPE_COLORS[t.color]
                          : "bg-background border-border text-muted-foreground hover:border-muted-foreground/50"
                      }`}
                    >
                      {t.icon}
                      <span className="text-center leading-tight">{t.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Toggles */}
              <div className="flex items-center gap-5 pt-1">
                <label className="flex items-center gap-2 text-sm cursor-pointer">
                  <Switch checked={form.peutEtreVendu} onCheckedChange={v => set("peutEtreVendu", v)} />
                  <span>Peut être vendu</span>
                </label>
                <label className="flex items-center gap-2 text-sm cursor-pointer">
                  <Switch checked={form.peutEtreAchete} onCheckedChange={v => set("peutEtreAchete", v)} />
                  <span>Peut être acheté</span>
                </label>
                {form.type !== "SERVICE" && (
                  <label className="flex items-center gap-2 text-sm cursor-pointer">
                    <Switch checked={form.gererStock} onCheckedChange={v => set("gererStock", v)} />
                    <span>Gérer le stock</span>
                  </label>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* ── ONGLETS ── */}
        <div className="bg-card border rounded-xl overflow-hidden">
          {/* Nav */}
          <div className="flex border-b overflow-x-auto">
            {tabsConfig.map(tab => (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleTabClick(tab)}
                className={`flex items-center gap-1.5 px-4 py-3 text-sm whitespace-nowrap border-b-2 transition-colors ${
                  activeTab === tab.id
                    ? "border-emerald-600 text-emerald-700 font-medium"
                    : tab.locked
                      ? "border-transparent text-muted-foreground/50 cursor-not-allowed"
                      : "border-transparent text-muted-foreground hover:text-foreground hover:border-muted-foreground/30"
                }`}
              >
                {tab.locked ? <Lock size={13} className="opacity-50" /> : tab.icon}
                {tab.label}
              </button>
            ))}
          </div>

          {/* Contenu onglet */}
          <div className="p-5">
            {currentTabCfg.locked ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <Lock size={36} className="text-muted-foreground/30 mb-3" />
                <p className="text-muted-foreground text-sm max-w-sm">{currentTabCfg.lockMsg}</p>
              </div>
            ) : (
              <>
                {/* ── GÉNÉRAL ── */}
                {activeTab === "general" && (
                  <div className="space-y-5">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <Label>Référence interne *</Label>
                        <Input value={form.reference}
                          onChange={e => { set("reference", e.target.value); setRefAuto(false); }}
                          placeholder="Auto-générée" />
                        {refAuto && <p className="text-xs text-muted-foreground">Auto-générée depuis le nom</p>}
                      </div>
                      <div className="space-y-1.5">
                        <Label>Code-barres / QR</Label>
                        <Input value={form.codeBarres} onChange={e => set("codeBarres", e.target.value)} placeholder="EAN13 ou libre" />
                      </div>
                      <div className="space-y-1.5">
                        <Label>Catégorie *</Label>
                        {cfgCategories.length > 0 ? (
                          <Select value={form.categorieId} onValueChange={v => set("categorieId", v)}>
                            <SelectTrigger><SelectValue placeholder="Sélectionner…" /></SelectTrigger>
                            <SelectContent>
                              {/* valeur existante absente de la config (mode édition) */}
                              {form.categorieId && !cfgCategories.includes(form.categorieId) && (
                                <SelectItem value={form.categorieId}>{form.categorieId}</SelectItem>
                              )}
                              {cfgCategories.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                            </SelectContent>
                          </Select>
                        ) : (
                          <Input value={form.categorieId} onChange={e => set("categorieId", e.target.value)} placeholder="ex : Panneau, Vinyle, Impression…" />
                        )}
                      </div>
                      <div className="space-y-1.5">
                        <Label>Sous-catégorie</Label>
                        <Input value={form.sousCategorie} onChange={e => set("sousCategorie", e.target.value)} />
                      </div>
                      <div className="space-y-1.5">
                        <Label>Unité de vente *</Label>
                        <Select value={form.unitVente} onValueChange={v => set("unitVente", v)}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {/* valeur existante absente de la config (mode édition) */}
                            {form.unitVente && !unitesOptions.includes(form.unitVente) && (
                              <SelectItem value={form.unitVente}>{form.unitVente}</SelectItem>
                            )}
                            {unitesOptions.map(u => <SelectItem key={u} value={u}>{u}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1.5">
                        <Label>Unité d'achat</Label>
                        <Select value={form.unitAchat} onValueChange={v => set("unitAchat", v)}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {form.unitAchat && !unitesAchatOptions.includes(form.unitAchat) && (
                              <SelectItem value={form.unitAchat}>{form.unitAchat}</SelectItem>
                            )}
                            {unitesAchatOptions.map(u => <SelectItem key={u} value={u}>{u}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1.5">
                        <Label>Marque / Fabricant</Label>
                        <Input value={form.marque} onChange={e => set("marque", e.target.value)} list="cfg-marques-prod" placeholder="Libre ou suggestion…" />
                        {cfgMarques.length > 0 && (
                          <datalist id="cfg-marques-prod">
                            {cfgMarques.map(m => <option key={m} value={m} />)}
                          </datalist>
                        )}
                      </div>
                      <div className="space-y-1.5">
                        <Label>Tags</Label>
                        <Input value={form.tags} onChange={e => set("tags", e.target.value)} placeholder="tag1, tag2, tag3" />
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <Label>Description courte</Label>
                      <Input value={form.description} onChange={e => set("description", e.target.value)} placeholder="Affichée sur devis & factures" />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Notes internes</Label>
                      <Textarea value={form.notesInternes} onChange={e => set("notesInternes", e.target.value)} rows={3} placeholder="Non visible sur documents clients" />
                    </div>
                  </div>
                )}

                {/* ── PRIX & COÛTS ── */}
                {activeTab === "prix" && (
                  <div className="space-y-5">
                    <div className="grid grid-cols-3 gap-4">
                      <div className="space-y-1.5">
                        <Label>Prix de vente HT {form.peutEtreVendu ? "*" : ""}</Label>
                        <Input type="number" min={0} step="0.01" value={form.prixVenteHT}
                          onChange={e => set("prixVenteHT", Number(e.target.value))} />
                      </div>
                      <div className="space-y-1.5">
                        <Label>TVA applicable</Label>
                        <Select value={String(form.tvaVente)} onValueChange={v => set("tvaVente", Number(v))}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>{TAUX_TVA_LIST.map(t => <SelectItem key={t} value={String(t)}>{t}%</SelectItem>)}</SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1.5">
                        <Label>Prix TTC (calculé)</Label>
                        <Input readOnly value={prixTTC.toFixed(2)} className="bg-muted/50 font-medium" />
                      </div>
                      <div className="space-y-1.5">
                        <Label>Prix minimum de vente</Label>
                        <Input type="number" min={0} step="0.01" value={form.prixMinVente ?? ""}
                          onChange={e => set("prixMinVente", e.target.value ? Number(e.target.value) : null)} placeholder="Optionnel" />
                      </div>
                      <div className="space-y-1.5">
                        <Label>Coût de revient {form.type === "COMPOSE" ? "(calculé)" : ""}</Label>
                        <Input type="number" min={0} step="0.01"
                          value={form.type === "COMPOSE" ? (coutCompose?.total ?? 0).toFixed(2) : form.coutRevient}
                          readOnly={form.type === "COMPOSE"}
                          onChange={e => set("coutRevient", Number(e.target.value))}
                          className={form.type === "COMPOSE" ? "bg-muted/50 font-medium" : ""} />
                        {form.type === "COMPOSE" && <p className="text-xs text-muted-foreground">Calculé depuis la nomenclature</p>}
                      </div>
                      <div className="space-y-1.5">
                        <Label>Remise max autorisée (%)</Label>
                        <Input type="number" min={0} max={100} value={form.remiseMax}
                          onChange={e => set("remiseMax", Number(e.target.value))} />
                      </div>
                    </div>

                    {/* Affichage marge */}
                    {marge !== null && (
                      <div className="bg-muted/40 rounded-lg p-4">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-sm font-medium">Marge brute</span>
                          <div className="flex items-center gap-3">
                            <span className={`text-xl font-bold ${margeColor(marge)}`}>{marge}%</span>
                            <span className="text-sm text-muted-foreground">{fmt(form.prixVenteHT - effectiveCout)} / unité</span>
                          </div>
                        </div>
                        <div className="w-full h-2.5 bg-muted rounded-full overflow-hidden">
                          <div className={`h-full rounded-full transition-all ${margeBarColor(marge)}`}
                            style={{ width: `${Math.min(marge, 100)}%` }} />
                        </div>
                        <div className="flex justify-between text-xs text-muted-foreground mt-1">
                          <span>0%</span><span className="text-amber-600">15%</span><span className="text-emerald-600">35%</span><span>100%</span>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* ── STOCK ── */}
                {activeTab === "stock" && (
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label>Stock initial</Label>
                      <Input type="number" min={0} step="0.01" value={form.stockInitial}
                        onChange={e => set("stockInitial", Number(e.target.value))} />
                      {isEdit && <p className="text-xs text-muted-foreground">En édition, utilisez un mouvement de stock pour ajuster.</p>}
                    </div>
                    <div className="space-y-1.5">
                      <Label>Stock minimum d'alerte</Label>
                      <Input type="number" min={0} step="0.01" value={form.stockMinAlerte}
                        onChange={e => set("stockMinAlerte", Number(e.target.value))} />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Stock maximum</Label>
                      <Input type="number" min={0} step="0.01" value={form.stockMax ?? ""}
                        onChange={e => set("stockMax", e.target.value ? Number(e.target.value) : null)} placeholder="Optionnel" />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Emplacement entrepôt</Label>
                      <Input value={form.emplacement} onChange={e => set("emplacement", e.target.value)} placeholder="Rayon A, Étagère 3…" />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Méthode de valorisation</Label>
                      <Select value={form.methodeValorisation} onValueChange={v => set("methodeValorisation", v as "CMUP" | "FIFO")}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="CMUP">CMUP (Coût moyen pondéré)</SelectItem>
                          <SelectItem value="FIFO">FIFO (Premier entré, premier sorti)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label>Délai de réapprovisionnement (jours)</Label>
                      <Input type="number" min={0} value={form.delaiReappro}
                        onChange={e => set("delaiReappro", Number(e.target.value))} />
                    </div>
                  </div>
                )}

                {/* ── ACHATS ── */}
                {activeTab === "achats" && (
                  <div className="space-y-5">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <Label>Fournisseur principal</Label>
                        <Select value={form.fournisseurPrincipalId || "__none__"} onValueChange={v => set("fournisseurPrincipalId", v === "__none__" ? "" : v)}>
                          <SelectTrigger><SelectValue placeholder="Sélectionner…" /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="__none__">— Aucun —</SelectItem>
                            {fournisseurs.map(f => <SelectItem key={f.id} value={f.id}>{f.nom} ({f.code})</SelectItem>)}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1.5">
                        <Label>Référence fournisseur</Label>
                        <Input value={form.refFournisseur} onChange={e => set("refFournisseur", e.target.value)} placeholder="Réf. dans son catalogue" />
                      </div>
                      <div className="space-y-1.5">
                        <Label>Prix d'achat HT</Label>
                        <Input type="number" min={0} step="0.01" value={form.prixAchatHT ?? ""}
                          onChange={e => set("prixAchatHT", e.target.value ? Number(e.target.value) : null)} />
                      </div>
                      <div className="space-y-1.5">
                        <Label>Délai de livraison (jours)</Label>
                        <Input type="number" min={0} value={form.delaiLivraison ?? ""}
                          onChange={e => set("delaiLivraison", e.target.value ? Number(e.target.value) : null)} />
                      </div>
                      <div className="space-y-1.5">
                        <Label>Quantité minimum de commande</Label>
                        <Input type="number" min={1} step="0.01" value={form.qteMinCommande}
                          onChange={e => set("qteMinCommande", Number(e.target.value))} />
                      </div>
                      <div className="space-y-1.5">
                        <Label>Unité d'achat fournisseur</Label>
                        <Select value={form.unitAchatFournisseur} onValueChange={v => set("unitAchatFournisseur", v)}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {form.unitAchatFournisseur && !unitesAchatOptions.includes(form.unitAchatFournisseur) && (
                              <SelectItem value={form.unitAchatFournisseur}>{form.unitAchatFournisseur}</SelectItem>
                            )}
                            {unitesAchatOptions.map(u => <SelectItem key={u} value={u}>{u}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  </div>
                )}

                {/* ── NOMENCLATURE ── */}
                {activeTab === "nomenclature" && (
                  <div className="space-y-6">
                    {/* BOM */}
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <h3 className="font-semibold text-sm">Matières consommées (BOM)</h3>
                        <Button size="sm" variant="outline" onClick={addBomRow}>
                          <Plus size={14} className="mr-1" /> Ajouter une matière
                        </Button>
                      </div>
                      {form.bom.length === 0 ? (
                        <p className="text-sm text-muted-foreground text-center py-6 border rounded-lg border-dashed">
                          Aucune matière — cliquez sur "Ajouter une matière"
                        </p>
                      ) : (
                        <div className="overflow-x-auto rounded border">
                          <table className="w-full text-sm">
                            <thead className="bg-muted/40 text-xs text-muted-foreground">
                              <tr>
                                <th className="p-2 text-left">Matière / Composant</th>
                                <th className="p-2 text-left w-24">Qté</th>
                                <th className="p-2 text-left w-20">Unité</th>
                                <th className="p-2 text-right w-28">Coût unit.</th>
                                <th className="p-2 text-right w-28">Total</th>
                                <th className="p-2 w-10"></th>
                              </tr>
                            </thead>
                            <tbody>
                              {form.bom.map(row => (
                                <BomRowItem
                                  key={row._id}
                                  row={row}
                                  matieres={matieres}
                                  unitesOptions={unitesOptions}
                                  onChange={p => updateBomRow(row._id, p)}
                                  onRemove={() => removeBomRow(row._id)}
                                />
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>

                    <Separator />

                    {/* Gamme */}
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <h3 className="font-semibold text-sm">Gamme opératoire</h3>
                        <Button size="sm" variant="outline" onClick={addGammeRow}>
                          <Plus size={14} className="mr-1" /> Ajouter une étape
                        </Button>
                      </div>
                      {form.gamme.length === 0 ? (
                        <p className="text-sm text-muted-foreground text-center py-6 border rounded-lg border-dashed">
                          Aucune étape — cliquez sur "Ajouter une étape"
                        </p>
                      ) : (
                        <div className="overflow-x-auto rounded border">
                          <table className="w-full text-sm">
                            <thead className="bg-muted/40 text-xs text-muted-foreground">
                              <tr>
                                <th className="p-2 text-center w-10">N°</th>
                                <th className="p-2 text-left">Opération</th>
                                <th className="p-2 text-left">Poste</th>
                                <th className="p-2 text-left w-24">Temps (mn)</th>
                                <th className="p-2 text-left w-28">Taux (DH/h)</th>
                                <th className="p-2 text-right w-24">Coût étape</th>
                                <th className="p-2 w-10"></th>
                              </tr>
                            </thead>
                            <tbody>
                              {form.gamme.map((row, i) => (
                                <GammeRowItem
                                  key={row._id}
                                  row={row}
                                  index={i}
                                  onChange={p => updateGammeRow(row._id, p)}
                                  onRemove={() => removeGammeRow(row._id)}
                                />
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>

                    <Separator />

                    {/* Récapitulatif coût de revient */}
                    {coutCompose && (
                      <div className="bg-muted/30 rounded-lg p-4 text-sm space-y-2">
                        <h3 className="font-semibold mb-3">Récapitulatif coût de revient</h3>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Coût matières (BOM)</span>
                          <span>{fmt(coutCompose.coutMatieres)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Coût main d'œuvre (gamme)</span>
                          <span>{fmt(coutCompose.coutMO)}</span>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="text-muted-foreground">Sous-traitance</span>
                          <Input type="number" min={0} step="0.01" value={form.soustraitance}
                            onChange={e => set("soustraitance", Number(e.target.value))}
                            className="w-28 h-7 text-right text-sm" />
                        </div>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Frais généraux ({Math.round(TAUX_FG * 100)}%)</span>
                          <span>{fmt(coutCompose.fg)}</span>
                        </div>
                        <Separator />
                        <div className="flex justify-between font-bold text-base text-emerald-700">
                          <span>Coût de revient total</span>
                          <span>{fmt(coutCompose.total)}</span>
                        </div>
                        {form.prixVenteHT > 0 && (
                          <div className="flex justify-between text-xs text-muted-foreground">
                            <span>Marge sur ce coût</span>
                            <span className={margeColor(calcMarge(form.prixVenteHT, coutCompose.total) ?? 0)}>
                              {calcMarge(form.prixVenteHT, coutCompose.total)}%
                            </span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* ── COMPTABILITÉ ── */}
                {activeTab === "comptabilite" && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <Label>Compte de vente</Label>
                        <Input value={form.compteVente} onChange={e => set("compteVente", e.target.value)} placeholder="ex : 7111" />
                      </div>
                      <div className="space-y-1.5">
                        <Label>Compte d'achat</Label>
                        <Input value={form.compteAchat} onChange={e => set("compteAchat", e.target.value)} placeholder="ex : 6111" />
                      </div>
                      <div className="space-y-1.5">
                        <Label>Compte de stock</Label>
                        <Input value={form.compteStock} onChange={e => set("compteStock", e.target.value)} placeholder="ex : 3111" />
                      </div>
                      <div className="space-y-1.5">
                        <Label>TVA déductible à l'achat</Label>
                        <Select value={String(form.tvaDed)} onValueChange={v => set("tvaDed", Number(v))}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>{TAUX_TVA_LIST.map(t => <SelectItem key={t} value={String(t)}>{t}%</SelectItem>)}</SelectContent>
                        </Select>
                      </div>
                    </div>
                    <div className="bg-muted/30 rounded-lg p-3 text-xs text-muted-foreground">
                      <p className="font-medium mb-1">Comptes pré-remplis selon le type :</p>
                      <ul className="space-y-0.5">
                        <li><strong>Produit fini :</strong> Vente 7111 · Achat 6111 · Stock 3111</li>
                        <li><strong>Matière première :</strong> Achat 6121 · Stock 3121</li>
                        <li><strong>Composé :</strong> Vente 7121 · Stock 3141</li>
                        <li><strong>Service :</strong> Vente 7061</li>
                      </ul>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
