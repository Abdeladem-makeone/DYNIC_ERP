import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Package, Wrench, Plus, Pencil, Trash2, Box, Search, ToggleLeft, ToggleRight, AlertTriangle } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { StatCard } from "@/components/StatCard";
import { apiFetch } from "@/lib/api";
import { UNITES, TAUX_TVA, fmt } from "@/data/catalogue";

// ─── Types ────────────────────────────────────────────────────────────────────

interface Article {
  id: number;
  type: "Produit" | "Service";
  ref: string;
  designation: string;
  description: string;
  prixUnitaire: number;
  tva: number;
  unite: string;
  categorie: string;
  condActive: boolean;
  condType: string;
  condQte: number;
  condUnite: string;
  stockActuel: number;
  stockMin: number;
  actif: boolean;
}

const CATEGORIES_PRODUIT = ["Matière première", "Consommable", "Composant", "Fourniture", "Outillage", "Autre"];
const CATEGORIES_SERVICE  = ["Conception", "Impression", "Pose / Installation", "Transport", "Maintenance", "Autre"];
const COND_TYPES = ["Boîte", "Carton", "Rouleau", "Sachet", "Palette", "Lot", "Pack", "Bidon", "Fût", "Autre"];

let _refCounter = Date.now();
const genRef = (type: string) => `${type === "Produit" ? "ART" : "SRV"}-${String(_refCounter++).slice(-4)}`;

const emptyForm = (type: "Produit" | "Service" = "Produit"): Omit<Article, "id"> => ({
  type,
  ref: "",
  designation: "",
  description: "",
  prixUnitaire: 0,
  tva: 20,
  unite: type === "Service" ? "forfait" : "pcs",
  categorie: "",
  condActive: false,
  condType: "Carton",
  condQte: 1,
  condUnite: "",
  stockActuel: 0,
  stockMin: 0,
  actif: true,
});

// ─── Card Article ─────────────────────────────────────────────────────────────

function ArticleCard({ article, onEdit, onDelete, onToggle }: {
  article: Article;
  onEdit: () => void;
  onDelete: () => void;
  onToggle: () => void;
}) {
  const isProduit = article.type === "Produit";
  const stockAlerte = isProduit && article.stockActuel <= article.stockMin && article.stockMin > 0;

  return (
    <div className={`rounded-xl border bg-card p-4 flex flex-col gap-3 transition-opacity ${!article.actif ? "opacity-50" : ""}`}>
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${isProduit ? "bg-blue-100 text-blue-600" : "bg-purple-100 text-purple-600"}`}>
            {isProduit ? <Package size={16} /> : <Wrench size={16} />}
          </div>
          <div className="min-w-0">
            <p className="font-semibold text-sm text-foreground truncate">{article.designation}</p>
            <p className="text-[10px] text-muted-foreground font-mono">{article.ref}</p>
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button onClick={onToggle} className="p-1 rounded text-muted-foreground hover:text-foreground transition-colors" title={article.actif ? "Désactiver" : "Activer"}>
            {article.actif ? <ToggleRight size={18} className="text-teal-600" /> : <ToggleLeft size={18} />}
          </button>
          <button onClick={onEdit} className="p-1 rounded text-muted-foreground hover:text-foreground transition-colors">
            <Pencil size={14} />
          </button>
          <button onClick={onDelete} className="p-1 rounded text-muted-foreground hover:text-destructive transition-colors">
            <Trash2 size={14} />
          </button>
        </div>
      </div>

      {/* Description */}
      {article.description && (
        <p className="text-xs text-muted-foreground line-clamp-2">{article.description}</p>
      )}

      {/* Prix + TVA + Unité */}
      <div className="flex items-center gap-3 text-sm">
        <span className="font-bold text-foreground">{fmt(article.prixUnitaire)} MAD</span>
        <span className="text-muted-foreground text-xs">/ {article.unite}</span>
        <span className="text-xs bg-muted px-1.5 py-0.5 rounded text-muted-foreground">TVA {article.tva}%</span>
      </div>

      {/* Catégorie */}
      {article.categorie && (
        <span className="text-[10px] px-2 py-0.5 rounded-full bg-muted text-muted-foreground self-start">{article.categorie}</span>
      )}

      {/* Conditionnement */}
      {article.condActive && article.condType && (
        <div className="flex items-center gap-1.5 rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-700">
          <Box size={12} />
          <span className="font-medium">Cond :</span>
          <span>1 {article.condType} = {article.condQte} {article.unite}</span>
          {article.condUnite && <span className="text-amber-600/70">({article.condUnite})</span>}
        </div>
      )}

      {/* Stock (Produits seulement) */}
      {isProduit && (
        <div className={`flex items-center justify-between rounded-lg px-3 py-2 text-xs ${stockAlerte ? "bg-red-50 border border-red-200" : "bg-muted"}`}>
          <div className="flex items-center gap-1.5">
            {stockAlerte && <AlertTriangle size={11} className="text-red-500" />}
            <span className={`font-medium ${stockAlerte ? "text-red-700" : "text-muted-foreground"}`}>Stock actuel</span>
          </div>
          <div className="text-right">
            <span className={`font-bold ${stockAlerte ? "text-red-700" : "text-foreground"}`}>{article.stockActuel}</span>
            <span className="text-muted-foreground ml-1">{article.unite}</span>
            {article.stockMin > 0 && (
              <span className="text-muted-foreground ml-2">/ min {article.stockMin}</span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Formulaire article ───────────────────────────────────────────────────────

function ArticleDialog({ open, onClose, initial, onSave }: {
  open: boolean;
  onClose: () => void;
  initial: Omit<Article, "id"> & { id?: number };
  onSave: (data: Omit<Article, "id"> & { id?: number }) => void;
}) {
  const [form, setForm] = useState(initial);
  const set = (k: string, v: any) => setForm(f => ({ ...f, [k]: v }));

  const categories = form.type === "Produit" ? CATEGORIES_PRODUIT : CATEGORIES_SERVICE;

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{form.id ? "Modifier l'article" : "Nouvel article"}</DialogTitle>
        </DialogHeader>

        <div className="space-y-5 mt-2">
          {/* Type */}
          <div className="space-y-2">
            <Label className="text-sm font-semibold">Type *</Label>
            <div className="flex gap-2">
              {(["Produit", "Service"] as const).map(t => (
                <button key={t} type="button" onClick={() => set("type", t)}
                  className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg border text-sm font-medium transition-all ${
                    form.type === t ? "bg-primary text-primary-foreground border-primary" : "bg-card text-muted-foreground border-border hover:border-primary/40"
                  }`}
                >
                  {t === "Produit" ? <Package size={16} /> : <Wrench size={16} />} {t}
                </button>
              ))}
            </div>
          </div>

          <Separator />

          {/* Infos de base */}
          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase text-muted-foreground tracking-wider">Informations générales</p>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="ref">Référence</Label>
                <Input id="ref" value={form.ref} onChange={e => set("ref", e.target.value)} placeholder="ART-001" />
              </div>
              <div className="col-span-2 space-y-1.5">
                <Label htmlFor="designation">Désignation *</Label>
                <Input id="designation" value={form.designation} onChange={e => set("designation", e.target.value)} required placeholder="Nom du produit ou service" />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="description">Description</Label>
              <Textarea id="description" value={form.description} onChange={e => set("description", e.target.value)} rows={2} placeholder="Description détaillée…" />
            </div>
            <div className="grid grid-cols-4 gap-3">
              <div className="col-span-2 space-y-1.5">
                <Label htmlFor="prixUnitaire">Prix unitaire HT (MAD) *</Label>
                <Input id="prixUnitaire" type="number" min={0} step={0.01} value={form.prixUnitaire} onChange={e => set("prixUnitaire", +e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>TVA</Label>
                <Select value={String(form.tva)} onValueChange={v => set("tva", +v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{TAUX_TVA.map(t => <SelectItem key={t} value={String(t)}>{t}%</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Unité de vente</Label>
                <Select value={form.unite} onValueChange={v => set("unite", v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{UNITES.map(u => <SelectItem key={u} value={u}>{u}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Catégorie</Label>
              <Select value={form.categorie} onValueChange={v => set("categorie", v)}>
                <SelectTrigger><SelectValue placeholder="Sélectionner…" /></SelectTrigger>
                <SelectContent>{categories.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>

          <Separator />

          {/* Conditionnement */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase text-muted-foreground tracking-wider">Conditionnement</p>
              <button
                type="button"
                onClick={() => set("condActive", !form.condActive)}
                className={`flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-lg border transition-all ${
                  form.condActive ? "bg-amber-100 text-amber-700 border-amber-300" : "text-muted-foreground border-border hover:border-amber-200"
                }`}
              >
                <Box size={12} /> {form.condActive ? "Activé" : "Activer le conditionnement"}
              </button>
            </div>

            {form.condActive && (
              <div className="rounded-lg bg-amber-50 border border-amber-200 p-4 space-y-3">
                <p className="text-xs text-amber-700">
                  Définissez l'unité de vente groupée (ex: 1 Carton = 12 pcs). La saisie dans les devis pourra se faire en conditionnements ou en unités de base.
                </p>
                <div className="grid grid-cols-3 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="condType">Type de conditionnement *</Label>
                    <Select value={form.condType} onValueChange={v => set("condType", v)}>
                      <SelectTrigger><SelectValue placeholder="Choisir…" /></SelectTrigger>
                      <SelectContent>{COND_TYPES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="condQte">Qté par conditionnement *</Label>
                    <Input id="condQte" type="number" min={1} step={0.01} value={form.condQte} onChange={e => set("condQte", +e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="condUnite">Label affiché (optionnel)</Label>
                    <Input id="condUnite" value={form.condUnite} onChange={e => set("condUnite", e.target.value)} placeholder={`ex: ${form.condType} de ${form.condQte} ${form.unite}`} />
                  </div>
                </div>
                {form.condType && form.condQte > 0 && (
                  <div className="flex items-center gap-2 text-xs text-amber-700 font-medium">
                    <Box size={12} />
                    Résumé : 1 {form.condType} = {form.condQte} {form.unite}
                    {form.condUnite ? ` (${form.condUnite})` : ""}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Stock (Produits seulement) */}
          {form.type === "Produit" && (
            <>
              <Separator />
              <div className="space-y-3">
                <p className="text-xs font-semibold uppercase text-muted-foreground tracking-wider">Gestion du stock</p>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="stockActuel">Stock actuel ({form.unite})</Label>
                    <Input id="stockActuel" type="number" min={0} step={0.01} value={form.stockActuel} onChange={e => set("stockActuel", +e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="stockMin">Stock minimum d'alerte ({form.unite})</Label>
                    <Input id="stockMin" type="number" min={0} step={0.01} value={form.stockMin} onChange={e => set("stockMin", +e.target.value)} placeholder="0 = pas d'alerte" />
                  </div>
                </div>
              </div>
            </>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={onClose}>Annuler</Button>
            <Button type="button" onClick={() => {
              if (!form.ref) set("ref", genRef(form.type));
              onSave({ ...form, ref: form.ref || genRef(form.type) });
            }}>
              {form.id ? "Enregistrer les modifications" : "Créer l'article"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ─── Page principale ──────────────────────────────────────────────────────────

export default function CataloguePage() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<"tous" | "Produit" | "Service">("tous");
  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<(Omit<Article, "id"> & { id?: number }) | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<Article | null>(null);

  const { data: articles = [], isLoading } = useQuery<Article[]>({
    queryKey: ["catalogue"],
    queryFn: async () => {
      const res = await apiFetch("/api/catalogue");
      if (!res.ok) return [];
      return res.json();
    },
  });

  const save = async (data: Omit<Article, "id"> & { id?: number }) => {
    if (data.id) {
      await apiFetch(`/api/catalogue/${data.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
    } else {
      await apiFetch("/api/catalogue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
    }
    queryClient.invalidateQueries({ queryKey: ["catalogue"] });
    setDialogOpen(false);
    setEditTarget(null);
  };

  const toggle = async (article: Article) => {
    await apiFetch(`/api/catalogue/${article.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...article, actif: !article.actif }),
    });
    queryClient.invalidateQueries({ queryKey: ["catalogue"] });
  };

  const deleteArticle = async (id: number) => {
    await apiFetch(`/api/catalogue/${id}`, { method: "DELETE" });
    queryClient.invalidateQueries({ queryKey: ["catalogue"] });
    setDeleteConfirm(null);
  };

  const openCreate = (type: "Produit" | "Service" = "Produit") => {
    setEditTarget(emptyForm(type));
    setDialogOpen(true);
  };

  const openEdit = (a: Article) => {
    setEditTarget({ ...a });
    setDialogOpen(true);
  };

  // Filtrage
  const filtered = articles.filter(a => {
    const matchType = tab === "tous" || a.type === tab;
    const q = search.toLowerCase();
    const matchSearch = !q || a.designation.toLowerCase().includes(q) || a.ref.toLowerCase().includes(q) || a.categorie.toLowerCase().includes(q);
    return matchType && matchSearch;
  });

  const produits = articles.filter(a => a.type === "Produit");
  const services = articles.filter(a => a.type === "Service");
  const alertes  = produits.filter(a => a.actif && a.stockMin > 0 && a.stockActuel <= a.stockMin);

  return (
    <div>
      <div className="module-header">
        <h1 className="module-title">Catalogue</h1>
        <div className="flex gap-2">
          <button onClick={() => openCreate("Produit")} className="flex items-center gap-1.5 px-3 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition-colors">
            <Plus size={15} /><Package size={14} /> Produit
          </button>
          <button onClick={() => openCreate("Service")} className="flex items-center gap-1.5 px-3 py-2 bg-purple-600 text-white text-sm font-medium rounded-lg hover:bg-purple-700 transition-colors">
            <Plus size={15} /><Wrench size={14} /> Service
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard title="Total articles" value={String(articles.length)} icon={<Package size={20} />} />
        <StatCard title="Produits" value={String(produits.length)} icon={<Package size={20} />} />
        <StatCard title="Services" value={String(services.length)} icon={<Wrench size={20} />} />
        <StatCard title="Alertes stock" value={String(alertes.length)}
          change={alertes.length > 0 ? "Réapprovisionner" : "Tout est OK"}
          changeType={alertes.length > 0 ? "down" : "up"}
          icon={<AlertTriangle size={20} />} />
      </div>

      {/* Filtres */}
      <div className="flex items-center gap-3 mb-4">
        <div className="flex rounded-lg border overflow-hidden">
          {([["tous", "Tous"], ["Produit", "Produits"], ["Service", "Services"]] as const).map(([val, label]) => (
            <button key={val} onClick={() => setTab(val)}
              className={`px-4 py-2 text-sm font-medium transition-colors ${tab === val ? "bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:bg-muted"}`}>
              {label}
            </button>
          ))}
        </div>
        <div className="relative flex-1 max-w-sm">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Rechercher par désignation, réf, catégorie…"
            className="pl-8 h-9"
          />
        </div>
        <span className="text-sm text-muted-foreground">{filtered.length} article{filtered.length !== 1 ? "s" : ""}</span>
      </div>

      {/* Grille d'articles */}
      {isLoading ? (
        <div className="text-center text-muted-foreground py-12">Chargement du catalogue…</div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <Package size={40} className="mx-auto mb-3 opacity-30" />
          <p className="text-sm font-medium">Aucun article trouvé</p>
          <p className="text-xs mt-1">Commencez par créer un produit ou un service</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map(a => (
            <ArticleCard
              key={a.id}
              article={a}
              onEdit={() => openEdit(a)}
              onDelete={() => setDeleteConfirm(a)}
              onToggle={() => toggle(a)}
            />
          ))}
        </div>
      )}

      {/* Dialog formulaire */}
      {dialogOpen && editTarget && (
        <ArticleDialog
          open={dialogOpen}
          onClose={() => { setDialogOpen(false); setEditTarget(null); }}
          initial={editTarget}
          onSave={save}
        />
      )}

      {/* Dialog confirmation suppression */}
      {deleteConfirm && (
        <Dialog open={!!deleteConfirm} onOpenChange={() => setDeleteConfirm(null)}>
          <DialogContent className="max-w-sm">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-destructive">
                <Trash2 size={18} /> Supprimer l'article
              </DialogTitle>
            </DialogHeader>
            <p className="text-sm text-muted-foreground mt-2">
              Supprimer <strong>{deleteConfirm.designation}</strong> ({deleteConfirm.ref}) ?<br/>
              Cette action est irréversible.
            </p>
            <div className="flex justify-end gap-2 mt-4">
              <Button variant="outline" onClick={() => setDeleteConfirm(null)}>Annuler</Button>
              <Button variant="destructive" onClick={() => deleteArticle(deleteConfirm.id)}>Supprimer</Button>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
