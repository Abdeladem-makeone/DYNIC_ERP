import { useState, useRef, useEffect } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { apiFetch } from "@/lib/api";
import { StatCard } from "@/components/StatCard";
import { PageLoader } from "@/components/PageLoader";
import { ErrorState } from "@/components/ErrorState";
import { EmptyState } from "@/components/EmptyState";
import {
  Users, Target, TrendingUp, Phone, Building2, Briefcase, User,
  Pencil, Upload, X, ArrowLeft, Eye, FileText, Search, Download, Trash2,
} from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiDelete } from "@/lib/api";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { toast } from "@/components/ui/sonner";

// ─── Types & mappings ─────────────────────────────────────────────────────────

type ClientType = "Société" | "Profession libérale" | "Particulier";

interface Client {
  id: string;
  type: string;    // DB enum: ENTREPRISE | PARTICULIER | PROFESSION_LIBERALE
  statut: string;  // DB enum: PROSPECT | CLIENT | INACTIF
  nom: string;
  email?: string;
  telephone?: string;
  ville?: string;
  adresse?: string;
  notes?: string;
  ice?: string; rc?: string; if_fiscal?: string; patente?: string; cnss?: string;
  formeJuridique?: string; capitalSocial?: string;
  cin?: string;
  profession?: string; ordreNum?: string;
}

const TYPE_TO_DB: Record<string, string> = {
  "Société":             "ENTREPRISE",
  "Profession libérale": "PROFESSION_LIBERALE",
  "Particulier":         "PARTICULIER",
};
const DB_TO_TYPE: Record<string, ClientType> = {
  ENTREPRISE:          "Société",
  PROFESSION_LIBERALE: "Profession libérale",
  PARTICULIER:         "Particulier",
};
const STATUT_TO_DB: Record<string, string> = {
  Prospect: "PROSPECT",
  Client:   "CLIENT",
  Inactif:  "INACTIF",
};
const DB_TO_STATUT: Record<string, string> = {
  PROSPECT: "Prospect",
  CLIENT:   "Client",
  INACTIF:  "Inactif",
};

const defaultForm = {
  type: "Société" as ClientType,
  nom: "", email: "", telephone: "", ville: "", adresse: "", statut: "Prospect",
  ice: "", rc: "", if_fiscal: "", patente: "", cnss: "", formeJuridique: "SARL", capitalSocial: "",
  profession: "", ordreNum: "",
  cin: "",
};

function exportCSV(data: Client[]) {
  const rows = [
    ["Nom", "Type", "Statut", "Email", "Téléphone", "Ville"],
    ...data.map(c => [
      c.nom,
      DB_TO_TYPE[c.type] ?? c.type,
      DB_TO_STATUT[c.statut] ?? c.statut,
      c.email ?? "",
      c.telephone ?? "",
      c.ville ?? "",
    ]),
  ];
  const csv = rows.map(r => r.map(v => `"${v}"`).join(";")).join("\n");
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = "clients.csv"; a.click();
  URL.revokeObjectURL(url);
}

const typeIcon: Record<string, React.ReactNode> = {
  "Société":             <Building2 size={14} />,
  "Profession libérale": <Briefcase size={14} />,
  "Particulier":         <User size={14} />,
};

const typeBadge: Record<string, string> = {
  ENTREPRISE:          "badge-primary",
  PROFESSION_LIBERALE: "badge-info",
  PARTICULIER:         "badge-warning",
};

// ─── Avatar client (initiales) ────────────────────────────────────────────────

function ClientAvatar({ client, size = 32 }: { client: { nom: string; type: string }; size?: number }) {
  const initials = client.nom.split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase();
  const bg = client.type === "ENTREPRISE" ? "bg-teal-100 text-teal-700"
           : client.type === "PROFESSION_LIBERALE" ? "bg-blue-100 text-blue-700"
           : "bg-amber-100 text-amber-700";
  return (
    <div
      style={{ width: size, height: size, fontSize: size * 0.36 }}
      className={`rounded-lg ${bg} flex items-center justify-center font-bold shrink-0 border border-border`}
    >
      {initials}
    </div>
  );
}

// ─── Upload logo ──────────────────────────────────────────────────────────────

function LogoUpload({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const ref = useRef<HTMLInputElement>(null);

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => onChange(ev.target?.result as string);
    reader.readAsDataURL(file);
  };

  return (
    <div className="flex items-center gap-3">
      {value ? (
        <div className="relative">
          <img src={value} alt="Logo" className="w-16 h-16 rounded-lg object-contain border border-border bg-muted" />
          <button
            type="button"
            onClick={() => onChange("")}
            className="absolute -top-2 -right-2 w-5 h-5 bg-destructive text-destructive-foreground rounded-full flex items-center justify-center"
          >
            <X size={10} />
          </button>
        </div>
      ) : (
        <div
          onClick={() => ref.current?.click()}
          className="w-16 h-16 rounded-lg border-2 border-dashed border-muted-foreground/30 flex flex-col items-center justify-center cursor-pointer hover:border-primary/50 hover:bg-muted/50 transition-colors"
        >
          <Upload size={18} className="text-muted-foreground" />
          <span className="text-[9px] text-muted-foreground mt-1">Logo</span>
        </div>
      )}
      <div className="space-y-1">
        <Button type="button" variant="outline" size="sm" className="h-7 text-xs gap-1" onClick={() => ref.current?.click()}>
          <Upload size={12} /> {value ? "Changer" : "Importer logo"}
        </Button>
        <p className="text-[10px] text-muted-foreground">PNG, JPG — max 2 Mo</p>
      </div>
      <input ref={ref} type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" className="hidden" onChange={handleFile} />
    </div>
  );
}

// ─── Page principale ──────────────────────────────────────────────────────────

export default function CRMPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [view, setView] = useState<"list" | "form">(() =>
    searchParams.get("new") === "1" ? "form" : "list"
  );
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({ ...defaultForm, logo: "" });

  const [search, setSearch]           = useState("");
  const [filterStatut, setFilterStatut] = useState("tous");
  const [filterVille, setFilterVille]   = useState("tous");

  useEffect(() => {
    if (searchParams.get("new")) setSearchParams({}, { replace: true });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const queryClient = useQueryClient();

  const { data: clients, isLoading, error, refetch } = useQuery<Client[]>({
    queryKey: ["clients"],
    queryFn: async () => {
      const res = await apiFetch("/api/clients");
      if (!res.ok) throw new Error(`Erreur ${res.status}`);
      const json = await res.json();
      return Array.isArray(json) ? json : (json.items ?? json.data ?? []);
    },
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => apiDelete(`/api/clients/${id}`),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["clients"] }); toast.success("Client supprimé"); },
    onError: (e: Error) => toast.error(e.message),
  });

  const set = (key: string, value: string) => setForm(f => ({ ...f, [key]: value }));

  const goList = () => { setView("list"); setEditingId(null); setForm({ ...defaultForm, logo: "" }); };

  const openCreate = () => { setEditingId(null); setForm({ ...defaultForm, logo: "" }); setView("form"); };

  const openEdit = (c: Client) => {
    setEditingId(c.id);
    setForm({
      type:           DB_TO_TYPE[c.type]   ?? "Société",
      statut:         DB_TO_STATUT[c.statut] ?? "Prospect",
      nom:            c.nom,
      email:          c.email          ?? "",
      telephone:      c.telephone      ?? "",
      ville:          c.ville          ?? "",
      adresse:        c.adresse        ?? "",
      ice:            c.ice            ?? "",
      rc:             c.rc             ?? "",
      if_fiscal:      c.if_fiscal      ?? "",
      patente:        c.patente        ?? "",
      cnss:           c.cnss           ?? "",
      formeJuridique: c.formeJuridique ?? "SARL",
      capitalSocial:  c.capitalSocial  ?? "",
      cin:            c.cin            ?? "",
      profession:     c.profession     ?? "",
      ordreNum:       c.ordreNum       ?? "",
      logo:           "",
    });
    setView("form");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const payload = {
      nom:            form.nom,
      email:          form.email          || undefined,
      telephone:      form.telephone      || undefined,
      adresse:        form.adresse        || undefined,
      ville:          form.ville          || undefined,
      type:           TYPE_TO_DB[form.type] ?? "ENTREPRISE",
      statut:         STATUT_TO_DB[form.statut] ?? "PROSPECT",
      ice:            form.ice            || undefined,
      rc:             form.rc             || undefined,
      if_fiscal:      form.if_fiscal      || undefined,
      patente:        form.patente        || undefined,
      cnss:           form.cnss           || undefined,
      formeJuridique: form.type === "Société"             ? (form.formeJuridique || undefined) : undefined,
      capitalSocial:  form.capitalSocial                  ? parseFloat(form.capitalSocial) : undefined,
      cin:            form.type === "Particulier"          ? (form.cin        || undefined) : undefined,
      profession:     form.type === "Profession libérale"  ? (form.profession || undefined) : undefined,
      ordreNum:       form.type === "Profession libérale"  ? (form.ordreNum   || undefined) : undefined,
    };

    if (editingId !== null) {
      await apiFetch(`/api/clients/${editingId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      toast.success("Client mis à jour");
    } else {
      await apiFetch("/api/clients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      toast.success("Client créé");
    }

    queryClient.invalidateQueries({ queryKey: ["clients"] });
    goList();
  };

  const totalClients = clients?.length ?? 0;
  const prospects    = clients?.filter(c => c.statut === "PROSPECT").length ?? 0;

  const villes   = [...new Set((clients ?? []).map(c => c.ville).filter(Boolean) as string[])];
  const filtered = (clients ?? []).filter(c => {
    const q = search.toLowerCase();
    if (q && !c.nom.toLowerCase().includes(q) &&
             !(c.email ?? "").toLowerCase().includes(q) &&
             !(c.telephone ?? "").includes(q)) return false;
    if (filterStatut !== "tous" && c.statut !== STATUT_TO_DB[filterStatut] && c.statut !== filterStatut) return false;
    if (filterVille  !== "tous" && c.ville  !== filterVille) return false;
    return true;
  });

  // ── Vue formulaire ────────────────────────────────────────────────────────────
  if (view === "form") {
    return (
      <div>
        <div className="module-header">
          <div className="flex items-center gap-3">
            <button onClick={goList} className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors">
              <ArrowLeft size={16} /> Retour
            </button>
            <h1 className="module-title">{editingId ? "Modifier le contact" : "Nouveau contact"}</h1>
          </div>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="bg-card rounded-xl border p-6 space-y-5">

            {/* Type de client */}
            <div className="space-y-2">
              <Label className="text-sm font-semibold">
                Type de client *
                {editingId && <span className="ml-2 text-xs font-normal text-muted-foreground">(non modifiable après création)</span>}
              </Label>
              <div className="grid grid-cols-3 gap-2">
                {(["Société", "Profession libérale", "Particulier"] as ClientType[]).map(t => (
                  <button key={t} type="button"
                    onClick={() => !editingId && set("type", t)}
                    disabled={!!editingId}
                    className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg border text-sm font-medium transition-all ${
                      form.type === t
                        ? "bg-primary text-primary-foreground border-primary"
                        : editingId
                          ? "bg-muted text-muted-foreground border-border cursor-not-allowed opacity-60"
                          : "bg-card text-muted-foreground border-border hover:border-primary/50"
                    }`}
                  >
                    {typeIcon[t]} {t}
                  </button>
                ))}
              </div>
            </div>

            {/* Logo */}
            {(form.type === "Société" || form.type === "Profession libérale") && (
              <>
                <Separator />
                <div className="space-y-2">
                  <Label className="text-sm font-semibold">Logo</Label>
                  <LogoUpload value={form.logo} onChange={v => set("logo", v)} />
                </div>
              </>
            )}

            <Separator />

            {/* Informations générales */}
            <div className="space-y-3">
              <p className="text-xs font-semibold uppercase text-muted-foreground tracking-wider">Informations générales</p>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="nom">{form.type === "Particulier" ? "Nom complet *" : "Raison sociale *"}</Label>
                  <Input id="nom" value={form.nom} onChange={e => set("nom", e.target.value)} required
                    placeholder={form.type === "Particulier" ? "Prénom Nom" : "Nom de la société"} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="email">Email</Label>
                  <Input id="email" type="email" value={form.email} onChange={e => set("email", e.target.value)} placeholder="contact@exemple.ma" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="telephone">Téléphone</Label>
                  <Input id="telephone" value={form.telephone} onChange={e => set("telephone", e.target.value)} placeholder="+212 6XX XXX XXX" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ville">Ville</Label>
                  <Input id="ville" value={form.ville} onChange={e => set("ville", e.target.value)} placeholder="Casablanca" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Statut</Label>
                  <Select value={form.statut} onValueChange={v => set("statut", v)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Prospect">Prospect</SelectItem>
                      <SelectItem value="Client">Client</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="adresse">Adresse</Label>
                  <Input id="adresse" value={form.adresse} onChange={e => set("adresse", e.target.value)} placeholder="Adresse complète" />
                </div>
              </div>
            </div>

            {/* Société */}
            {form.type === "Société" && (
              <>
                <Separator />
                <div className="space-y-3">
                  <p className="text-xs font-semibold uppercase text-muted-foreground tracking-wider">Informations légales — Société</p>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label>Forme juridique</Label>
                      <Select value={form.formeJuridique} onValueChange={v => set("formeJuridique", v)}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {["SARL", "SA", "SNC", "SCS", "Auto-entrepreneur", "Autre"].map(f => <SelectItem key={f} value={f}>{f}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="capitalSocial">Capital social (MAD)</Label>
                      <Input id="capitalSocial" value={form.capitalSocial} onChange={e => set("capitalSocial", e.target.value)} placeholder="ex: 100 000" />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="ice">ICE <span className="text-muted-foreground font-normal text-xs">(Identifiant Commun de l'Entreprise)</span></Label>
                      <Input id="ice" value={form.ice} onChange={e => set("ice", e.target.value)} placeholder="15 chiffres" maxLength={15} />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="rc">RC <span className="text-muted-foreground font-normal text-xs">(Registre de Commerce)</span></Label>
                      <Input id="rc" value={form.rc} onChange={e => set("rc", e.target.value)} placeholder="ex: 123456 Casa" />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="if_fiscal">IF <span className="text-muted-foreground font-normal text-xs">(Identifiant Fiscal)</span></Label>
                      <Input id="if_fiscal" value={form.if_fiscal} onChange={e => set("if_fiscal", e.target.value)} placeholder="ex: 12345678" />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="patente">Patente</Label>
                      <Input id="patente" value={form.patente} onChange={e => set("patente", e.target.value)} placeholder="N° de patente" />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="cnss">CNSS <span className="text-muted-foreground font-normal text-xs">(N° affiliation)</span></Label>
                    <Input id="cnss" value={form.cnss} onChange={e => set("cnss", e.target.value)} placeholder="N° CNSS employeur" />
                  </div>
                </div>
              </>
            )}

            {/* Profession libérale */}
            {form.type === "Profession libérale" && (
              <>
                <Separator />
                <div className="space-y-3">
                  <p className="text-xs font-semibold uppercase text-muted-foreground tracking-wider">Informations légales — Profession libérale</p>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label>Profession *</Label>
                      <Select value={form.profession} onValueChange={v => set("profession", v)}>
                        <SelectTrigger><SelectValue placeholder="Sélectionner" /></SelectTrigger>
                        <SelectContent>
                          {["Médecin", "Avocat", "Architecte", "Expert-comptable", "Notaire", "Ingénieur conseil", "Consultant", "Autre"].map(p => (
                            <SelectItem key={p} value={p}>{p}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="ordreNum">N° d'ordre professionnel</Label>
                      <Input id="ordreNum" value={form.ordreNum} onChange={e => set("ordreNum", e.target.value)} placeholder="N° d'inscription à l'ordre" />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="if_fiscal">IF <span className="text-muted-foreground font-normal text-xs">(Identifiant Fiscal)</span></Label>
                      <Input id="if_fiscal" value={form.if_fiscal} onChange={e => set("if_fiscal", e.target.value)} placeholder="ex: 12345678" />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="patente">Patente</Label>
                      <Input id="patente" value={form.patente} onChange={e => set("patente", e.target.value)} placeholder="N° de patente" />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="cnss">CNSS</Label>
                    <Input id="cnss" value={form.cnss} onChange={e => set("cnss", e.target.value)} placeholder="N° CNSS" />
                  </div>
                </div>
              </>
            )}

            {/* Particulier */}
            {form.type === "Particulier" && (
              <>
                <Separator />
                <div className="space-y-3">
                  <p className="text-xs font-semibold uppercase text-muted-foreground tracking-wider">Informations personnelles</p>
                  <div className="space-y-1.5">
                    <Label htmlFor="cin">CIN <span className="text-muted-foreground font-normal text-xs">(Carte Nationale d'Identité)</span></Label>
                    <Input id="cin" value={form.cin} onChange={e => set("cin", e.target.value)} placeholder="ex: AB123456" />
                  </div>
                </div>
              </>
            )}

            <div className="flex justify-between items-center pt-2">
              <Button type="button" variant="outline" onClick={goList}>Annuler</Button>
              <Button type="submit">{editingId ? "Enregistrer les modifications" : "Créer le contact"}</Button>
            </div>
          </div>
        </form>
      </div>
    );
  }

  // ── Vue liste ─────────────────────────────────────────────────────────────────
  return (
    <div>
      <div className="module-header">
        <h1 className="module-title">Clients</h1>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" className="gap-1.5 h-8" onClick={() => toast.success("Import en cours...")}>
            <Upload size={13} /> Importer
          </Button>
          <Button size="sm" variant="outline" className="gap-1.5 h-8" onClick={() => exportCSV(filtered)}>
            <Download size={13} /> Exporter
          </Button>
          <Button size="sm" className="gap-1.5 h-8" onClick={openCreate}>
            <Users size={13} /> + Ajouter
          </Button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
        <StatCard title="Total clients" value={totalClients.toString()} icon={<Users size={20} />} />
        <StatCard title="Prospects" value={prospects.toString()} icon={<Target size={20} />} />
        <StatCard title="Taux conversion" value="—" icon={<TrendingUp size={20} />} />
        <StatCard title="Appels ce mois" value="—" icon={<Phone size={20} />} />
      </div>

      {/* État de chargement */}
      {isLoading ? (
        <div className="bg-card rounded-xl border">
          <PageLoader rows={5} columns={6} />
        </div>
      ) : error ? (
        <ErrorState message={(error as Error).message} onRetry={refetch} />
      ) : (
        <>
          {/* Filtres */}
          <div className="flex items-center gap-2 mb-4 flex-wrap">
            <div className="relative flex-1 min-w-[180px] max-w-xs">
              <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Rechercher client, email, tél..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="pl-8 h-8 text-sm"
              />
            </div>
            <Select value={filterStatut} onValueChange={setFilterStatut}>
              <SelectTrigger className="h-8 w-36 text-sm"><SelectValue placeholder="Statut" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="tous">Tous statuts</SelectItem>
                <SelectItem value="Prospect">Prospect</SelectItem>
                <SelectItem value="Client">Client</SelectItem>
              </SelectContent>
            </Select>
            <Select value={filterVille} onValueChange={setFilterVille}>
              <SelectTrigger className="h-8 w-40 text-sm"><SelectValue placeholder="Ville" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="tous">Toutes villes</SelectItem>
                {villes.map(v => <SelectItem key={v} value={v}>{v}</SelectItem>)}
              </SelectContent>
            </Select>
            {(search || filterStatut !== "tous" || filterVille !== "tous") && (
              <button
                onClick={() => { setSearch(""); setFilterStatut("tous"); setFilterVille("tous"); }}
                className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1"
              >
                <X size={12} /> Réinitialiser
              </button>
            )}
            <span className="text-xs text-muted-foreground ml-auto">{filtered.length} résultat{filtered.length !== 1 ? "s" : ""}</span>
          </div>

          {/* Table ou état vide */}
          <div className="bg-card rounded-xl border">
            {filtered.length === 0 ? (
              search || filterStatut !== "tous" || filterVille !== "tous" ? (
                <EmptyState
                  module="clients"
                  title="Aucun résultat"
                  description="Aucun client ne correspond aux filtres appliqués."
                />
              ) : (
                <EmptyState
                  module="clients"
                  title="Aucun client"
                  description="Ajoutez votre premier client pour commencer."
                  actionLabel="Ajouter un client"
                  onAction={openCreate}
                />
              )
            ) : (
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Client</th>
                    <th>Téléphone</th>
                    <th>Email</th>
                    <th>Statut</th>
                    <th>Ville</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map(c => (
                    <tr key={c.id}>
                      <td>
                        <div className="flex items-center gap-2.5">
                          <ClientAvatar client={c} size={34} />
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-foreground truncate">{c.nom}</p>
                            <p className="text-xs text-muted-foreground truncate">
                              {DB_TO_TYPE[c.type] ?? c.type}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td>
                        {c.telephone ? (
                          <a href={`tel:${c.telephone}`} className="text-sm hover:text-primary transition-colors">{c.telephone}</a>
                        ) : <span className="text-muted-foreground">—</span>}
                      </td>
                      <td className="text-muted-foreground text-sm">{c.email || "—"}</td>
                      <td>
                        <span className={c.statut === "CLIENT" ? "badge-success" : "badge-info"}>
                          {DB_TO_STATUT[c.statut] ?? c.statut}
                        </span>
                      </td>
                      <td className="text-sm text-muted-foreground">{c.ville || "—"}</td>
                      <td>
                        <div className="flex items-center gap-0.5">
                          <button onClick={() => navigate(`/clients/${c.id}`)} title="Fiche client"
                            className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors">
                            <Eye size={14} />
                          </button>
                          <button onClick={() => openEdit(c)} title="Modifier"
                            className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors">
                            <Pencil size={14} />
                          </button>
                          <a href={`tel:${c.telephone}`} title="Appeler"
                            className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-emerald-600 transition-colors">
                            <Phone size={14} />
                          </a>
                          <button onClick={() => navigate(`/vente/devis?clientId=${c.id}`)} title="Créer devis"
                            className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-primary transition-colors">
                            <FileText size={14} />
                          </button>
                          <button
                            onClick={() => { if (confirm(`Supprimer "${c.nom}" ? Cette action est irréversible.`)) deleteMut.mutate(c.id); }}
                            title="Supprimer"
                            className="p-1.5 rounded hover:bg-red-50 text-muted-foreground hover:text-red-500 transition-colors"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}
    </div>
  );
}
