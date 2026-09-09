import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Truck, CheckCircle, Clock, AlertCircle, Eye, Pencil, ArrowLeft, Plus,
  PackageCheck, Ban, Trash2, Layers, Package, Check,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { ContentHead, FilterBar, StatusBadge, DocumentA4 } from "@/components/commercial";
import type { Chip } from "@/components/commercial";
import type { Ligne } from "@/data/catalogue";
import { fmt } from "@/data/catalogue";
import { toast } from "@/components/ui/sonner";
import { apiGet, apiPost, apiPut } from "@/lib/api";

// ─── Types ────────────────────────────────────────────────────────────────────

type AchatStatut = "BROUILLON" | "COMMANDE" | "PARTIELLEMENT_RECU" | "RECU" | "ANNULE";

interface FournisseurItem { id: string; nom: string; code: string; type: string; }

interface MatiereCatalogue {
  id: string; reference: string; designation: string; matiere: string;
  unite: string; prixAchat: number; tva: number;
  variantes: { id: string; reference: string; marque: string; prixAchat: number }[];
}

interface ProduitCatalogue {
  id: string; reference: string; nom: string;
  unite: string; cout: number; tva: number;
}

interface LigneAchatForm {
  _id: number;
  typeItem: "matiere" | "produit" | "libre";
  designation: string;
  matiereId:  string | null;
  varianteId: string | null;
  produitId:  string | null;
  quantite:    number;
  prixUnitaire: number;
  tva:         number;
  remise:      number;
  unite:       string;
}

interface LigneAchatDB {
  id: string; ordre: number;
  designation: string; quantite: number;
  prixUnitaire: string | number; tva: number; remise: number;
  total: string | number;
  matiereId?: string | null; varianteId?: string | null; produitId?: string | null;
  stockMaj?: boolean;
}

interface Achat {
  id: string; numero: string;
  fournisseur: string; fournisseurId?: string | null;
  objet?: string | null; statut: AchatStatut;
  date: string; livraison?: string | null; notes?: string | null;
  sousTotal: string | number; montantTva: string | number; total: string | number;
  lignes: LigneAchatDB[];
}

const STATUT_LABELS: Record<AchatStatut, string> = {
  BROUILLON:          "Brouillon",
  COMMANDE:           "Commandé",
  PARTIELLEMENT_RECU: "Partiellement reçu",
  RECU:               "Reçu",
  ANNULE:             "Annulé",
};

const STATUS_CHIPS: Chip[] = [
  { value: "tous", label: "Tous" },
  ...(Object.keys(STATUT_LABELS) as AchatStatut[]).map(v => ({ value: v, label: STATUT_LABELS[v] })),
];

const TAUX_TVA = [0, 7, 10, 14, 20];
const today   = () => new Date().toISOString().slice(0, 10);
const inDays  = (d: number) => new Date(Date.now() + d * 86400000).toISOString().slice(0, 10);
const fmtDate = (iso?: string | null) => iso ? new Date(iso).toLocaleDateString("fr-MA") : "—";

let _ligneId = 0;
const newLigneAchat = (type: LigneAchatForm["typeItem"] = "matiere"): LigneAchatForm => ({
  _id: ++_ligneId, typeItem: type, designation: "",
  matiereId: null, varianteId: null, produitId: null,
  quantite: 1, prixUnitaire: 0, tva: 20, remise: 0, unite: "pcs",
});

const ligneHT = (l: LigneAchatForm) =>
  +(l.quantite * l.prixUnitaire * (1 - l.remise / 100)).toFixed(2);

function calcTotaux(lignes: LigneAchatForm[]) {
  const ht  = lignes.reduce((s, l) => s + ligneHT(l), 0);
  const tva = lignes.reduce((s, l) => s + +(ligneHT(l) * l.tva / 100).toFixed(2), 0);
  return { ht: +ht.toFixed(2), tva: +tva.toFixed(2), ttc: +(ht + tva).toFixed(2) };
}

/** LigneAchatForm → Ligne (pour l'aperçu A4) */
const toA4Ligne = (l: LigneAchatForm | LigneAchatDB): Ligne => ({
  id: ("_id" in l ? l._id : l.id) as unknown as number,
  typeItem: "Produit",
  ref: "",
  description: "",
  unite: "unite" in l && l.unite ? l.unite : "pcs",
  designation: l.designation,
  quantite: Number(l.quantite),
  prixUnitaire: Number(l.prixUnitaire),
  tva: Number(l.tva),
  remise: Number((l as { remise?: number }).remise ?? 0),
});

const emptyForm = () => ({
  fournisseurId: "", objet: "", lignes: [newLigneAchat("matiere")],
  date: today(), livraison: inDays(7), statut: "COMMANDE" as AchatStatut, notes: "",
});

// ─── Ligne achat individuelle ─────────────────────────────────────────────────

function LigneAchatRow({
  ligne, onChange, onDelete, matieres, produits,
}: {
  ligne: LigneAchatForm;
  onChange: (l: LigneAchatForm) => void;
  onDelete: () => void;
  matieres: MatiereCatalogue[];
  produits: ProduitCatalogue[];
}) {
  const ht = ligneHT(ligne);
  const selectedMatiere = matieres.find(m => m.id === ligne.matiereId);
  const variantes = selectedMatiere?.variantes ?? [];

  const handleTypeChange = (t: LigneAchatForm["typeItem"]) => {
    onChange({ ...newLigneAchat(t), _id: ligne._id });
  };

  const handleMatiereSelect = (id: string) => {
    const m = matieres.find(x => x.id === id);
    if (!m) return;
    onChange({
      ...ligne, typeItem: "matiere",
      matiereId: m.id, varianteId: null, produitId: null,
      designation: m.designation,
      prixUnitaire: Number(m.prixAchat ?? 0),
      tva: Number(m.tva ?? 20),
      unite: m.unite ?? "pcs",
    });
  };

  const handleVarianteSelect = (id: string) => {
    const v = variantes.find(x => x.id === id);
    if (!v) return;
    onChange({
      ...ligne, varianteId: v.id,
      prixUnitaire: Number(v.prixAchat ?? ligne.prixUnitaire),
    });
  };

  const handleProduitSelect = (id: string) => {
    const p = produits.find(x => x.id === id);
    if (!p) return;
    onChange({
      ...ligne, typeItem: "produit",
      produitId: p.id, matiereId: null, varianteId: null,
      designation: p.nom,
      prixUnitaire: Number(p.cout ?? 0),
      tva: Number(p.tva ?? 20),
      unite: p.unite ?? "pcs",
    });
  };

  return (
    <div className="rounded-md border bg-muted/30 p-3 space-y-2">
      {/* Type selector */}
      <div className="flex items-center gap-2">
        <div className="flex rounded-md border overflow-hidden shrink-0">
          {([
            { key: "matiere", label: "Matière", icon: <Layers size={11} /> },
            { key: "produit", label: "Produit",  icon: <Package size={11} /> },
            { key: "libre",   label: "Libre",    icon: null },
          ] as { key: LigneAchatForm["typeItem"]; label: string; icon: React.ReactNode }[]).map(t => (
            <button key={t.key} type="button"
              onClick={() => handleTypeChange(t.key)}
              className={`px-3 py-1 text-xs font-medium flex items-center gap-1 transition-colors ${
                ligne.typeItem === t.key
                  ? "bg-primary text-primary-foreground"
                  : "bg-card text-muted-foreground hover:bg-muted"
              }`}
            >
              {t.icon} {t.label}
            </button>
          ))}
        </div>

        {ligne.typeItem === "matiere" && (
          <Select value={ligne.matiereId ?? ""} onValueChange={handleMatiereSelect}>
            <SelectTrigger className="flex-1 h-8 text-sm">
              <SelectValue placeholder="Sélectionner une matière…" />
            </SelectTrigger>
            <SelectContent>
              {matieres.map(m => (
                <SelectItem key={m.id} value={m.id}>
                  <span className="text-muted-foreground text-xs mr-1">{m.reference}</span>
                  {m.designation}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}

        {ligne.typeItem === "matiere" && variantes.length > 0 && (
          <Select value={ligne.varianteId ?? "none"} onValueChange={v => v !== "none" && handleVarianteSelect(v)}>
            <SelectTrigger className="w-40 h-8 text-xs">
              <SelectValue placeholder="Variante…" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">— Aucune variante —</SelectItem>
              {variantes.map(v => (
                <SelectItem key={v.id} value={v.id}>{v.marque} ({v.reference})</SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}

        {ligne.typeItem === "produit" && (
          <Select value={ligne.produitId ?? ""} onValueChange={handleProduitSelect}>
            <SelectTrigger className="flex-1 h-8 text-sm">
              <SelectValue placeholder="Sélectionner un produit…" />
            </SelectTrigger>
            <SelectContent>
              {produits.map(p => (
                <SelectItem key={p.id} value={p.id}>
                  <span className="text-muted-foreground text-xs mr-1">{p.reference}</span>
                  {p.nom}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}

        <button type="button" onClick={onDelete}
          className="shrink-0 p-1.5 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors ml-auto">
          <Trash2 size={14} />
        </button>
      </div>

      <Input placeholder="Désignation *" value={ligne.designation}
        onChange={e => onChange({ ...ligne, designation: e.target.value })}
        className="h-8 text-sm" required />

      <div className="grid grid-cols-6 gap-2 items-end">
        {[
          { label: "Qté *", content: (
            <Input type="number" min="0.001" step="0.001"
              value={ligne.quantite}
              onChange={e => onChange({ ...ligne, quantite: +e.target.value })}
              className="h-8 text-sm text-center px-1" />
          )},
          { label: "Unité", content: (
            <Input value={ligne.unite}
              onChange={e => onChange({ ...ligne, unite: e.target.value })}
              className="h-8 text-sm" placeholder="pcs" />
          )},
          { label: "PU HT", content: (
            <Input type="number" min="0" step="0.01"
              value={ligne.prixUnitaire}
              onChange={e => onChange({ ...ligne, prixUnitaire: +e.target.value })}
              className="h-8 text-sm text-right px-1" />
          )},
          { label: "Remise %", content: (
            <Input type="number" min="0" max="100" step="0.5"
              value={ligne.remise}
              onChange={e => onChange({ ...ligne, remise: +e.target.value })}
              className="h-8 text-sm text-center px-1" />
          )},
          { label: "TVA %", content: (
            <Select value={String(ligne.tva)} onValueChange={v => onChange({ ...ligne, tva: +v })}>
              <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                {TAUX_TVA.map(t => <SelectItem key={t} value={String(t)}>{t}%</SelectItem>)}
              </SelectContent>
            </Select>
          )},
          { label: "Total HT", content: (
            <div className="h-8 flex items-center justify-end px-2 rounded-md bg-muted text-sm font-semibold font-mono tabular-nums">
              {fmt(ht)}
            </div>
          )},
        ].map(({ label, content }) => (
          <div key={label} className="space-y-0.5">
            <p className="text-xs text-muted-foreground truncate">{label}</p>
            {content}
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Éditeur lignes achat ──────────────────────────────────────────────────────

function LignesAchatEditor({ lignes, onChange }: {
  lignes: LigneAchatForm[];
  onChange: (lignes: LigneAchatForm[]) => void;
}) {
  const { data: matieres = [] } = useQuery<MatiereCatalogue[]>({
    queryKey: ["matieres-catalogue"],
    queryFn: () => apiGet("/api/matieres/catalogue"),
    staleTime: 60_000,
  });
  const { data: produitsCatRaw = [] } = useQuery<(ProduitCatalogue & { achatable?: boolean })[]>({
    queryKey: ["produits-catalogue"],
    queryFn: () => apiGet("/api/produits/catalogue"),
    staleTime: 60_000,
  });
  const produitsCat = produitsCatRaw.filter(p => p.achatable !== false);

  const add  = (type: LigneAchatForm["typeItem"]) => onChange([...lignes, newLigneAchat(type)]);
  const upd  = (id: number, l: LigneAchatForm) => onChange(lignes.map(x => x._id === id ? l : x));
  const del  = (id: number) => onChange(lignes.filter(x => x._id !== id));

  const totaux = calcTotaux(lignes);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold uppercase text-muted-foreground tracking-wider">Lignes</p>
        <div className="flex gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => add("matiere")} className="gap-1 h-7 text-xs">
            <Plus size={12} /><Layers size={12} /> Matière
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => add("produit")} className="gap-1 h-7 text-xs">
            <Plus size={12} /><Package size={12} /> Produit
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => add("libre")} className="gap-1 h-7 text-xs">
            <Plus size={12} /> Libre
          </Button>
        </div>
      </div>

      {lignes.length === 0 ? (
        <div className="rounded-md border-2 border-dashed border-muted p-8 text-center text-muted-foreground">
          <p className="text-sm">Aucune ligne</p>
          <p className="text-xs mt-1">Ajoutez une Matière, un Produit ou une ligne Libre</p>
        </div>
      ) : (
        <div className="space-y-2">
          {lignes.map(l => (
            <LigneAchatRow key={l._id} ligne={l}
              matieres={matieres} produits={produitsCat}
              onChange={updated => upd(l._id, updated)}
              onDelete={() => del(l._id)}
            />
          ))}
        </div>
      )}

      {lignes.length > 0 && (
        <div className="flex justify-end">
          <div className="w-72 space-y-1 text-sm">
            <div className="flex justify-between py-1.5 border-b">
              <span className="text-muted-foreground">Total HT</span>
              <span className="font-semibold font-mono tabular-nums">{fmt(totaux.ht)} MAD</span>
            </div>
            <div className="flex justify-between py-1 text-xs text-muted-foreground">
              <span>TVA</span>
              <span className="font-mono tabular-nums">{fmt(totaux.tva)} MAD</span>
            </div>
            <div className="flex justify-between py-2 bg-primary text-primary-foreground rounded-md px-3 mt-1">
              <span className="font-bold">Total TTC</span>
              <span className="font-bold font-mono tabular-nums">{fmt(totaux.ttc)} MAD</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function AchatsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const qc = useQueryClient();
  const [view, setView]           = useState<"list" | "form">("list");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm]           = useState(emptyForm());
  const [apercuTarget, setApercuTarget] = useState<Achat | null>(null);
  const [apercu, setApercu]       = useState(false);
  const [search, setSearch]       = useState("");
  const [filterStatut, setFilterStatut] = useState("tous");

  useEffect(() => {
    const fournisseurId = searchParams.get("fournisseurId");
    if (fournisseurId) {
      setForm(f => ({ ...f, fournisseurId }));
      setView("form");
      setSearchParams({}, { replace: true });
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const goList = () => { setView("list"); setEditingId(null); setForm(emptyForm()); };
  const openCreate = () => { setEditingId(null); setForm(emptyForm()); setView("form"); };

  const openEdit = (a: Achat) => {
    setEditingId(a.id);
    const lignes: LigneAchatForm[] = a.lignes.map(l => {
      const typeItem: LigneAchatForm["typeItem"] =
        l.matiereId || l.varianteId ? "matiere" :
        l.produitId                 ? "produit" : "libre";
      return {
        _id: ++_ligneId,
        typeItem,
        designation:  l.designation,
        matiereId:    l.matiereId  ?? null,
        varianteId:   l.varianteId ?? null,
        produitId:    l.produitId  ?? null,
        quantite:     l.quantite,
        prixUnitaire: Number(l.prixUnitaire),
        tva:          l.tva,
        remise:       Number(l.remise ?? 0),
        unite:        "pcs",
      };
    });
    setForm({
      fournisseurId: a.fournisseurId ?? "",
      objet:         a.objet ?? "",
      lignes:        lignes.length > 0 ? lignes : [newLigneAchat()],
      date:          a.date.slice(0, 10),
      livraison:     a.livraison ? a.livraison.slice(0, 10) : inDays(7),
      statut:        a.statut,
      notes:         a.notes ?? "",
    });
    setView("form");
  };

  // ── Queries ────────────────────────────────────────────────────────────────

  const params = new URLSearchParams({ limit: "100" });
  if (search)                  params.set("search", search);
  if (filterStatut !== "tous") params.set("statut", filterStatut);

  const { data: achatsData, isLoading } = useQuery({
    queryKey: ["achats", search, filterStatut],
    queryFn: () => apiGet<{ items: Achat[]; total: number }>(`/api/achats?${params}`),
  });

  const { data: fournisseursData } = useQuery({
    queryKey: ["fournisseurs"],
    queryFn: () => apiGet<{ items: FournisseurItem[] }>("/api/fournisseurs?limit=200"),
  });
  const fournisseurs = fournisseursData?.items ?? [];
  const achats       = achatsData?.items ?? [];

  const fournisseurNom = (id: string) => fournisseurs.find(f => f.id === id)?.nom ?? id;

  // ── Mutations ─────────────────────────────────────────────────────────────

  const createMut = useMutation({
    mutationFn: (data: Record<string, unknown>) => apiPost<Achat>("/api/achats", data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["achats"] });
      toast.success("Bon de commande créé");
      goList();
    },
    onError: () => toast.error("Erreur lors de la création"),
  });

  const updateMut = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Record<string, unknown> }) =>
      apiPut<Achat>(`/api/achats/${id}`, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["achats"] });
      toast.success("Bon de commande mis à jour");
      goList();
    },
    onError: () => toast.error("Erreur lors de la mise à jour"),
  });

  const receptionMut = useMutation({
    mutationFn: (id: string) => apiPost(`/api/achats/${id}/reception`, {}),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["achats"] });
      qc.invalidateQueries({ queryKey: ["inventaire"] });
      qc.invalidateQueries({ queryKey: ["matieres"] });
      toast.success("Commande réceptionnée — stock mis à jour");
    },
    onError: () => toast.error("Erreur lors de la réception"),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.fournisseurId && !editingId) return;

    if (editingId) {
      updateMut.mutate({ id: editingId, data: { statut: form.statut, notes: form.notes || undefined } });
    } else {
      const totaux = calcTotaux(form.lignes);
      const payload = {
        fournisseurId: form.fournisseurId || undefined,
        objet:         form.objet || undefined,
        date:          form.date,
        livraison:     form.livraison || undefined,
        statut:        form.statut,
        notes:         form.notes || undefined,
        lignes: form.lignes.map((l, i) => ({
          ordre:        i,
          designation:  l.designation,
          quantite:     l.quantite,
          prixUnitaire: l.prixUnitaire,
          tva:          l.tva,
          remise:       l.remise,
          matiereId:    l.matiereId  ?? null,
          varianteId:   l.varianteId ?? null,
          produitId:    l.produitId  ?? null,
        })),
        sousTotal:   totaux.ht,
        montantTva:  totaux.tva,
        total:       totaux.ttc,
      };
      createMut.mutate(payload);
    }
  };

  // KPIs
  const enCours = achats.filter(a => ["COMMANDE", "PARTIELLEMENT_RECU"].includes(a.statut)).length;
  const livres  = achats.filter(a => a.statut === "RECU").length;
  const retard  = achats.filter(a => {
    if (!a.livraison) return false;
    return new Date(a.livraison) < new Date() && !["RECU", "ANNULE"].includes(a.statut);
  }).length;

  // ── Formulaire ─────────────────────────────────────────────────────────────

  if (view === "form") {
    const editedAchat = editingId ? achats.find(a => a.id === editingId) : null;

    return (
      <div>
        <ContentHead
          title={editingId ? `Modifier — ${editedAchat?.numero ?? "…"}` : "Nouveau bon de commande"}
          back={
            <button onClick={goList} className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors">
              <ArrowLeft size={13} /> Achats
            </button>
          }
        >
          {!editingId && (
            <Button type="button" variant="outline" className="gap-1.5" onClick={() => setApercu(true)}>
              <Eye size={15} /> Aperçu
            </Button>
          )}
          <Button type="submit" form="achat-form" className="gap-1.5"
            disabled={createMut.isPending || updateMut.isPending}>
            <Check size={15} /> Enregistrer
          </Button>
        </ContentHead>

        <form id="achat-form" onSubmit={handleSubmit}>
          <div className="rounded-lg border bg-card p-4 shadow-card space-y-5 max-w-4xl">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Fournisseur *</Label>
                {fournisseurs.length > 0 ? (
                  <Select
                    value={form.fournisseurId}
                    onValueChange={v => setForm(f => ({ ...f, fournisseurId: v }))}
                    disabled={!!editingId}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Sélectionner un fournisseur" />
                    </SelectTrigger>
                    <SelectContent>
                      {fournisseurs.map(f => (
                        <SelectItem key={f.id} value={f.id}>
                          <span className="text-muted-foreground text-xs mr-1">{f.code}</span>
                          {f.nom}
                          {f.type === "PRESTATAIRE" && (
                            <span className="ml-2 text-[10px] text-violet-600">Prestataire</span>
                          )}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <p className="text-sm text-muted-foreground">Aucun fournisseur enregistré</p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="objet">Objet</Label>
                <Input id="objet" value={form.objet}
                  onChange={e => setForm(f => ({ ...f, objet: e.target.value }))}
                  placeholder="Description de la commande" disabled={!!editingId} />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="date">Date de commande</Label>
                <Input id="date" type="date" value={form.date}
                  onChange={e => setForm(f => ({ ...f, date: e.target.value }))}
                  disabled={!!editingId} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="livraison">Livraison prévue</Label>
                <Input id="livraison" type="date" value={form.livraison}
                  onChange={e => setForm(f => ({ ...f, livraison: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label>Statut</Label>
                <Select value={form.statut} onValueChange={v => setForm(f => ({ ...f, statut: v as AchatStatut }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {(Object.keys(STATUT_LABELS) as AchatStatut[]).map(s => (
                      <SelectItem key={s} value={s}>{STATUT_LABELS[s]}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {!editingId && (
              <>
                <Separator />
                <LignesAchatEditor
                  lignes={form.lignes}
                  onChange={lignes => setForm(f => ({ ...f, lignes }))}
                />
                <Separator />
              </>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="notes">Conditions / notes</Label>
              <Textarea id="notes" value={form.notes}
                onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
                rows={2} placeholder="Délai de paiement, conditions de livraison…" />
            </div>

            <div className="flex justify-between items-center pt-2">
              <Button type="button" variant="outline" onClick={goList}>Annuler</Button>
              <Button type="submit" disabled={createMut.isPending || updateMut.isPending}>
                {createMut.isPending || updateMut.isPending
                  ? "Enregistrement…"
                  : editingId ? "Enregistrer les modifications" : "Créer le bon de commande"}
              </Button>
            </div>
          </div>
        </form>

        {!editingId && (
          <DocumentA4
            open={apercu}
            onClose={() => setApercu(false)}
            mode="fournisseur"
            header={{
              type: "achat",
              numero: "BC-NOUVEAU",
              date: form.date,
              echeance: form.livraison,
              statut: form.statut,
              notes: form.notes || undefined,
            }}
            party={{ nom: fournisseurNom(form.fournisseurId) }}
            lignes={form.lignes.map(toA4Ligne)}
          />
        )}
      </div>
    );
  }

  // ── Liste ───────────────────────────────────────────────────────────────────

  return (
    <div>
      <ContentHead title="Achats" subtitle={`${achatsData?.total ?? 0} bon${(achatsData?.total ?? 0) !== 1 ? "s" : ""} de commande`}>
        <Button size="sm" className="gap-1.5" onClick={openCreate}>
          <Plus size={14} /> Nouvelle commande fournisseur
        </Button>
      </ContentHead>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
        {[
          { label: "Commandes (total)", value: achatsData?.total ?? 0, icon: Truck,       tone: "text-info bg-info/10" },
          { label: "Reçues",            value: livres,                  icon: CheckCircle, tone: "text-success bg-success/10" },
          { label: "En cours",          value: enCours,                 icon: Clock,       tone: "text-primary bg-primary/10" },
          { label: "En retard",         value: retard,                  icon: AlertCircle, tone: "text-destructive bg-destructive/10" },
        ].map(k => (
          <div key={k.label} className="rounded-lg border bg-card p-4 shadow-card flex items-center gap-3">
            <div className={`w-10 h-10 rounded-md flex items-center justify-center ${k.tone}`}>
              <k.icon size={18} />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">{k.label}</p>
              <p className="text-lg font-bold text-foreground tabular-nums">{k.value}</p>
            </div>
          </div>
        ))}
      </div>

      {isLoading ? (
        <div className="rounded-lg border bg-card p-8 text-center text-muted-foreground text-sm shadow-card">Chargement…</div>
      ) : achats.length === 0 ? (
        <div className="rounded-lg border bg-card p-8 text-center text-muted-foreground text-sm shadow-card">
          Aucun bon de commande. Créez-en un via « Nouvelle commande fournisseur ».
        </div>
      ) : (
        <div className="rounded-lg border bg-card shadow-card overflow-hidden">
          <FilterBar
            search={search} onSearch={setSearch}
            placeholder="Fournisseur, réf., objet…"
            chips={STATUS_CHIPS} active={filterStatut} onChip={setFilterStatut}
          />
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Réf.</th><th>Fournisseur</th><th>Objet</th>
                  <th className="text-right">Total TTC</th>
                  <th>Date</th><th>Livraison</th><th>Statut</th><th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {achats.map(a => (
                  <tr key={a.id}>
                    <td className="font-mono font-semibold text-foreground">{a.numero}</td>
                    <td className="font-medium text-foreground">{a.fournisseur}</td>
                    <td className="max-w-[180px] truncate text-sm text-muted-foreground">{a.objet || "—"}</td>
                    <td className="text-right font-mono tabular-nums font-bold text-foreground">{fmt(Number(a.total))} MAD</td>
                    <td className="text-sm text-muted-foreground">{fmtDate(a.date)}</td>
                    <td className="text-sm text-muted-foreground">{fmtDate(a.livraison)}</td>
                    <td><StatusBadge status={a.statut} label={STATUT_LABELS[a.statut]} /></td>
                    <td>
                      <div className="flex items-center justify-end gap-0.5">
                        <button onClick={() => setApercuTarget(a)}
                          className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                          title="Aperçu / PDF">
                          <Eye size={14} />
                        </button>
                        {!["RECU", "ANNULE"].includes(a.statut) && (
                          <button onClick={() => openEdit(a)}
                            className="p-1.5 rounded hover:bg-primary/10 text-muted-foreground hover:text-primary transition-colors"
                            title="Modifier">
                            <Pencil size={14} />
                          </button>
                        )}
                        {!["RECU", "ANNULE"].includes(a.statut) && (
                          <button
                            onClick={() => receptionMut.mutate(a.id)}
                            disabled={receptionMut.isPending}
                            title="Réceptionner (met à jour le stock)"
                            className="p-1.5 rounded hover:bg-success/10 text-muted-foreground hover:text-success transition-colors">
                            <PackageCheck size={14} />
                          </button>
                        )}
                        {!["RECU", "ANNULE"].includes(a.statut) && (
                          <button
                            onClick={() => updateMut.mutate({ id: a.id, data: { statut: "ANNULE" } })}
                            title="Annuler"
                            className="p-1.5 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors">
                            <Ban size={14} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {apercuTarget && (
        <DocumentA4
          open={!!apercuTarget}
          onClose={() => setApercuTarget(null)}
          mode="fournisseur"
          header={{
            type: "achat",
            numero: apercuTarget.numero,
            date: apercuTarget.date,
            echeance: apercuTarget.livraison ?? undefined,
            statut: apercuTarget.statut,
            notes: apercuTarget.notes ?? undefined,
          }}
          party={{ nom: apercuTarget.fournisseur }}
          lignes={apercuTarget.lignes.map(toA4Ligne)}
        />
      )}
    </div>
  );
}
