import { useState, useRef } from "react";
import { apiFetch } from "@/lib/api";
import { StatCard } from "@/components/StatCard";
import { Users, Target, TrendingUp, Phone, Building2, Briefcase, User, Pencil, Upload, X } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";

type ClientType = "Société" | "Profession libérale" | "Particulier";

interface Client {
  id: number;
  type: string;
  nom: string;
  contact: string;
  email: string;
  telephone: string;
  ville: string;
  adresse: string;
  statut: string;
  ca: string;
  logo: string;
  ice: string; rc: string; if_fiscal: string; patente: string; cnss: string;
  formeJuridique: string; capitalSocial: string;
  profession: string; ordreNum: string;
  cin: string; dateNaissance: string;
}

const defaultForm = {
  type: "Société" as ClientType,
  nom: "", contact: "", email: "", telephone: "", ville: "", adresse: "", statut: "Prospect", ca: "",
  logo: "",
  ice: "", rc: "", if_fiscal: "", patente: "", cnss: "", formeJuridique: "SARL", capitalSocial: "",
  profession: "", ordreNum: "",
  cin: "", dateNaissance: "",
};

const typeIcon: Record<string, React.ReactNode> = {
  "Société":             <Building2 size={14} />,
  "Profession libérale": <Briefcase size={14} />,
  "Particulier":         <User size={14} />,
};

const typeBadge: Record<string, string> = {
  "Société":             "badge-primary",
  "Profession libérale": "badge-info",
  "Particulier":         "badge-warning",
};

// ─── Avatar client (logo ou initiales) ───────────────────────────────────────

function ClientAvatar({ client, size = 32 }: { client: { nom: string; type: string; logo: string }; size?: number }) {
  if (client.logo) {
    return (
      <img
        src={client.logo}
        alt={client.nom}
        style={{ width: size, height: size }}
        className="rounded-lg object-cover border border-border shrink-0"
      />
    );
  }
  // Initiales avec couleur selon type
  const initials = client.nom.split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase();
  const bg = client.type === "Société" ? "bg-teal-100 text-teal-700" :
             client.type === "Profession libérale" ? "bg-blue-100 text-blue-700" : "bg-amber-100 text-amber-700";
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
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState(defaultForm);
  const queryClient = useQueryClient();

  const { data: clients, isLoading, error } = useQuery<Client[]>({
    queryKey: ["clients"],
    queryFn: async () => {
      const res = await apiFetch("/api/clients");
      if (!res.ok) throw new Error("Erreur réseau");
      return res.json();
    }
  });

  const set = (key: string, value: string) => setForm(f => ({ ...f, [key]: value }));

  const openCreate = () => { setEditingId(null); setForm(defaultForm); setOpen(true); };

  const openEdit = (c: Client) => {
    setEditingId(c.id);
    setForm({
      type: c.type as ClientType, nom: c.nom, contact: c.contact, email: c.email,
      telephone: c.telephone, ville: c.ville, adresse: c.adresse, statut: c.statut, ca: c.ca,
      logo: c.logo || "",
      ice: c.ice, rc: c.rc, if_fiscal: c.if_fiscal, patente: c.patente, cnss: c.cnss,
      formeJuridique: c.formeJuridique || "SARL", capitalSocial: c.capitalSocial,
      profession: c.profession, ordreNum: c.ordreNum,
      cin: c.cin, dateNaissance: c.dateNaissance,
    });
    setOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editingId !== null) {
      await apiFetch(`/api/clients/${editingId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
    } else {
      await apiFetch("/api/clients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
    }
    queryClient.invalidateQueries({ queryKey: ["clients"] });
    setOpen(false);
    setForm(defaultForm);
    setEditingId(null);
  };

  const totalClients = clients?.length ?? 0;
  const prospects = clients?.filter(c => c.statut === "Prospect").length ?? 0;

  return (
    <div>
      <div className="module-header">
        <h1 className="module-title">CRM & Pipeline</h1>
        <button onClick={openCreate} className="px-4 py-2 bg-primary text-primary-foreground text-sm font-medium rounded-lg hover:opacity-90 transition-opacity">
          + Nouveau contact
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard title="Total clients" value={totalClients.toString()} icon={<Users size={20} />} />
        <StatCard title="Prospects" value={prospects.toString()} icon={<Target size={20} />} />
        <StatCard title="Taux conversion" value="32%" change="+5% ce trimestre" changeType="up" icon={<TrendingUp size={20} />} />
        <StatCard title="Appels ce mois" value="89" icon={<Phone size={20} />} />
      </div>

      <div className="bg-card rounded-xl border p-5">
        {isLoading ? (
          <div className="p-4 text-center text-muted-foreground">Chargement des clients...</div>
        ) : error ? (
          <div className="p-4 text-center text-destructive">Erreur lors du chargement des clients.</div>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>Logo</th>
                <th>Type</th>
                <th>Société / Nom</th>
                <th>Contact</th>
                <th>Email</th>
                <th>Ville</th>
                <th>Statut</th>
                <th>CA annuel</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {clients?.map(c => (
                <tr key={c.id}>
                  <td>
                    <ClientAvatar client={c} size={36} />
                  </td>
                  <td>
                    <span className={`flex items-center gap-1 ${typeBadge[c.type] ?? "badge-primary"}`}>
                      {typeIcon[c.type]}
                      {c.type}
                    </span>
                  </td>
                  <td className="font-medium text-foreground">{c.nom}</td>
                  <td>{c.contact}</td>
                  <td className="text-muted-foreground">{c.email}</td>
                  <td>{c.ville}</td>
                  <td><span className={c.statut === "Client" ? "badge-success" : "badge-info"}>{c.statut}</span></td>
                  <td className="font-medium">{c.ca}</td>
                  <td>
                    <button
                      onClick={() => openEdit(c)}
                      className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                      title="Modifier"
                    >
                      <Pencil size={14} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* ─── Modal formulaire ─── */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingId ? "Modifier le contact" : "Nouveau contact"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-5 mt-2">

            {/* Type de client */}
            <div className="space-y-2">
              <Label className="text-sm font-semibold">Type de client *</Label>
              <div className="grid grid-cols-3 gap-2">
                {(["Société", "Profession libérale", "Particulier"] as ClientType[]).map(t => (
                  <button key={t} type="button" onClick={() => set("type", t)}
                    className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg border text-sm font-medium transition-all ${
                      form.type === t ? "bg-primary text-primary-foreground border-primary" : "bg-card text-muted-foreground border-border hover:border-primary/50"
                    }`}
                  >
                    {typeIcon[t]} {t}
                  </button>
                ))}
              </div>
            </div>

            {/* Logo (Société & Profession libérale) */}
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

            {/* Informations communes */}
            <div className="space-y-3">
              <p className="text-xs font-semibold uppercase text-muted-foreground tracking-wider">Informations générales</p>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="nom">{form.type === "Particulier" ? "Nom complet *" : "Raison sociale *"}</Label>
                  <Input id="nom" value={form.nom} onChange={e => set("nom", e.target.value)} required
                    placeholder={form.type === "Particulier" ? "Prénom Nom" : "Nom de la société"} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="contact">{form.type === "Particulier" ? "Réf. interne" : "Contact principal"}</Label>
                  <Input id="contact" value={form.contact} onChange={e => set("contact", e.target.value)} placeholder="Nom du contact" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="email">Email</Label>
                  <Input id="email" type="email" value={form.email} onChange={e => set("email", e.target.value)} placeholder="contact@exemple.ma" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="telephone">Téléphone</Label>
                  <Input id="telephone" value={form.telephone} onChange={e => set("telephone", e.target.value)} placeholder="+212 6XX XXX XXX" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="ville">Ville</Label>
                  <Input id="ville" value={form.ville} onChange={e => set("ville", e.target.value)} placeholder="Casablanca" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ca">CA annuel (MAD)</Label>
                  <Input id="ca" value={form.ca} onChange={e => set("ca", e.target.value)} placeholder="ex: 500 000 MAD" />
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

            {/* ── Société ── */}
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

            {/* ── Profession libérale ── */}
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
                          {["Médecin", "Avocat", "Architecte", "Expert-comptable", "Notaire", "Ingénieur conseil", "Consultant", "Autre"].map(p => <SelectItem key={p} value={p}>{p}</SelectItem>)}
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

            {/* ── Particulier ── */}
            {form.type === "Particulier" && (
              <>
                <Separator />
                <div className="space-y-3">
                  <p className="text-xs font-semibold uppercase text-muted-foreground tracking-wider">Informations personnelles — Particulier</p>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="cin">CIN <span className="text-muted-foreground font-normal text-xs">(Carte Nationale d'Identité)</span></Label>
                      <Input id="cin" value={form.cin} onChange={e => set("cin", e.target.value)} placeholder="ex: AB123456" />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="dateNaissance">Date de naissance</Label>
                      <Input id="dateNaissance" type="date" value={form.dateNaissance} onChange={e => set("dateNaissance", e.target.value)} />
                    </div>
                  </div>
                </div>
              </>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Annuler</Button>
              <Button type="submit">{editingId ? "Enregistrer les modifications" : "Créer le contact"}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
