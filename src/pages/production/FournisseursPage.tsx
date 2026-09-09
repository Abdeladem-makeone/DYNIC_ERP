import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Search, Pencil, Trash2, X, Truck, Building2, Wrench, Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { apiGet, apiPost, apiPut, apiDelete } from "@/lib/api";

// ─── Types ────────────────────────────────────────────────────────────────────

interface Fournisseur {
  id: string;
  code: string;
  nom: string;
  type: "FOURNISSEUR" | "PRESTATAIRE";
  email?: string | null;
  telephone?: string | null;
  adresse?: string | null;
  ville?: string | null;
  pays?: string | null;
  ice?: string | null;
  notes?: string | null;
  actif: boolean;
  _count?: { achats: number; variantes: number };
}


const emptyForm = () => ({
  nom: "", type: "FOURNISSEUR" as const,
  email: "", telephone: "", adresse: "",
  ville: "", pays: "Maroc", ice: "", notes: "",
});

// ─── Helpers ──────────────────────────────────────────────────────────────────

function typeBadge(type: string) {
  return type === "PRESTATAIRE"
    ? <Badge variant="secondary" className="text-[10px] gap-1"><Wrench size={9} />Prestataire</Badge>
    : <Badge variant="outline" className="text-[10px] gap-1"><Truck size={9} />Fournisseur</Badge>;
}

function fmt(n: number) {
  return new Intl.NumberFormat("fr-MA", { style: "currency", currency: "MAD", maximumFractionDigits: 0 }).format(n);
}

// ─── Page principale ──────────────────────────────────────────────────────────

export default function FournisseursPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [search, setSearch]     = useState("");
  const [typeFilter, setTypeFilter] = useState<string>("tous");
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId]     = useState<string | null>(null);
  const [form, setForm]         = useState(emptyForm());

  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  const { data, isLoading } = useQuery({
    queryKey: ["fournisseurs", search, typeFilter],
    queryFn: () => apiGet<{ items: Fournisseur[]; total: number }>(
      `/api/fournisseurs?limit=200${search ? `&search=${encodeURIComponent(search)}` : ""}${typeFilter !== "tous" ? `&type=${typeFilter}` : ""}`
    ),
  });

  const fournisseurs = data?.items ?? [];

  const createMut = useMutation({
    mutationFn: (body: Record<string, unknown>) => apiPost<Fournisseur>("/api/fournisseurs", body),
    onSuccess: (f) => { qc.invalidateQueries({ queryKey: ["fournisseurs"] }); toast.success(`"${f.nom}" créé`); closeForm(); },
    onError: (e: Error) => toast.error(e.message),
  });

  const updateMut = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Record<string, unknown> }) =>
      apiPut<Fournisseur>(`/api/fournisseurs/${id}`, body),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["fournisseurs"] }); toast.success("Mis à jour"); closeForm(); },
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => apiDelete(`/api/fournisseurs/${id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["fournisseurs"] }); toast.success("Supprimé"); },
    onError: (e: Error) => toast.error(e.message),
  });

  const openCreate = () => { setEditId(null); setForm(emptyForm()); setShowForm(true); };
  const openEdit   = (f: Fournisseur) => {
    setEditId(f.id);
    setForm({
      nom: f.nom, type: f.type ?? "FOURNISSEUR",
      email: f.email ?? "", telephone: f.telephone ?? "",
      adresse: f.adresse ?? "", ville: f.ville ?? "",
      pays: f.pays ?? "Maroc", ice: f.ice ?? "", notes: f.notes ?? "",
    });
    setShowForm(true);
  };
  const closeForm = () => { setShowForm(false); setEditId(null); setForm(emptyForm()); };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.nom.trim()) { toast.error("Le nom est obligatoire"); return; }
    const body: Record<string, unknown> = {};
    Object.entries(form).forEach(([k, v]) => { if (v) body[k] = v; });
    editId ? updateMut.mutate({ id: editId, body }) : createMut.mutate(body);
  };

  return (
    <div className="space-y-5">
      <div className="module-header">
        <h1 className="module-title">Fournisseurs & Prestataires</h1>
        <Button size="sm" onClick={openCreate} className="gap-1.5 h-8">
          <Plus size={14} /> Nouveau
        </Button>
      </div>

      {/* Formulaire */}
      {showForm && (
        <div className="bg-card border rounded-xl p-6 space-y-4 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-sm">{editId ? "Modifier" : "Nouveau fournisseur / prestataire"}</h2>
            <button onClick={closeForm} className="text-muted-foreground hover:text-foreground"><X size={16} /></button>
          </div>
          <form onSubmit={handleSubmit}>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <Label>Type *</Label>
                <Select value={form.type} onValueChange={v => set("type", v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="FOURNISSEUR">🚚 Fournisseur</SelectItem>
                    <SelectItem value="PRESTATAIRE">🔧 Prestataire</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="sm:col-span-2 space-y-1.5">
                <Label>Nom *</Label>
                <Input value={form.nom} onChange={e => set("nom", e.target.value)} required autoFocus />
              </div>
              <div className="space-y-1.5">
                <Label>Email</Label>
                <Input type="email" value={form.email} onChange={e => set("email", e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Téléphone</Label>
                <Input value={form.telephone} onChange={e => set("telephone", e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Ville</Label>
                <Input value={form.ville} onChange={e => set("ville", e.target.value)} />
              </div>
              <div className="sm:col-span-2 space-y-1.5">
                <Label>Adresse</Label>
                <Input value={form.adresse} onChange={e => set("adresse", e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>ICE</Label>
                <Input value={form.ice} onChange={e => set("ice", e.target.value)} />
              </div>
              <div className="sm:col-span-3 space-y-1.5">
                <Label>Notes</Label>
                <Input value={form.notes} onChange={e => set("notes", e.target.value)} />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-4">
              <Button type="button" variant="outline" size="sm" onClick={closeForm}>Annuler</Button>
              <Button type="submit" size="sm" disabled={createMut.isPending || updateMut.isPending}>
                {createMut.isPending || updateMut.isPending ? "Enregistrement…" : editId ? "Mettre à jour" : "Créer"}
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* Filtres */}
      {!showForm && (
        <div className="flex items-center gap-3">
          <div className="relative max-w-xs flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <Input className="pl-8 h-8 text-sm" placeholder="Rechercher…" value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <Select value={typeFilter} onValueChange={setTypeFilter}>
            <SelectTrigger className="h-8 w-40 text-sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="tous">Tous les types</SelectItem>
              <SelectItem value="FOURNISSEUR">Fournisseurs</SelectItem>
              <SelectItem value="PRESTATAIRE">Prestataires</SelectItem>
            </SelectContent>
          </Select>
        </div>
      )}

      {/* Tableau */}
      {!showForm && (
        isLoading ? (
          <div className="bg-card border rounded-xl p-8 text-center text-muted-foreground text-sm">Chargement…</div>
        ) : fournisseurs.length === 0 ? (
          <div className="bg-card border rounded-xl p-12 text-center">
            <Truck size={32} className="mx-auto mb-3 opacity-20 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">Aucun fournisseur enregistré.</p>
            <Button size="sm" variant="outline" className="mt-3 gap-1.5" onClick={openCreate}>
              <Plus size={13} /> Ajouter
            </Button>
          </div>
        ) : (
          <div className="bg-card border rounded-xl overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-muted/40 border-b">
                <tr>
                  <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">Type</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">Code</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">Nom</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">Téléphone</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">Email</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground">Ville</th>
                  <th className="text-right px-4 py-3 text-xs font-medium text-muted-foreground">Achats</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {fournisseurs.map(f => (
                  <tr key={f.id} className="border-t hover:bg-muted/20 transition-colors group">
                    <td className="px-4 py-3">{typeBadge(f.type)}</td>
                    <td className="px-4 py-3 font-mono text-xs text-muted-foreground">{f.code}</td>
                    <td className="px-4 py-3 font-medium">{f.nom}</td>
                    <td className="px-4 py-3 text-muted-foreground">{f.telephone ?? "—"}</td>
                    <td className="px-4 py-3 text-muted-foreground">{f.email ?? "—"}</td>
                    <td className="px-4 py-3 text-muted-foreground">{f.ville ?? "—"}</td>
                    <td className="px-4 py-3 text-right text-muted-foreground text-xs">
                      {f._count?.achats ?? 0}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1 justify-end opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={() => navigate(`/fournisseurs/${f.id}`)}
                          className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground"
                          title="Voir la fiche"
                        >
                          <Eye size={13} />
                        </button>
                        <button onClick={() => openEdit(f)} className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground">
                          <Pencil size={14} />
                        </button>
                        <button
                          onClick={() => { if (confirm(`Supprimer "${f.nom}" ?`)) deleteMut.mutate(f.id); }}
                          className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-red-500"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="px-4 py-2 border-t text-xs text-muted-foreground">
              {fournisseurs.length} enregistrement{fournisseurs.length !== 1 ? "s" : ""}
            </div>
          </div>
        )
      )}

    </div>
  );
}
