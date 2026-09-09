import { useState, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Package, Wrench, Plus, Pencil, Trash2, Box, Search, ToggleLeft, ToggleRight,
  AlertTriangle, ArrowLeft, Eye, Upload, Download, Layers,
} from "lucide-react";
import { PageLoader } from "@/components/PageLoader";
import { ErrorState } from "@/components/ErrorState";
import { EmptyState } from "@/components/EmptyState";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { StatCard } from "@/components/StatCard";
import { apiFetch } from "@/lib/api";
import { fmt } from "@/data/catalogue";
import { toast } from "@/components/ui/sonner";
import MatieresPremieresPage from "./MatieresPremieresPage";
import ComposesCataloguePage from "./ComposesCataloguePage";

// ─── Types ────────────────────────────────────────────────────────────────────

interface Article {
  id: string;
  type: "Produit" | "Service" | "Composé";
  imageUrl?: string | null;
  achatable: boolean;
  vendable:  boolean;
  ref: string;
  designation: string;
  description: string;
  prixUnitaire: number;
  coutRevient: number;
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

// ─── Mappers ──────────────────────────────────────────────────────────────────

function apiToArticle(p: any): Article {
  return {
    id:           p.id,
    type:         p.type === "PRODUIT" ? "Produit" : p.type === "COMPOSE" ? "Composé" : "Service",
    imageUrl:     p.imageUrl ?? null,
    achatable:    p.achatable ?? true,
    vendable:     p.vendable  ?? true,
    ref:          p.reference ?? "",
    designation:  p.nom ?? "",
    description:  p.description ?? "",
    prixUnitaire: Number(p.prix ?? 0),
    coutRevient:  Number(p.cout ?? 0),
    tva:          Number(p.tva ?? 20),
    unite:        p.unite ?? "pcs",
    categorie:    p.categorie ?? "",
    condActive:   false,
    condType:     "Carton",
    condQte:      1,
    condUnite:    "",
    stockActuel:  p.stockTotal ?? 0,
    stockMin:     Number(p.stockMin ?? 0),
    actif:        p.actif ?? true,
  };
}

function articleToApi(a: Article) {
  return {
    reference:   a.ref,
    nom:         a.designation,
    description: a.description || undefined,
    type:        a.type === "Produit" ? "PRODUIT" : a.type === "Composé" ? "COMPOSE" : "SERVICE",
    achatable:   a.achatable,
    vendable:    a.vendable,
    imageUrl:    (a as any).imageUrl ?? undefined,
    categorie:   a.categorie || undefined,
    unite:       a.unite,
    prix:        a.prixUnitaire,
    cout:        a.coutRevient,
    tva:         a.tva,
    stockMin:    a.stockMin,
    actif:       a.actif,
  };
}

// ─── ArticleCard ──────────────────────────────────────────────────────────────

function ArticleCard({ article, onEdit, onDelete, onToggle }: {
  article: Article;
  onEdit: () => void;
  onDelete: () => void;
  onToggle: () => void;
}) {
  const isProduit   = article.type === "Produit" || article.type === "Composé";
  const isCompose   = article.type === "Composé";
  const stockAlerte = isProduit && article.stockActuel <= article.stockMin && article.stockMin > 0;

  return (
    <div className={`rounded-xl border bg-card p-4 flex flex-col gap-3 transition-opacity ${!article.actif ? "opacity-50" : ""}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {article.imageUrl ? (
            <img src={article.imageUrl} alt={article.designation} className="w-10 h-10 rounded-lg object-cover shrink-0 border" />
          ) : (
            <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
              isCompose ? "bg-amber-100 text-amber-600" : isProduit ? "bg-blue-100 text-blue-600" : "bg-purple-100 text-purple-600"
            }`}>
              {isProduit ? <Package size={16} /> : <Wrench size={16} />}
            </div>
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <p className="font-semibold text-sm text-foreground truncate">{article.designation}</p>
              {isCompose && (
                <span className="shrink-0 text-[9px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-700 font-medium border border-amber-200">COMPOSÉ</span>
              )}
            </div>
            <p className="text-[10px] text-muted-foreground font-mono">{article.ref}</p>
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button onClick={onToggle} className="p-1 rounded text-muted-foreground hover:text-foreground transition-colors" title={article.actif ? "Désactiver" : "Activer"}>
            {article.actif ? <ToggleRight size={18} className="text-teal-600" /> : <ToggleLeft size={18} />}
          </button>
          <button onClick={onEdit}   className="p-1 rounded text-muted-foreground hover:text-foreground transition-colors"><Pencil size={14} /></button>
          <button onClick={onDelete} className="p-1 rounded text-muted-foreground hover:text-destructive transition-colors"><Trash2 size={14} /></button>
        </div>
      </div>

      {article.description && <p className="text-xs text-muted-foreground line-clamp-2">{article.description}</p>}

      <div className="flex items-center gap-3 text-sm">
        <span className="font-bold text-foreground">{fmt(article.prixUnitaire)} MAD</span>
        <span className="text-muted-foreground text-xs">/ {article.unite}</span>
        <span className="text-xs bg-muted px-1.5 py-0.5 rounded text-muted-foreground">TVA {article.tva}%</span>
      </div>

      {article.categorie && (
        <span className="text-[10px] px-2 py-0.5 rounded-full bg-muted text-muted-foreground self-start">{article.categorie}</span>
      )}

      {isProduit && (
        <div className={`flex items-center justify-between rounded-lg px-3 py-2 text-xs ${stockAlerte ? "bg-red-50 border border-red-200" : "bg-muted"}`}>
          <div className="flex items-center gap-1.5">
            {stockAlerte && <AlertTriangle size={11} className="text-red-500" />}
            <span className={`font-medium ${stockAlerte ? "text-red-700" : "text-muted-foreground"}`}>Stock actuel</span>
          </div>
          <div className="text-right">
            <span className={`font-bold ${stockAlerte ? "text-red-700" : "text-foreground"}`}>{article.stockActuel}</span>
            <span className="text-muted-foreground ml-1">{article.unite}</span>
            {article.stockMin > 0 && <span className="text-muted-foreground ml-2">/ min {article.stockMin}</span>}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Onglet Produits finis ────────────────────────────────────────────────────

function ProduitsFinisTab() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [tab, setTab]                   = useState<"tous" | "Produit" | "Service" | "Composé">("tous");
  const [search, setSearch]             = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [stockFaible, setStockFaible]   = useState(false);
  const [view, setView]                 = useState<"list" | "detail">("list");
  const [deleteConfirm, setDeleteConfirm] = useState<Article | null>(null);
  const [selectedArticle, setSelectedArticle] = useState<Article | null>(null);
  const importRef = useRef<HTMLInputElement>(null);

  const { data: articles = [], isLoading, error, refetch } = useQuery<Article[]>({
    queryKey: ["catalogue"],
    queryFn: async () => {
      const res = await apiFetch("/api/produits?limit=200");
      if (!res.ok) throw new Error(`Erreur ${res.status}`);
      const json = await res.json();
      const items = Array.isArray(json) ? json : (json.items ?? json.data ?? []);
      return items.map(apiToArticle);
    },
  });

  const toggle = async (article: Article) => {
    await apiFetch(`/api/produits/${article.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ actif: !article.actif }),
    });
    queryClient.invalidateQueries({ queryKey: ["catalogue"] });
  };

  const deleteArticle = async (id: string) => {
    await apiFetch(`/api/produits/${id}`, { method: "DELETE" });
    queryClient.invalidateQueries({ queryKey: ["catalogue"] });
    setDeleteConfirm(null);
  };

  const exportCSV = () => {
    const headers = ["type","reference","designation","description","prixUnitaire","coutRevient","tva","unite","categorie","stockMin","actif"];
    const rows = articles.map(a => [
      a.type, a.ref, a.designation, a.description,
      a.prixUnitaire, a.coutRevient, a.tva, a.unite, a.categorie, a.stockMin, a.actif ? "1" : "0",
    ].map(v => `"${String(v ?? "").replace(/"/g, '""')}"`).join(";"));
    const csv = [headers.join(";"), ...rows].join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = "produits.csv"; a.click();
    URL.revokeObjectURL(url);
  };

  const importCSV = async (file: File) => {
    const text = await file.text();
    const lines = text.split(/\r?\n/).filter(Boolean);
    if (lines.length < 2) { toast.error("Fichier vide ou invalide"); return; }
    const sep = lines[0].includes(";") ? ";" : ",";
    const headers = lines[0].split(sep).map(h => h.replace(/^"|"$/g, "").trim().toLowerCase());
    const get = (row: string[], key: string) => { const idx = headers.indexOf(key); return idx >= 0 ? row[idx]?.replace(/^"|"$/g, "").trim() : ""; };
    let created = 0, errors = 0;
    for (let i = 1; i < lines.length; i++) {
      const row = lines[i].split(sep);
      const nom = get(row, "designation") || get(row, "nom");
      if (!nom) continue;
      const payload = {
        nom,
        reference:   get(row, "reference") || get(row, "ref") || undefined,
        description: get(row, "description") || undefined,
        type:        (get(row, "type") || "Produit").toLowerCase().includes("serv") ? "SERVICE" : "PRODUIT",
        categorie:   get(row, "categorie") || undefined,
        unite:       get(row, "unite") || "pcs",
        prix:        parseFloat(get(row, "prixunitaire") || get(row, "prix") || "0") || 0,
        cout:        parseFloat(get(row, "coutrevient") || get(row, "cout") || "0") || 0,
        tva:         parseFloat(get(row, "tva") || "20") || 20,
        stockMin:    parseFloat(get(row, "stockmin") || "0") || 0,
        actif:       get(row, "actif") !== "0",
      };
      const res = await apiFetch("/api/produits", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      if (res.ok) created++; else errors++;
    }
    queryClient.invalidateQueries({ queryKey: ["catalogue"] });
    if (created > 0) toast.success(`${created} article${created > 1 ? "s" : ""} importé${created > 1 ? "s" : ""}`);
    if (errors > 0)  toast.error(`${errors} ligne${errors > 1 ? "s" : ""} ignorée${errors > 1 ? "s" : ""}`);
  };

  const allCategories = Array.from(new Set(articles.map(a => a.categorie).filter(Boolean)));
  const filtered = articles.filter(a => {
    const matchType = tab === "tous" || a.type === tab;
    const q = search.toLowerCase();
    const matchSearch = !q || a.designation.toLowerCase().includes(q) || a.ref.toLowerCase().includes(q) || a.categorie.toLowerCase().includes(q);
    const matchCategory = categoryFilter === "all" || a.categorie === categoryFilter;
    const matchStock = !stockFaible || ((a.type === "Produit" || a.type === "Composé") && a.stockActuel <= a.stockMin && a.stockMin > 0);
    return matchType && matchSearch && matchCategory && matchStock;
  });

  const produits = articles.filter(a => a.type === "Produit" || a.type === "Composé");
  const services = articles.filter(a => a.type === "Service");
  const alertes  = produits.filter(a => a.actif && a.stockMin > 0 && a.stockActuel <= a.stockMin);

  // ── Vue détail ──────────────────────────────────────────────────────────────
  if (view === "detail" && selectedArticle) {
    const a = selectedArticle;
    const isProduit = a.type === "Produit";
    const prixTTC = a.prixUnitaire * (1 + a.tva / 100);
    const stockProgress = isProduit && a.stockMin > 0 ? Math.min(100, Math.round((a.stockActuel / (a.stockMin * 3)) * 100)) : 0;
    const stockAlerte = isProduit && a.stockActuel <= a.stockMin && a.stockMin > 0;

    return (
      <div>
        <div className="module-header">
          <div className="flex items-center gap-3">
            <button onClick={() => { setView("list"); setSelectedArticle(null); }} className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors">
              <ArrowLeft size={16} /> Retour
            </button>
            <h1 className="module-title">{a.designation}</h1>
          </div>
          <Button variant="outline" size="sm" onClick={() => navigate(`/stock/produits/${a.id}/edit`)} className="flex items-center gap-1.5">
            <Pencil size={14} /> Modifier
          </Button>
        </div>
        <div className="grid grid-cols-3 gap-6">
          <div className="col-span-2 space-y-4">
            <div className="bg-card rounded-xl border p-5 space-y-4">
              <p className="text-xs font-semibold uppercase text-muted-foreground tracking-wider">Informations</p>
              <div className="grid grid-cols-2 gap-x-8 gap-y-3 text-sm">
                <div className="flex justify-between"><span className="text-muted-foreground">Référence</span><span className="font-mono font-medium">{a.ref}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Prix HT</span><span className="font-semibold">{fmt(a.prixUnitaire)} MAD / {a.unite}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">TVA</span><span>{a.tva}%</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Prix TTC</span><span className="font-semibold">{fmt(prixTTC)} MAD</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Catégorie</span><span className="px-2 py-0.5 rounded-full bg-muted text-xs">{a.categorie || "—"}</span></div>
              </div>
              {a.description && (<><Separator /><div className="space-y-1"><span className="text-xs text-muted-foreground">Description</span><p className="text-sm">{a.description}</p></div></>)}
            </div>
          </div>
          <div className="col-span-1 space-y-4">
            {isProduit && (
              <div className="bg-card rounded-xl border p-5 space-y-4">
                <p className="text-xs font-semibold uppercase text-muted-foreground tracking-wider">Stock</p>
                <div className="text-center">
                  <p className={`text-4xl font-bold ${stockAlerte ? "text-red-600" : "text-foreground"}`}>{a.stockActuel}</p>
                  <p className="text-sm text-muted-foreground mt-1">{a.unite}</p>
                </div>
                {a.stockMin > 0 && (
                  <div className="space-y-1.5">
                    <div className="w-full bg-muted rounded-full h-2 overflow-hidden">
                      <div className={`h-2 rounded-full transition-all ${stockAlerte ? "bg-red-500" : "bg-green-500"}`} style={{ width: `${stockProgress}%` }} />
                    </div>
                    <div className={`flex items-center gap-1.5 text-xs font-medium ${stockAlerte ? "text-red-600" : "text-green-600"}`}>
                      {stockAlerte ? <><AlertTriangle size={12} /> Stock faible</> : <><Package size={12} /> Niveau OK</>}
                    </div>
                  </div>
                )}
                <Button variant="outline" size="sm" className="w-full" onClick={() => navigate(`/stock/mouvements?action=ajustement`)}>Ajuster le stock</Button>
              </div>
            )}
          </div>
        </div>
        {deleteConfirm && (
          <Dialog open={!!deleteConfirm} onOpenChange={() => setDeleteConfirm(null)}>
            <DialogContent className="max-w-sm">
              <DialogHeader><DialogTitle className="flex items-center gap-2 text-destructive"><Trash2 size={18} /> Supprimer l'article</DialogTitle></DialogHeader>
              <p className="text-sm text-muted-foreground mt-2">Supprimer <strong>{deleteConfirm.designation}</strong> ({deleteConfirm.ref}) ? Cette action est irréversible.</p>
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

  // ── Vue liste ───────────────────────────────────────────────────────────────
  return (
    <div>
      <div className="module-header">
        <h1 className="module-title">Produits finis</h1>
        <div className="flex gap-2">
          <Button onClick={() => navigate("/stock/produits/new")} className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white">
            <Plus size={15} /> Ajouter produit
          </Button>
          <Button variant="outline" className="flex items-center gap-1.5" onClick={() => importRef.current?.click()}>
            <Upload size={15} /> Importer
          </Button>
          <Button variant="outline" className="flex items-center gap-1.5" onClick={exportCSV} disabled={articles.length === 0}>
            <Download size={15} /> Exporter
          </Button>
          <input ref={importRef} type="file" accept=".csv" className="hidden" onChange={e => { const f = e.target.files?.[0]; if (f) { importCSV(f); e.target.value = ""; } }} />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard title="Total articles"  value={String(articles.length)} icon={<Package size={20} />} />
        <StatCard title="Produits"         value={String(produits.length)} icon={<Package size={20} />} />
        <StatCard title="Services"         value={String(services.length)} icon={<Wrench size={20} />} />
        <StatCard title="Alertes stock"    value={String(alertes.length)}
          change={alertes.length > 0 ? "Réapprovisionner" : "Tout est OK"}
          changeType={alertes.length > 0 ? "down" : "up"}
          icon={<AlertTriangle size={20} />} />
      </div>

      <div className="flex items-center gap-3 mb-4 flex-wrap">
        <div className="flex rounded-lg border overflow-hidden">
          {([["tous","Tous"],["Produit","Produits"],["Composé","Composés"],["Service","Services"]] as [string,string][]).map(([val,label]) => (
            <button key={val} onClick={() => setTab(val as any)}
              className={`px-4 py-2 text-sm font-medium transition-colors ${tab === val ? "bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:bg-muted"}`}>
              {label}
            </button>
          ))}
        </div>
        <div className="relative flex-1 max-w-sm">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Désignation, réf, catégorie…" className="pl-8 h-9" />
        </div>
        <Select value={categoryFilter} onValueChange={setCategoryFilter}>
          <SelectTrigger className="h-9 w-44"><SelectValue placeholder="Catégorie" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Toutes catégories</SelectItem>
            {allCategories.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
          </SelectContent>
        </Select>
        <button onClick={() => setStockFaible(v => !v)}
          className={`flex items-center gap-1.5 px-3 py-2 rounded-lg border text-sm font-medium transition-all h-9 ${stockFaible ? "bg-red-100 text-red-700 border-red-300" : "bg-card text-muted-foreground border-border hover:border-red-200"}`}>
          <AlertTriangle size={14} /> Stock faible
        </button>
        <span className="text-sm text-muted-foreground">{filtered.length} article{filtered.length !== 1 ? "s" : ""}</span>
      </div>

      {isLoading ? <PageLoader rows={5} columns={6} /> : error ? <ErrorState message={(error as Error).message} onRetry={refetch} /> : filtered.length === 0 ? (
        search || categoryFilter !== "all" || stockFaible ? (
          <EmptyState module="produits" title="Aucun article trouvé" description="Aucun article ne correspond aux filtres appliqués." />
        ) : (
          <EmptyState module="produits" title="Catalogue vide" description="Ajoutez votre premier produit ou service." actionLabel="Ajouter produit" onAction={() => navigate("/stock/produits/new")} />
        )
      ) : (
        <div className="bg-card rounded-xl border overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/40">
                <th className="text-left px-4 py-3 text-xs font-semibold uppercase text-muted-foreground tracking-wider">Nom produit</th>
                <th className="text-left px-4 py-3 text-xs font-semibold uppercase text-muted-foreground tracking-wider">Référence</th>
                <th className="text-left px-4 py-3 text-xs font-semibold uppercase text-muted-foreground tracking-wider">Prix</th>
                <th className="text-left px-4 py-3 text-xs font-semibold uppercase text-muted-foreground tracking-wider">Stock actuel</th>
                <th className="text-left px-4 py-3 text-xs font-semibold uppercase text-muted-foreground tracking-wider">Catégorie</th>
                <th className="text-left px-4 py-3 text-xs font-semibold uppercase text-muted-foreground tracking-wider">Statut</th>
                <th className="text-right px-4 py-3 text-xs font-semibold uppercase text-muted-foreground tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filtered.map(a => {
                const isP = a.type === "Produit" || a.type === "Composé";
                const alert = isP && a.stockActuel <= a.stockMin && a.stockMin > 0;
                return (
                  <tr key={a.id} className={`hover:bg-muted/30 transition-colors ${!a.actif ? "opacity-50" : ""}`}>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className={`w-7 h-7 rounded-md flex items-center justify-center shrink-0 ${isP ? "bg-blue-100 text-blue-600" : "bg-purple-100 text-purple-600"}`}>
                          {isP ? <Package size={14} /> : <Wrench size={14} />}
                        </div>
                        <span className="font-medium text-foreground">{a.designation}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3"><span className="font-mono text-xs text-muted-foreground">{a.ref}</span></td>
                    <td className="px-4 py-3"><span className="font-semibold">{fmt(a.prixUnitaire)} MAD</span><span className="text-muted-foreground text-xs ml-1">/ {a.unite}</span></td>
                    <td className="px-4 py-3">
                      {isP ? (
                        <span className={`font-medium ${alert ? "text-red-600" : "text-green-600"}`}>
                          {alert && <AlertTriangle size={11} className="inline mr-1" />}
                          {a.stockActuel} {a.unite}
                        </span>
                      ) : <span className="text-muted-foreground">—</span>}
                    </td>
                    <td className="px-4 py-3">
                      {a.categorie ? <span className="px-2 py-0.5 rounded-full bg-muted text-muted-foreground text-xs">{a.categorie}</span> : <span className="text-muted-foreground">—</span>}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${a.actif ? "bg-green-100 text-green-700" : "bg-muted text-muted-foreground"}`}>
                        {a.actif ? "Actif" : "Inactif"}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button onClick={() => { setSelectedArticle(a); setView("detail"); }} className="p-1.5 rounded text-muted-foreground hover:text-foreground hover:bg-muted transition-colors" title="Voir"><Eye size={14} /></button>
                        <button onClick={() => navigate(`/stock/produits/${a.id}/edit`)} className="p-1.5 rounded text-muted-foreground hover:text-foreground hover:bg-muted transition-colors" title="Modifier"><Pencil size={14} /></button>
                        <button onClick={() => setDeleteConfirm(a)} className="p-1.5 rounded text-muted-foreground hover:text-destructive hover:bg-muted transition-colors" title="Supprimer"><Trash2 size={14} /></button>
                        {isP && <button onClick={() => navigate(`/stock/mouvements?produitId=${a.id}`)} className="p-1.5 rounded text-muted-foreground hover:text-foreground hover:bg-muted transition-colors" title="Stock"><Box size={14} /></button>}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {deleteConfirm && (
        <Dialog open={!!deleteConfirm} onOpenChange={() => setDeleteConfirm(null)}>
          <DialogContent className="max-w-sm">
            <DialogHeader><DialogTitle className="flex items-center gap-2 text-destructive"><Trash2 size={18} /> Supprimer l'article</DialogTitle></DialogHeader>
            <p className="text-sm text-muted-foreground mt-2">Supprimer <strong>{deleteConfirm.designation}</strong> ({deleteConfirm.ref}) ? Cette action est irréversible.</p>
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

// ─── Page principale : Catalogue unifié ──────────────────────────────────────

type CatalogTab = "produits" | "matieres" | "composes";

export default function CataloguePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get("tab") as CatalogTab | null;
  const valid: CatalogTab[] = ["produits", "matieres", "composes"];
  const [tab, setTab] = useState<CatalogTab>(valid.includes(tabParam!) ? tabParam! : "produits");

  const switchTab = (t: CatalogTab) => {
    setTab(t);
    if (t === "produits") setSearchParams({});
    else setSearchParams({ tab: t });
  };

  return (
    <div>
      {/* Navigation des 3 onglets */}
      <div className="flex gap-1 mb-5 bg-muted/50 p-1 rounded-lg w-fit overflow-x-auto">
        {([
          ["produits", Package, "Produits finis"],
          ["matieres", Layers,  "Matières premières"],
          ["composes", Box,     "Composés"],
        ] as const).map(([id, Icon, label]) => (
          <button
            key={id}
            onClick={() => switchTab(id)}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-md text-sm font-medium transition-colors whitespace-nowrap ${
              tab === id ? "bg-card shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Icon size={14} /> {label}
          </button>
        ))}
      </div>

      {/* Contenu de l'onglet actif */}
      {tab === "produits"  && <ProduitsFinisTab />}
      {tab === "matieres"  && <MatieresPremieresPage />}
      {tab === "composes"  && <ComposesCataloguePage />}
    </div>
  );
}
