import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft, Pencil, Trash2, ShoppingCart, Plus, Save, X,
  Truck, Wrench, Building2, Mail, Phone, MapPin, FileText,
  Package, BarChart3, RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { PageLoader } from "@/components/PageLoader";
import { apiGet, apiPut, apiDelete } from "@/lib/api";
import { toast } from "@/components/ui/sonner";

// ─── Types ────────────────────────────────────────────────────────────────────

interface Fournisseur {
  id: string; code: string; nom: string;
  type: "FOURNISSEUR" | "PRESTATAIRE";
  email?: string | null; telephone?: string | null;
  adresse?: string | null; ville?: string | null; pays?: string | null;
  ice?: string | null; notes?: string | null; actif: boolean;
}

interface FournisseurDetails {
  fournisseur: Fournisseur;
  variantes: Array<{
    id: string; reference: string; marque: string; prixAchat: number; stockTotal: number;
    matiere: { reference: string; designation: string; matiere: string };
  }>;
  achats: Array<{
    id: string; numero: string; date: string; statut: string; total: number;
  }>;
  stats: { montantTotal: number; nombreAchats: number; nombreMatieres: number };
}

function fmt(n: number) {
  return new Intl.NumberFormat("fr-MA", { style: "currency", currency: "MAD", maximumFractionDigits: 0 }).format(n);
}

const STATUT_COLORS: Record<string, string> = {
  RECU:              "bg-emerald-100 text-emerald-700 border-emerald-200",
  COMMANDE:          "bg-blue-100 text-blue-700 border-blue-200",
  PARTIELLEMENT_RECU:"bg-amber-100 text-amber-700 border-amber-200",
  BROUILLON:         "bg-muted text-muted-foreground border-border",
  ANNULE:            "bg-red-100 text-red-700 border-red-200",
};

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function FournisseurDetailPage() {
  const { fournisseurId } = useParams<{ fournisseurId: string }>();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState<Partial<Fournisseur>>({});

  const { data, isLoading, refetch } = useQuery<FournisseurDetails>({
    queryKey: ["fournisseur-details", fournisseurId],
    queryFn: () => apiGet(`/api/fournisseurs/${fournisseurId}/details`),
    enabled: !!fournisseurId,
  });

  const updateMut = useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      apiPut<Fournisseur>(`/api/fournisseurs/${fournisseurId}`, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["fournisseur-details", fournisseurId] });
      qc.invalidateQueries({ queryKey: ["fournisseurs"] });
      toast.success("Fournisseur mis à jour");
      setEditing(false);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteMut = useMutation({
    mutationFn: () => apiDelete(`/api/fournisseurs/${fournisseurId}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["fournisseurs"] });
      toast.success("Fournisseur supprimé");
      navigate("/fournisseurs");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const startEdit = () => {
    if (!data) return;
    const f = data.fournisseur;
    setEditForm({
      nom: f.nom, type: f.type,
      email: f.email ?? "", telephone: f.telephone ?? "",
      adresse: f.adresse ?? "", ville: f.ville ?? "",
      pays: f.pays ?? "Maroc", ice: f.ice ?? "", notes: f.notes ?? "",
    });
    setEditing(true);
  };

  const saveEdit = () => {
    const body: Record<string, unknown> = {};
    Object.entries(editForm).forEach(([k, v]) => { if (v !== undefined) body[k] = v; });
    updateMut.mutate(body);
  };

  if (isLoading) return <PageLoader />;
  if (!data) return (
    <div className="p-8 text-center">
      <p className="text-muted-foreground">Fournisseur introuvable.</p>
      <Button variant="link" onClick={() => navigate("/fournisseurs")}>← Retour</Button>
    </div>
  );

  const { fournisseur: f, variantes, achats, stats } = data;
  const isPrestataire = f.type === "PRESTATAIRE";

  return (
    <div className="space-y-5">

      {/* ── En-tête ───────────────────────────────────────────────────────── */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate("/fournisseurs")}
            className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowLeft size={16} /> Fournisseurs
          </button>
          <span className="text-muted-foreground/40">/</span>
          <div className="flex items-center gap-2">
            <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
              isPrestataire ? "bg-purple-100 text-purple-700" : "bg-blue-100 text-blue-700"
            }`}>
              {isPrestataire ? <Wrench size={16} /> : <Truck size={16} />}
            </div>
            <div>
              <h1 className="text-lg font-bold leading-tight">{f.nom}</h1>
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono text-muted-foreground">{f.code}</span>
                <Badge variant={isPrestataire ? "secondary" : "outline"} className="text-[10px]">
                  {isPrestataire ? "Prestataire" : "Fournisseur"}
                </Badge>
                {!f.actif && <Badge variant="destructive" className="text-[10px]">Inactif</Badge>}
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Button
            size="sm" variant="outline"
            onClick={() => refetch()}
            className="gap-1.5"
          >
            <RefreshCw size={13} />
          </Button>
          {editing ? (
            <>
              <Button size="sm" variant="outline" onClick={() => setEditing(false)} className="gap-1.5">
                <X size={13} /> Annuler
              </Button>
              <Button size="sm" onClick={saveEdit} disabled={updateMut.isPending} className="gap-1.5">
                <Save size={13} /> Enregistrer
              </Button>
            </>
          ) : (
            <>
              <Button size="sm" variant="outline" onClick={startEdit} className="gap-1.5">
                <Pencil size={13} /> Modifier
              </Button>
              <Button
                size="sm" variant="outline"
                onClick={() => { if (confirm(`Supprimer "${f.nom}" ?`)) deleteMut.mutate(); }}
                className="gap-1.5 text-destructive hover:text-destructive"
              >
                <Trash2 size={13} /> Supprimer
              </Button>
              <Button
                size="sm"
                onClick={() => navigate(`/achats?fournisseurId=${f.id}`)}
                className="gap-1.5"
              >
                <ShoppingCart size={13} /> Nouveau bon de commande
              </Button>
            </>
          )}
        </div>
      </div>

      {/* ── Stats ─────────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: "Total achats", value: fmt(stats.montantTotal), icon: <BarChart3 size={18} className="text-teal-600" />, bg: "bg-teal-50 border-teal-200" },
          { label: "Bons de commande", value: String(stats.nombreAchats), icon: <FileText size={18} className="text-blue-600" />, bg: "bg-blue-50 border-blue-200" },
          { label: "Matières fournies", value: String(stats.nombreMatieres), icon: <Package size={18} className="text-amber-600" />, bg: "bg-amber-50 border-amber-200" },
        ].map(s => (
          <div key={s.label} className={`rounded-xl border p-4 flex items-center gap-3 ${s.bg}`}>
            <div className="w-10 h-10 rounded-lg bg-white/60 flex items-center justify-center shrink-0 border border-white/80">
              {s.icon}
            </div>
            <div>
              <p className="text-xl font-bold">{s.value}</p>
              <p className="text-xs text-muted-foreground">{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* ── Tabs ──────────────────────────────────────────────────────────── */}
      <div className="bg-card border rounded-xl overflow-hidden">
        <Tabs defaultValue="info">
          <TabsList className="w-full rounded-none border-b bg-muted/30 h-auto p-0">
            {[
              { value: "info",     label: "Informations" },
              { value: "matieres", label: `Matières (${variantes.length})` },
              { value: "achats",   label: `Bons de commande (${achats.length})` },
            ].map(t => (
              <TabsTrigger
                key={t.value} value={t.value}
                className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-background px-5 py-3 text-sm"
              >
                {t.label}
              </TabsTrigger>
            ))}
          </TabsList>

          {/* ── Informations ──────────────────────────────────────────────── */}
          <TabsContent value="info" className="p-6">
            {editing ? (
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label>Type *</Label>
                  <Select value={editForm.type} onValueChange={v => setEditForm(f => ({ ...f, type: v as "FOURNISSEUR" | "PRESTATAIRE" }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="FOURNISSEUR">Fournisseur</SelectItem>
                      <SelectItem value="PRESTATAIRE">Prestataire</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Nom *</Label>
                  <Input value={editForm.nom ?? ""} onChange={e => setEditForm(f => ({ ...f, nom: e.target.value }))} />
                </div>
                <div className="space-y-1.5">
                  <Label>Email</Label>
                  <Input type="email" value={editForm.email ?? ""} onChange={e => setEditForm(f => ({ ...f, email: e.target.value }))} />
                </div>
                <div className="space-y-1.5">
                  <Label>Téléphone</Label>
                  <Input value={editForm.telephone ?? ""} onChange={e => setEditForm(f => ({ ...f, telephone: e.target.value }))} />
                </div>
                <div className="space-y-1.5">
                  <Label>Ville</Label>
                  <Input value={editForm.ville ?? ""} onChange={e => setEditForm(f => ({ ...f, ville: e.target.value }))} />
                </div>
                <div className="space-y-1.5">
                  <Label>Adresse</Label>
                  <Input value={editForm.adresse ?? ""} onChange={e => setEditForm(f => ({ ...f, adresse: e.target.value }))} />
                </div>
                <div className="space-y-1.5">
                  <Label>ICE</Label>
                  <Input value={editForm.ice ?? ""} onChange={e => setEditForm(f => ({ ...f, ice: e.target.value }))} />
                </div>
                <div className="space-y-1.5">
                  <Label>Notes</Label>
                  <Input value={editForm.notes ?? ""} onChange={e => setEditForm(f => ({ ...f, notes: e.target.value }))} />
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-6">
                <div className="space-y-4">
                  {f.email && (
                    <div className="flex items-center gap-3 text-sm">
                      <Mail size={15} className="text-muted-foreground shrink-0" />
                      <a href={`mailto:${f.email}`} className="text-primary hover:underline">{f.email}</a>
                    </div>
                  )}
                  {f.telephone && (
                    <div className="flex items-center gap-3 text-sm">
                      <Phone size={15} className="text-muted-foreground shrink-0" />
                      <a href={`tel:${f.telephone}`} className="hover:underline">{f.telephone}</a>
                    </div>
                  )}
                  {(f.adresse || f.ville) && (
                    <div className="flex items-start gap-3 text-sm">
                      <MapPin size={15} className="text-muted-foreground shrink-0 mt-0.5" />
                      <span>{[f.adresse, f.ville, f.pays].filter(Boolean).join(", ")}</span>
                    </div>
                  )}
                  {f.ice && (
                    <div className="flex items-center gap-3 text-sm">
                      <Building2 size={15} className="text-muted-foreground shrink-0" />
                      <span>ICE : <span className="font-mono">{f.ice}</span></span>
                    </div>
                  )}
                </div>
                <div>
                  {f.notes && (
                    <div className="rounded-lg bg-muted/40 border p-4 text-sm text-muted-foreground">
                      <p className="font-medium text-foreground mb-1">Notes</p>
                      <p>{f.notes}</p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </TabsContent>

          {/* ── Matières fournies ─────────────────────────────────────────── */}
          <TabsContent value="matieres" className="p-6">
            {variantes.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <Package size={32} className="mx-auto mb-3 opacity-30" />
                <p className="text-sm">Aucune matière associée à ce fournisseur.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-xs text-muted-foreground">
                      <th className="text-left pb-3">Référence</th>
                      <th className="text-left pb-3">Désignation</th>
                      <th className="text-left pb-3">Matière</th>
                      <th className="text-left pb-3">Marque</th>
                      <th className="text-right pb-3">Prix achat</th>
                      <th className="text-right pb-3">Stock</th>
                      <th className="pb-3" />
                    </tr>
                  </thead>
                  <tbody>
                    {variantes.map(v => (
                      <tr key={v.id} className="border-t hover:bg-muted/20 group">
                        <td className="py-3 font-mono text-xs">{v.reference}</td>
                        <td className="py-3 font-medium">{v.matiere.designation}</td>
                        <td className="py-3 text-muted-foreground text-xs">{v.matiere.matiere}</td>
                        <td className="py-3">
                          <span className="text-xs px-2 py-0.5 rounded-full bg-muted">{v.marque}</span>
                        </td>
                        <td className="py-3 text-right font-medium">{fmt(v.prixAchat)}</td>
                        <td className="py-3 text-right">
                          <span className={`font-semibold ${v.stockTotal > 0 ? "text-emerald-600" : "text-red-500"}`}>
                            {v.stockTotal}
                          </span>
                        </td>
                        <td className="py-3 text-right opacity-0 group-hover:opacity-100 transition-opacity">
                          <button
                            className="text-xs text-primary hover:underline"
                            onClick={() => navigate(`/achats?fournisseurId=${f.id}`)}
                          >
                            Commander
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </TabsContent>

          {/* ── Bons de commande ──────────────────────────────────────────── */}
          <TabsContent value="achats" className="p-6">
            <div className="flex items-center justify-between mb-4">
              <p className="text-sm text-muted-foreground">
                {achats.length} bon{achats.length !== 1 ? "s" : ""} de commande
              </p>
              <Button size="sm" onClick={() => navigate(`/achats?fournisseurId=${f.id}`)} className="gap-1.5">
                <Plus size={13} /> Nouveau bon
              </Button>
            </div>
            {achats.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <FileText size={32} className="mx-auto mb-3 opacity-30" />
                <p className="text-sm">Aucun bon de commande pour ce fournisseur.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-xs text-muted-foreground">
                      <th className="text-left pb-3">N° Bon</th>
                      <th className="text-left pb-3">Date</th>
                      <th className="text-left pb-3">Statut</th>
                      <th className="text-right pb-3">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {achats.map(a => (
                      <tr key={a.id} className="border-t hover:bg-muted/20">
                        <td className="py-3 font-mono text-xs font-medium">{a.numero}</td>
                        <td className="py-3 text-muted-foreground">
                          {new Date(a.date).toLocaleDateString("fr-MA")}
                        </td>
                        <td className="py-3">
                          <span className={`text-[10px] px-2 py-0.5 rounded-full border font-medium ${STATUT_COLORS[a.statut] ?? "bg-muted text-muted-foreground border-border"}`}>
                            {a.statut}
                          </span>
                        </td>
                        <td className="py-3 text-right font-semibold">{fmt(Number(a.total))}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
