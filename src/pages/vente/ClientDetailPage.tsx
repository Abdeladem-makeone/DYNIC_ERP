import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft, Pencil, Trash2, FileText, ShoppingCart, Receipt,
  Building2, Briefcase, User, Mail, Phone, MapPin,
  Save, X, RefreshCw, Plus, TrendingUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PageLoader } from "@/components/PageLoader";
import { apiGet, apiPut, apiDelete } from "@/lib/api";
import { toast } from "@/components/ui/sonner";

// ─── Types ────────────────────────────────────────────────────────────────────

interface ClientDetail {
  id: string; nom: string; type: string; statut: string;
  email?: string | null; telephone?: string | null;
  ville?: string | null; adresse?: string | null;
  ice?: string | null; rc?: string | null; if_fiscal?: string | null;
  formeJuridique?: string | null; capitalSocial?: number | null;
  cin?: string | null; profession?: string | null;
  notes?: string | null;
  devis:     Array<{ id: string; numero: string; date: string; statut: string; total: number }>;
  commandes: Array<{ id: string; numero: string; date: string; statut: string; total: number }>;
  factures:  Array<{ id: string; numero: string; date: string; statut: string; total: number }>;
}

// ─── Mappings ─────────────────────────────────────────────────────────────────

const DB_TO_TYPE: Record<string, string> = {
  ENTREPRISE: "Société", PROFESSION_LIBERALE: "Profession libérale", PARTICULIER: "Particulier",
};
const DB_TO_STATUT: Record<string, string> = {
  PROSPECT: "Prospect", CLIENT: "Client", INACTIF: "Inactif",
};
const TYPE_TO_DB: Record<string, string> = {
  "Société": "ENTREPRISE", "Profession libérale": "PROFESSION_LIBERALE", "Particulier": "PARTICULIER",
};
const STATUT_TO_DB: Record<string, string> = {
  Prospect: "PROSPECT", Client: "CLIENT", Inactif: "INACTIF",
};

function fmt(n: number) {
  return new Intl.NumberFormat("fr-MA", { style: "currency", currency: "MAD", maximumFractionDigits: 0 }).format(n);
}

const STATUT_DEVIS_COLORS: Record<string, string> = {
  BROUILLON: "bg-muted text-muted-foreground", ENVOYE: "bg-blue-100 text-blue-700",
  ACCEPTE: "bg-emerald-100 text-emerald-700", REFUSE: "bg-red-100 text-red-700",
  EXPIRE: "bg-orange-100 text-orange-700",
};
const STATUT_FACTURE_COLORS: Record<string, string> = {
  BROUILLON: "bg-muted text-muted-foreground", ENVOYEE: "bg-blue-100 text-blue-700",
  PAYEE: "bg-emerald-100 text-emerald-700", EN_RETARD: "bg-red-100 text-red-700",
  PARTIELLEMENT_PAYEE: "bg-amber-100 text-amber-700",
};

const TypeIcon: Record<string, React.ReactNode> = {
  ENTREPRISE: <Building2 size={18} />, PROFESSION_LIBERALE: <Briefcase size={18} />, PARTICULIER: <User size={18} />,
};

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function ClientDetailPage() {
  const { clientId } = useParams<{ clientId: string }>();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState<Record<string, string>>({});

  const { data: client, isLoading, refetch } = useQuery<ClientDetail>({
    queryKey: ["client", clientId],
    queryFn: () => apiGet(`/api/clients/${clientId}`),
    enabled: !!clientId,
  });

  const updateMut = useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      apiPut<ClientDetail>(`/api/clients/${clientId}`, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["client", clientId] });
      qc.invalidateQueries({ queryKey: ["clients"] });
      toast.success("Client mis à jour");
      setEditing(false);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteMut = useMutation({
    mutationFn: () => apiDelete(`/api/clients/${clientId}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["clients"] });
      toast.success("Client supprimé");
      navigate("/vente/crm");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const startEdit = () => {
    if (!client) return;
    setEditForm({
      nom: client.nom,
      type: DB_TO_TYPE[client.type] ?? "Société",
      statut: DB_TO_STATUT[client.statut] ?? "Prospect",
      email: client.email ?? "",
      telephone: client.telephone ?? "",
      ville: client.ville ?? "",
      adresse: client.adresse ?? "",
      ice: client.ice ?? "",
      notes: client.notes ?? "",
    });
    setEditing(true);
  };

  const saveEdit = () => {
    const payload: Record<string, unknown> = {
      nom:       editForm.nom,
      type:      TYPE_TO_DB[editForm.type]   ?? "ENTREPRISE",
      statut:    STATUT_TO_DB[editForm.statut] ?? "PROSPECT",
      email:     editForm.email     || undefined,
      telephone: editForm.telephone || undefined,
      ville:     editForm.ville     || undefined,
      adresse:   editForm.adresse   || undefined,
      ice:       editForm.ice       || undefined,
      notes:     editForm.notes     || undefined,
    };
    updateMut.mutate(payload);
  };

  if (isLoading) return <PageLoader />;
  if (!client) return (
    <div className="p-8 text-center">
      <p className="text-muted-foreground">Client introuvable.</p>
      <Button variant="link" onClick={() => navigate("/vente/crm")}>← Retour</Button>
    </div>
  );

  const typeLabel  = DB_TO_TYPE[client.type]   ?? client.type;
  const statutLabel = DB_TO_STATUT[client.statut] ?? client.statut;

  // Calcul stats rapides
  const totalFacture = client.factures
    .filter(f => f.statut === "PAYEE" || f.statut === "PARTIELLEMENT_PAYEE")
    .reduce((s, f) => s + Number(f.total), 0);
  const devisEnCours = client.devis.filter(d => d.statut === "ENVOYE").length;
  const commandesActives = client.commandes.filter(c => c.statut === "EN_COURS" || c.statut === "CONFIRMEE").length;

  return (
    <div className="space-y-5">

      {/* ── En-tête ───────────────────────────────────────────────────────── */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate("/vente/crm")}
            className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowLeft size={16} /> Clients
          </button>
          <span className="text-muted-foreground/40">/</span>
          <div className="flex items-center gap-2">
            <div className={`w-9 h-9 rounded-lg flex items-center justify-center text-sm ${
              client.type === "ENTREPRISE" ? "bg-teal-100 text-teal-700" :
              client.type === "PROFESSION_LIBERALE" ? "bg-blue-100 text-blue-700" :
              "bg-amber-100 text-amber-700"
            }`}>
              {TypeIcon[client.type] ?? <User size={18} />}
            </div>
            <div>
              <h1 className="text-lg font-bold leading-tight">{client.nom}</h1>
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground">{typeLabel}</span>
                <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${
                  client.statut === "CLIENT" ? "bg-emerald-100 text-emerald-700" :
                  client.statut === "PROSPECT" ? "bg-blue-100 text-blue-700" :
                  "bg-muted text-muted-foreground"
                }`}>
                  {statutLabel}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Button size="sm" variant="outline" onClick={() => refetch()}>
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
                onClick={() => { if (confirm(`Supprimer "${client.nom}" ?`)) deleteMut.mutate(); }}
                className="gap-1.5 text-destructive hover:text-destructive"
              >
                <Trash2 size={13} />
              </Button>
              <Button
                size="sm" variant="outline"
                onClick={() => navigate(`/vente/devis?clientId=${client.id}`)}
                className="gap-1.5"
              >
                <FileText size={13} /> Nouveau devis
              </Button>
              <Button
                size="sm" variant="outline"
                onClick={() => navigate(`/vente/commandes?clientId=${client.id}`)}
                className="gap-1.5"
              >
                <ShoppingCart size={13} /> Nouvelle commande
              </Button>
              <Button
                size="sm"
                onClick={() => navigate(`/finance/facturation?clientId=${client.id}`)}
                className="gap-1.5"
              >
                <Receipt size={13} /> Nouvelle facture
              </Button>
            </>
          )}
        </div>
      </div>

      {/* ── Stats ─────────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: "Total facturé", value: fmt(totalFacture), icon: <TrendingUp size={18} className="text-teal-600" />, bg: "bg-teal-50 border-teal-200" },
          { label: "Devis en cours", value: String(devisEnCours), icon: <FileText size={18} className="text-blue-600" />, bg: "bg-blue-50 border-blue-200" },
          { label: "Commandes actives", value: String(commandesActives), icon: <ShoppingCart size={18} className="text-amber-600" />, bg: "bg-amber-50 border-amber-200" },
        ].map(s => (
          <div key={s.label} className={`rounded-xl border p-4 flex items-center gap-3 ${s.bg}`}>
            <div className="w-10 h-10 rounded-lg bg-white/60 border border-white/80 flex items-center justify-center shrink-0">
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
              { value: "info",      label: "Informations" },
              { value: "devis",     label: `Devis (${client.devis.length})` },
              { value: "commandes", label: `Commandes (${client.commandes.length})` },
              { value: "factures",  label: `Factures (${client.factures.length})` },
            ].map(t => (
              <TabsTrigger
                key={t.value} value={t.value}
                className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-background px-5 py-3 text-sm"
              >
                {t.label}
              </TabsTrigger>
            ))}
          </TabsList>

          {/* ── Informations ─────────────────────────────────────────────── */}
          <TabsContent value="info" className="p-6">
            {editing ? (
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label>Type *</Label>
                  <Select value={editForm.type} onValueChange={v => setEditForm(f => ({ ...f, type: v }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Société">Société</SelectItem>
                      <SelectItem value="Profession libérale">Profession libérale</SelectItem>
                      <SelectItem value="Particulier">Particulier</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Statut</Label>
                  <Select value={editForm.statut} onValueChange={v => setEditForm(f => ({ ...f, statut: v }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Prospect">Prospect</SelectItem>
                      <SelectItem value="Client">Client</SelectItem>
                      <SelectItem value="Inactif">Inactif</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="col-span-2 space-y-1.5">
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
                <div className="space-y-4 text-sm">
                  {client.email && (
                    <div className="flex items-center gap-3">
                      <Mail size={15} className="text-muted-foreground shrink-0" />
                      <a href={`mailto:${client.email}`} className="text-primary hover:underline">{client.email}</a>
                    </div>
                  )}
                  {client.telephone && (
                    <div className="flex items-center gap-3">
                      <Phone size={15} className="text-muted-foreground shrink-0" />
                      <a href={`tel:${client.telephone}`} className="hover:underline">{client.telephone}</a>
                    </div>
                  )}
                  {(client.adresse || client.ville) && (
                    <div className="flex items-start gap-3">
                      <MapPin size={15} className="text-muted-foreground shrink-0 mt-0.5" />
                      <span>{[client.adresse, client.ville].filter(Boolean).join(", ")}</span>
                    </div>
                  )}
                  {client.ice && (
                    <div className="flex items-center gap-3">
                      <Building2 size={15} className="text-muted-foreground shrink-0" />
                      <span>ICE : <span className="font-mono">{client.ice}</span></span>
                    </div>
                  )}
                </div>
                <div className="space-y-2 text-sm">
                  {client.formeJuridique && <p><span className="text-muted-foreground">Forme juridique :</span> {client.formeJuridique}</p>}
                  {client.rc && <p><span className="text-muted-foreground">RC :</span> <span className="font-mono">{client.rc}</span></p>}
                  {client.if_fiscal && <p><span className="text-muted-foreground">IF :</span> <span className="font-mono">{client.if_fiscal}</span></p>}
                  {client.notes && (
                    <div className="rounded-lg bg-muted/40 border p-3 mt-2">
                      <p className="text-muted-foreground text-xs mb-1">Notes</p>
                      <p>{client.notes}</p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </TabsContent>

          {/* ── Devis ────────────────────────────────────────────────────── */}
          <TabsContent value="devis" className="p-6">
            <div className="flex items-center justify-between mb-4">
              <p className="text-sm text-muted-foreground">{client.devis.length} devis</p>
              <Button size="sm" onClick={() => navigate(`/vente/devis?clientId=${client.id}`)} className="gap-1.5">
                <Plus size={13} /> Nouveau devis
              </Button>
            </div>
            <DocTable
              items={client.devis}
              colorMap={STATUT_DEVIS_COLORS}
              onNavigate={() => navigate("/vente/devis")}
            />
          </TabsContent>

          {/* ── Commandes ────────────────────────────────────────────────── */}
          <TabsContent value="commandes" className="p-6">
            <div className="flex items-center justify-between mb-4">
              <p className="text-sm text-muted-foreground">{client.commandes.length} commandes</p>
              <Button size="sm" onClick={() => navigate(`/vente/commandes?clientId=${client.id}`)} className="gap-1.5">
                <Plus size={13} /> Nouvelle commande
              </Button>
            </div>
            <DocTable
              items={client.commandes}
              colorMap={{
                EN_ATTENTE: "bg-muted text-muted-foreground",
                CONFIRMEE: "bg-blue-100 text-blue-700",
                EN_COURS: "bg-amber-100 text-amber-700",
                LIVREE: "bg-emerald-100 text-emerald-700",
                ANNULEE: "bg-red-100 text-red-700",
              }}
              onNavigate={() => navigate("/vente/commandes")}
            />
          </TabsContent>

          {/* ── Factures ─────────────────────────────────────────────────── */}
          <TabsContent value="factures" className="p-6">
            <div className="flex items-center justify-between mb-4">
              <p className="text-sm text-muted-foreground">{client.factures.length} factures</p>
              <Button size="sm" onClick={() => navigate(`/finance/facturation?clientId=${client.id}`)} className="gap-1.5">
                <Plus size={13} /> Nouvelle facture
              </Button>
            </div>
            <DocTable items={client.factures} colorMap={STATUT_FACTURE_COLORS} onNavigate={() => navigate("/finance/facturation")} />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}

// ─── Composant tableau documents ──────────────────────────────────────────────

function DocTable({ items, colorMap, onNavigate }: {
  items: Array<{ id: string; numero: string; date: string; statut: string; total: number }>;
  colorMap: Record<string, string>;
  onNavigate: () => void;
}) {
  if (items.length === 0) return (
    <div className="text-center py-10 text-muted-foreground">
      <FileText size={28} className="mx-auto mb-2 opacity-30" />
      <p className="text-sm">Aucun document.</p>
    </div>
  );
  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="border-b text-xs text-muted-foreground">
          <th className="text-left pb-3">N°</th>
          <th className="text-left pb-3">Date</th>
          <th className="text-left pb-3">Statut</th>
          <th className="text-right pb-3">Total TTC</th>
        </tr>
      </thead>
      <tbody>
        {items.map(item => (
          <tr key={item.id} className="border-t hover:bg-muted/20 cursor-pointer" onClick={onNavigate}>
            <td className="py-3 font-mono text-xs font-medium">{item.numero}</td>
            <td className="py-3 text-muted-foreground">{new Date(item.date).toLocaleDateString("fr-MA")}</td>
            <td className="py-3">
              <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${colorMap[item.statut] ?? "bg-muted text-muted-foreground"}`}>
                {item.statut}
              </span>
            </td>
            <td className="py-3 text-right font-semibold">
              {new Intl.NumberFormat("fr-MA", { style: "currency", currency: "MAD", maximumFractionDigits: 0 }).format(Number(item.total))}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
