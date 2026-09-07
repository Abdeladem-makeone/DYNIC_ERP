import { useState, useEffect, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import {
  Building2, Percent, Users, Plug, FileText, Shield,
  Upload, Plus, Trash2, CheckCircle, Mail, MessageSquare, Code,
  Loader2, Download, RotateCcw, AlertTriangle, DatabaseBackup, KeyRound,
} from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input }     from "@/components/ui/input";
import { Label }     from "@/components/ui/label";
import { Button }    from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch }    from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { Textarea }  from "@/components/ui/textarea";
import { toast }     from "@/components/ui/sonner";
import { apiGet, apiPost, apiPut, apiDelete, apiFetch } from "@/lib/api";
import { compressImage } from "@/lib/image";

// ─── Types ────────────────────────────────────────────────────────────────────

interface Company {
  id?: string;
  nom: string; ice: string; if_fiscal: string; rc: string; patente: string; cnss: string;
  adresse: string; telephone: string; email: string; site: string; logoUrl: string | null;
  devise: string; formatMontant: string;
  tauxTva: { label: string; value: string; actif: boolean }[];
  mentionsDevis: string; mentionsFacture: string;
  smtpHost: string; smtpPort: string; smtpUser: string; smtpPass: string; smtpActif: boolean;
  whatsappActif: boolean; whatsappPhoneId: string; whatsappTokenDefini?: boolean;
}

interface UserRow {
  id: string; email: string; nom: string; prenom?: string; isActive: boolean;
  role: { id: string; nom: string };
}

interface RoleRow { id: string; nom: string; }

// ─── Nav sections ─────────────────────────────────────────────────────────────

const SECTIONS = [
  { id: "entreprise",   label: "Entreprise",      icon: Building2 },
  { id: "fiscalite",    label: "Fiscalité",        icon: Percent },
  { id: "utilisateurs", label: "Utilisateurs",    icon: Users },
  { id: "integrations", label: "Intégrations",    icon: Plug },
  { id: "documents",    label: "Documents",       icon: FileText },
  { id: "sauvegarde",   label: "Sauvegarde",      icon: DatabaseBackup },
];

function SectionHeader({ title, description }: { title: string; description: string }) {
  return (
    <div className="mb-6">
      <h2 className="text-base font-semibold text-foreground">{title}</h2>
      <p className="text-sm text-muted-foreground mt-0.5">{description}</p>
      <Separator className="mt-4" />
    </div>
  );
}

// ─── 1. Entreprise ────────────────────────────────────────────────────────────

function SectionEntreprise() {
  const qc = useQueryClient();
  const logoRef = useRef<HTMLInputElement>(null);

  const { data: company, isLoading } = useQuery<Company>({
    queryKey: ["company"],
    queryFn:  () => apiGet("/api/company"),
  });

  const [form, setForm] = useState<Partial<Company>>({});
  const [uploading, setUploading] = useState(false);

  useEffect(() => { if (company) setForm(company); }, [company]);

  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  const handleLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // permet de re-sélectionner le même fichier
    if (!file) return;
    if (file.size > 12 * 1024 * 1024) { toast.error("Fichier trop volumineux (max 12 Mo)"); return; }
    setUploading(true);
    try {
      const data = await compressImage(file, { maxDim: 512, quality: 0.9 });
      const res  = await apiPost<{ url: string }>("/api/upload/logo", { data });
      setForm(f => ({ ...f, logoUrl: res.url }));
      toast.success("Logo chargé — pensez à enregistrer");
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setUploading(false);
    }
  };

  const mut = useMutation({
    mutationFn: (data: Partial<Company>) => apiPut<Company>("/api/company", data),
    onSuccess:  () => { toast.success("Informations entreprise enregistrées"); qc.invalidateQueries({ queryKey: ["company"] }); },
    onError:    (e: Error) => toast.error(e.message),
  });

  if (isLoading) return <div className="h-40 flex items-center justify-center"><Loader2 className="animate-spin text-muted-foreground" /></div>;

  return (
    <div className="space-y-5">
      <SectionHeader title="Entreprise" description="Informations légales et coordonnées affichées sur vos documents." />

      {/* Logo */}
      <div className="flex items-center gap-4">
        <div className="w-16 h-16 rounded-xl border-2 border-dashed border-border flex items-center justify-center bg-muted/30 overflow-hidden">
          {form.logoUrl
            ? <img src={form.logoUrl} alt="logo" className="w-full h-full object-contain p-1" />
            : <Building2 size={22} className="text-muted-foreground" />
          }
        </div>
        <div>
          <label className="cursor-pointer">
            <span className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline">
              {uploading ? <Loader2 size={13} className="animate-spin" /> : <Upload size={13} />}
              {uploading ? "Chargement…" : "Importer le logo"}
            </span>
            <input ref={logoRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={handleLogo} disabled={uploading} />
          </label>
          <p className="text-xs text-muted-foreground mt-0.5">PNG, JPG ou WebP · redimensionné automatiquement</p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="sm:col-span-2 space-y-1.5">
          <Label>Raison sociale *</Label>
          <Input value={form.nom ?? ""} onChange={e => set("nom", e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label>ICE</Label>
          <Input value={form.ice ?? ""} onChange={e => set("ice", e.target.value)} maxLength={15} />
        </div>
        <div className="space-y-1.5">
          <Label>Identifiant fiscal (IF)</Label>
          <Input value={form.if_fiscal ?? ""} onChange={e => set("if_fiscal", e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label>RC</Label>
          <Input value={form.rc ?? ""} onChange={e => set("rc", e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label>Patente</Label>
          <Input value={form.patente ?? ""} onChange={e => set("patente", e.target.value)} />
        </div>
        <div className="sm:col-span-2 space-y-1.5">
          <Label>Adresse</Label>
          <Textarea value={form.adresse ?? ""} onChange={e => set("adresse", e.target.value)} rows={2} />
        </div>
        <div className="space-y-1.5">
          <Label>Téléphone</Label>
          <Input value={form.telephone ?? ""} onChange={e => set("telephone", e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label>Email</Label>
          <Input type="email" value={form.email ?? ""} onChange={e => set("email", e.target.value)} />
        </div>
        <div className="sm:col-span-2 space-y-1.5">
          <Label>Site web</Label>
          <Input value={form.site ?? ""} onChange={e => set("site", e.target.value)} placeholder="https://www.monentreprise.ma" />
        </div>
      </div>

      <div className="flex justify-end">
        <Button size="sm" disabled={mut.isPending} onClick={() => mut.mutate(form)} className="gap-1.5">
          {mut.isPending ? <Loader2 size={13} className="animate-spin" /> : <CheckCircle size={13} />}
          Enregistrer
        </Button>
      </div>
    </div>
  );
}

// ─── 2. Fiscalité ─────────────────────────────────────────────────────────────

function SectionFiscalite() {
  const qc = useQueryClient();
  const { data: company, isLoading } = useQuery<Company>({ queryKey: ["company"], queryFn: () => apiGet("/api/company") });

  const [taux,   setTaux]   = useState<{ label: string; value: string; actif: boolean }[]>([]);
  const [devise, setDevise] = useState("MAD");
  const [format, setFormat] = useState("fr-MA");

  useEffect(() => {
    if (!company) return;
    setTaux(company.tauxTva ?? []);
    setDevise(company.devise ?? "MAD");
    setFormat(company.formatMontant ?? "fr-MA");
  }, [company]);

  const mut = useMutation({
    mutationFn: () => apiPut("/api/company", { devise, formatMontant: format, tauxTva: taux }),
    onSuccess:  () => { toast.success("Paramètres fiscaux enregistrés"); qc.invalidateQueries({ queryKey: ["company"] }); },
    onError:    (e: Error) => toast.error(e.message),
  });

  if (isLoading) return <div className="h-40 flex items-center justify-center"><Loader2 className="animate-spin text-muted-foreground" /></div>;

  return (
    <div className="space-y-5">
      <SectionHeader title="Fiscalité" description="Paramètres fiscaux conformes à la législation marocaine." />

      <div>
        <p className="text-sm font-medium text-foreground mb-3">Taux de TVA</p>
        <div className="space-y-2">
          {taux.map((t, i) => (
            <div key={i} className="flex items-center gap-3 p-3 rounded-lg border bg-muted/20">
              <div className="flex-1 flex items-center gap-3">
                <span className="text-lg font-bold text-foreground w-10 text-right">{t.value}%</span>
                <span className="text-sm text-muted-foreground">{t.label}</span>
              </div>
              <Switch
                checked={t.actif}
                onCheckedChange={v => setTaux(arr => arr.map((x, j) => j === i ? { ...x, actif: v } : x))}
              />
            </div>
          ))}
        </div>
      </div>

      <Separator />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label>Devise</Label>
          <Select value={devise} onValueChange={setDevise}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="MAD">MAD — Dirham marocain</SelectItem>
              <SelectItem value="EUR">EUR — Euro</SelectItem>
              <SelectItem value="USD">USD — Dollar américain</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label>Format des montants</Label>
          <Select value={format} onValueChange={setFormat}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="fr-MA">1 234 567,00 MAD</SelectItem>
              <SelectItem value="en-US">1,234,567.00 MAD</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="flex justify-end">
        <Button size="sm" disabled={mut.isPending} onClick={() => mut.mutate()} className="gap-1.5">
          {mut.isPending ? <Loader2 size={13} className="animate-spin" /> : <CheckCircle size={13} />}
          Enregistrer
        </Button>
      </div>
    </div>
  );
}

// ─── 3. Utilisateurs ─────────────────────────────────────────────────────────

function SectionUtilisateurs() {
  const qc = useQueryClient();

  const { data: users = [], isLoading }   = useQuery<UserRow[]>({ queryKey: ["users"], queryFn: () => apiGet("/api/users") });
  const { data: roles = [] }              = useQuery<RoleRow[]>({ queryKey: ["roles"],  queryFn: () => apiGet("/api/auth/roles") });

  const [adding, setAdding] = useState(false);
  const [form, setForm]     = useState({ nom: "", email: "", roleId: "", password: "" });
  const [pwdTarget, setPwdTarget] = useState<UserRow | null>(null);
  const [newPwd, setNewPwd] = useState("");

  const resetPwdMut = useMutation({
    mutationFn: ({ id, password }: { id: string; password: string }) =>
      apiPut(`/api/users/${id}`, { password }),
    onSuccess: () => {
      toast.success("Mot de passe réinitialisé — l'utilisateur devra se reconnecter.");
      setPwdTarget(null); setNewPwd("");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const addMut = useMutation({
    mutationFn: (data: typeof form) => apiPost<UserRow>("/api/users", data),
    onSuccess:  () => {
      toast.success(`Utilisateur "${form.nom}" ajouté`);
      setForm({ nom: "", email: "", roleId: "", password: "" });
      setAdding(false);
      qc.invalidateQueries({ queryKey: ["users"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const toggleMut = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      apiPut<UserRow>(`/api/users/${id}`, { isActive }),
    onSuccess: (_, { isActive }) => {
      toast.success(isActive ? "Compte activé" : "Compte désactivé");
      qc.invalidateQueries({ queryKey: ["users"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => apiDelete(`/api/users/${id}`),
    onSuccess: () => { toast.success("Utilisateur désactivé"); qc.invalidateQueries({ queryKey: ["users"] }); },
    onError:   (e: Error) => toast.error(e.message),
  });

  if (isLoading) return <div className="h-40 flex items-center justify-center"><Loader2 className="animate-spin text-muted-foreground" /></div>;

  return (
    <div className="space-y-5">
      <SectionHeader title="Utilisateurs" description="Gérez les comptes et rôles de votre équipe." />

      <div className="space-y-2">
        {users.map(u => (
          <div key={u.id} className="flex items-center gap-3 p-3 rounded-lg border">
            <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center text-primary text-xs font-bold shrink-0">
              {u.nom[0]?.toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-foreground truncate">{u.prenom ? `${u.prenom} ${u.nom}` : u.nom}</p>
              <p className="text-xs text-muted-foreground truncate">{u.email}</p>
            </div>
            <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-primary/10 text-primary">
              {u.role.nom}
            </span>
            <Switch
              checked={u.isActive}
              onCheckedChange={v => toggleMut.mutate({ id: u.id, isActive: v })}
              disabled={toggleMut.isPending}
            />
            <button
              onClick={() => { setPwdTarget(u); setNewPwd(""); }}
              title="Réinitialiser le mot de passe"
              className="p-1 text-muted-foreground hover:text-primary transition-colors"
            >
              <KeyRound size={14} />
            </button>
            <button
              onClick={() => deleteMut.mutate(u.id)}
              disabled={deleteMut.isPending}
              className="p-1 text-muted-foreground hover:text-red-500 transition-colors disabled:opacity-40"
            >
              <Trash2 size={14} />
            </button>
          </div>
        ))}
      </div>

      {adding ? (
        <form
          onSubmit={e => { e.preventDefault(); if (!form.roleId) { toast.error("Sélectionnez un rôle"); return; } addMut.mutate(form); }}
          className="border rounded-lg p-4 space-y-3 bg-muted/20"
        >
          <p className="text-sm font-medium">Nouvel utilisateur</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>Nom *</Label>
              <Input placeholder="Prénom Nom" value={form.nom} onChange={e => setForm(f => ({ ...f, nom: e.target.value }))} required autoFocus />
            </div>
            <div className="space-y-1">
              <Label>Email *</Label>
              <Input type="email" placeholder="email@entreprise.ma" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} required />
            </div>
            <div className="space-y-1">
              <Label>Mot de passe temporaire *</Label>
              <Input type="password" placeholder="12 car. min., une lettre + un chiffre" value={form.password} onChange={e => setForm(f => ({ ...f, password: e.target.value }))} required minLength={12} />
            </div>
            <div className="space-y-1">
              <Label>Rôle *</Label>
              <Select value={form.roleId} onValueChange={v => setForm(f => ({ ...f, roleId: v }))}>
                <SelectTrigger><SelectValue placeholder="Choisir un rôle" /></SelectTrigger>
                <SelectContent>
                  {roles.map(r => <SelectItem key={r.id} value={r.id}>{r.nom}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="flex gap-2 justify-end">
            <Button type="button" size="sm" variant="outline" onClick={() => setAdding(false)}>Annuler</Button>
            <Button type="submit" size="sm" disabled={addMut.isPending} className="gap-1.5">
              {addMut.isPending ? <Loader2 size={13} className="animate-spin" /> : null}
              Ajouter
            </Button>
          </div>
        </form>
      ) : (
        <Button size="sm" variant="outline" className="gap-1.5" onClick={() => setAdding(true)}>
          <Plus size={14} /> Ajouter un utilisateur
        </Button>
      )}

      <Dialog open={!!pwdTarget} onOpenChange={o => { if (!o) { setPwdTarget(null); setNewPwd(""); } }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><KeyRound size={16} /> Réinitialiser le mot de passe</DialogTitle>
          </DialogHeader>
          {pwdTarget && (
            <form
              onSubmit={e => { e.preventDefault(); resetPwdMut.mutate({ id: pwdTarget.id, password: newPwd }); }}
              className="space-y-3"
            >
              <p className="text-sm text-muted-foreground">
                Nouveau mot de passe pour <strong>{pwdTarget.email}</strong>. Ses sessions actives seront fermées.
              </p>
              <Input type="password" autoFocus value={newPwd} onChange={e => setNewPwd(e.target.value)}
                placeholder="12 caractères min., une lettre + un chiffre" minLength={12} required />
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => { setPwdTarget(null); setNewPwd(""); }}>Annuler</Button>
                <Button type="submit" size="sm" disabled={resetPwdMut.isPending} className="gap-1.5">
                  {resetPwdMut.isPending ? <Loader2 size={13} className="animate-spin" /> : null}
                  Réinitialiser
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ─── 4. Intégrations ─────────────────────────────────────────────────────────

function SectionIntegrations() {
  const qc = useQueryClient();
  const { data: company, isLoading } = useQuery<Company>({ queryKey: ["company"], queryFn: () => apiGet("/api/company") });

  const [smtp, setSmtp] = useState({ host: "", port: "587", user: "", pass: "", actif: false });
  const [wa, setWa] = useState({ actif: false, phoneId: "", token: "" });

  useEffect(() => {
    if (!company) return;
    setSmtp({
      host:  company.smtpHost ?? "",
      port:  company.smtpPort ?? "587",
      user:  company.smtpUser ?? "",
      pass:  "",        // never pre-fill password from API
      actif: company.smtpActif ?? false,
    });
    setWa({ actif: company.whatsappActif ?? false, phoneId: company.whatsappPhoneId ?? "", token: "" });
  }, [company]);

  const mut = useMutation({
    mutationFn: () => apiPut("/api/company", {
      smtpHost: smtp.host, smtpPort: smtp.port,
      smtpUser: smtp.user,
      ...(smtp.pass ? { smtpPass: smtp.pass } : {}),
      smtpActif: smtp.actif,
      whatsappActif: wa.actif,
      whatsappPhoneId: wa.phoneId,
      ...(wa.token ? { whatsappToken: wa.token } : {}),
    }),
    onSuccess: () => { toast.success("Configuration enregistrée"); qc.invalidateQueries({ queryKey: ["company"] }); },
    onError:   (e: Error) => toast.error(e.message),
  });

  if (isLoading) return <div className="h-40 flex items-center justify-center"><Loader2 className="animate-spin text-muted-foreground" /></div>;

  return (
    <div className="space-y-6">
      <SectionHeader title="Intégrations" description="Connectez DYNIC ERP à vos outils externes." />

      {/* Email SMTP */}
      <div className="border rounded-xl p-4 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-blue-500/10 flex items-center justify-center">
              <Mail size={15} className="text-blue-500" />
            </div>
            <div>
              <p className="text-sm font-medium">Email (SMTP)</p>
              <p className="text-xs text-muted-foreground">Envoi des devis, factures et alertes</p>
            </div>
          </div>
          <Switch checked={smtp.actif} onCheckedChange={v => setSmtp(s => ({ ...s, actif: v }))} />
        </div>
        {smtp.actif && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            <div className="space-y-1"><Label>Serveur SMTP</Label><Input placeholder="smtp.gmail.com" value={smtp.host} onChange={e => setSmtp(s => ({ ...s, host: e.target.value }))} /></div>
            <div className="space-y-1"><Label>Port</Label><Input placeholder="587" value={smtp.port} onChange={e => setSmtp(s => ({ ...s, port: e.target.value }))} /></div>
            <div className="space-y-1"><Label>Utilisateur</Label><Input placeholder="no-reply@dynic.ma" value={smtp.user} onChange={e => setSmtp(s => ({ ...s, user: e.target.value }))} /></div>
            <div className="space-y-1"><Label>Mot de passe</Label><Input type="password" placeholder="••••••••" value={smtp.pass} onChange={e => setSmtp(s => ({ ...s, pass: e.target.value }))} /></div>
            <div className="sm:col-span-2 flex justify-end gap-2">
              <Button size="sm" onClick={() => mut.mutate()} disabled={mut.isPending} className="gap-1.5">
                {mut.isPending ? <Loader2 size={13} className="animate-spin" /> : <CheckCircle size={13} />}
                Enregistrer
              </Button>
            </div>
          </div>
        )}
        {!smtp.actif && smtp.actif !== undefined && (
          <div className="flex justify-end pt-1">
            <Button size="sm" variant="outline" disabled={mut.isPending} onClick={() => mut.mutate()} className="gap-1.5">
              {mut.isPending ? <Loader2 size={13} className="animate-spin" /> : null}
              Enregistrer
            </Button>
          </div>
        )}
      </div>

      {/* WhatsApp — Meta Cloud API */}
      <div className="border rounded-xl p-4 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 flex items-center justify-center">
              <MessageSquare size={15} className="text-emerald-500" />
            </div>
            <div>
              <p className="text-sm font-medium">WhatsApp Business (API Cloud)</p>
              <p className="text-xs text-muted-foreground">Envoi des devis / factures et relances par WhatsApp</p>
            </div>
          </div>
          <Switch checked={wa.actif} onCheckedChange={v => setWa(s => ({ ...s, actif: v }))} />
        </div>
        {wa.actif && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            <div className="space-y-1">
              <Label>Phone Number ID</Label>
              <Input placeholder="1234567890" value={wa.phoneId} onChange={e => setWa(s => ({ ...s, phoneId: e.target.value }))} />
            </div>
            <div className="space-y-1">
              <Label>Token permanent {company?.whatsappTokenDefini && <span className="text-xs text-muted-foreground">(défini — laisser vide pour conserver)</span>}</Label>
              <Input type="password" placeholder="EAAG…" value={wa.token} onChange={e => setWa(s => ({ ...s, token: e.target.value }))} />
            </div>
            <p className="sm:col-span-2 text-xs text-muted-foreground">
              Depuis Meta for Developers → WhatsApp → API Setup : « Phone number ID » et un token permanent (System User).
              Sans configuration, le bouton WhatsApp ouvre un lien <code>wa.me</code> pré-rempli.
            </p>
          </div>
        )}
        <div className="flex justify-end pt-1">
          <Button size="sm" variant={wa.actif ? "default" : "outline"} disabled={mut.isPending}
            onClick={() => mut.mutate()} className="gap-1.5">
            {mut.isPending ? <Loader2 size={13} className="animate-spin" /> : <CheckCircle size={13} />}
            Enregistrer
          </Button>
        </div>
      </div>

      {/* API Key info */}
      <div className="border rounded-xl p-4 space-y-3">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-slate-500/10 flex items-center justify-center">
            <Code size={15} className="text-slate-500" />
          </div>
          <div>
            <p className="text-sm font-medium">API REST</p>
            <p className="text-xs text-muted-foreground">Authentifiez-vous via JWT — utilisez POST /api/auth/login</p>
          </div>
        </div>
        <p className="text-xs text-muted-foreground bg-muted/30 rounded-lg px-3 py-2 font-mono">
          POST /api/auth/login → {"{ accessToken }"} → Authorization: Bearer &lt;token&gt;
        </p>
      </div>
    </div>
  );
}

// ─── 5. Documents ─────────────────────────────────────────────────────────────

function SectionDocuments() {
  const qc = useQueryClient();
  const { data: company, isLoading } = useQuery<Company>({ queryKey: ["company"], queryFn: () => apiGet("/api/company") });

  const [mentionsDevis,   setMentionsDevis]   = useState("");
  const [mentionsFacture, setMentionsFacture] = useState("");
  const [modalitesPaiement, setModalitesPaiement] = useState("");

  useEffect(() => {
    if (!company) return;
    setMentionsDevis(company.mentionsDevis   ?? "");
    setMentionsFacture(company.mentionsFacture ?? "");
    setModalitesPaiement((company as { modalitesPaiement?: string }).modalitesPaiement ?? "");
  }, [company]);

  const mut = useMutation({
    mutationFn: () => apiPut("/api/company", { mentionsDevis, mentionsFacture, modalitesPaiement }),
    onSuccess:  () => { toast.success("Mentions légales enregistrées"); qc.invalidateQueries({ queryKey: ["company"] }); },
    onError:    (e: Error) => toast.error(e.message),
  });

  if (isLoading) return <div className="h-40 flex items-center justify-center"><Loader2 className="animate-spin text-muted-foreground" /></div>;

  return (
    <div className="space-y-5">
      <SectionHeader title="Documents" description="Mentions légales affichées sur vos devis et factures." />

      <div className="space-y-3">
        <p className="text-sm font-medium text-foreground">Mentions légales & conditions</p>
        <div className="space-y-1.5">
          <Label>Mentions devis</Label>
          <Textarea value={mentionsDevis} onChange={e => setMentionsDevis(e.target.value)} rows={3} placeholder="Ce devis est valable 30 jours à compter de sa date d'émission." />
        </div>
        <div className="space-y-1.5">
          <Label>Mentions facture</Label>
          <Textarea value={mentionsFacture} onChange={e => setMentionsFacture(e.target.value)} rows={3} placeholder="Tout retard de paiement entraîne des pénalités conformément à la loi." />
        </div>
        <div className="space-y-1.5">
          <Label>Modalités de paiement (gabarit devis)</Label>
          <Textarea value={modalitesPaiement} onChange={e => setModalitesPaiement(e.target.value)} rows={2}
            placeholder="50 % à la commande, 50 % à la livraison." />
          <p className="text-xs text-muted-foreground">Pré-remplit le champ « Modalités de paiement » de chaque nouveau devis (modifiable et masquable par devis).</p>
        </div>
      </div>

      <div className="flex justify-end">
        <Button size="sm" disabled={mut.isPending} onClick={() => mut.mutate()} className="gap-1.5">
          {mut.isPending ? <Loader2 size={13} className="animate-spin" /> : <CheckCircle size={13} />}
          Enregistrer
        </Button>
      </div>
    </div>
  );
}

// ─── 6. Sauvegarde & Restauration ─────────────────────────────────────────────

function SectionSauvegarde() {
  const navigate  = useNavigate();
  const importRef = useRef<HTMLInputElement>(null);

  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [resetting, setResetting] = useState(false);

  // Import confirm
  const [confirmImport, setConfirmImport] = useState<File | null>(null);

  // Reset — multi-étapes
  const [resetStep,   setResetStep]   = useState<0 | 1 | 2>(0); // 0=idle 1=popup 2=saisie
  const [resetWord,   setResetWord]   = useState("");
  const [countdown,   setCountdown]   = useState(3);
  const countdownRef  = useRef<ReturnType<typeof setInterval> | null>(null);

  // Lance le countdown quand on passe à l'étape 2
  useEffect(() => {
    if (resetStep !== 2) { setCountdown(3); return; }
    setCountdown(3);
    countdownRef.current = setInterval(() => {
      setCountdown(c => {
        if (c <= 1) { clearInterval(countdownRef.current!); return 0; }
        return c - 1;
      });
    }, 1000);
    return () => { if (countdownRef.current) clearInterval(countdownRef.current); };
  }, [resetStep]);

  const cancelReset = () => { setResetStep(0); setResetWord(""); };

  // ── Export ──────────────────────────────────────────────────────────────────
  const handleExport = async () => {
    setExporting(true);
    try {
      const token = sessionStorage.getItem("accessToken") ?? "";
      const res = await fetch("/api/backup/export", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error("Erreur lors de l'export");

      const blob     = await res.blob();
      const cd       = res.headers.get("Content-Disposition") ?? "";
      const match    = cd.match(/filename="([^"]+)"/);
      const filename = match?.[1] ?? "backup.json";

      const url = URL.createObjectURL(blob);
      const a   = Object.assign(document.createElement("a"), { href: url, download: filename });
      a.click();
      URL.revokeObjectURL(url);
      toast.success(`Sauvegarde exportée : ${filename}`);
    } catch (e: unknown) {
      toast.error((e as Error).message);
    } finally { setExporting(false); }
  };

  // ── Import ────────────────────────────────────────────────────────────────
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.name.endsWith(".json")) { toast.error("Seuls les fichiers .json sont acceptés"); return; }
    setConfirmImport(file);
    e.target.value = "";
  };

  const handleImportConfirm = async () => {
    if (!confirmImport) return;
    setImporting(true);
    setConfirmImport(null);
    try {
      const text = await confirmImport.text();
      const data = JSON.parse(text);
      const res  = await apiFetch("/api/backup/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body:   JSON.stringify(data),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error ?? "Erreur lors de la restauration");
      }
      toast.success("Données restaurées avec succès. Rechargement...");
      setTimeout(() => window.location.reload(), 1500);
    } catch (e: unknown) {
      toast.error((e as Error).message);
    } finally { setImporting(false); }
  };

  // ── Reset ────────────────────────────────────────────────────────────────
  const handleReset = async () => {
    if (resetWord !== "RESET") {
      toast.error("Tapez exactement : RESET");
      return;
    }
    setResetting(true);
    cancelReset();
    try {
      const res = await apiFetch("/api/backup/reset", {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ confirm: "RESET" }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error ?? "Erreur lors de la réinitialisation");
      }
      toast.success("Application réinitialisée avec succès !");
      sessionStorage.removeItem("accessToken");
      setTimeout(() => navigate("/setup"), 1800);
    } catch (e: unknown) {
      toast.error((e as Error).message);
    } finally { setResetting(false); }
  };

  const resetOk = resetWord === "RESET" && countdown === 0;

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Sauvegarde & Restauration"
        description="Exportez vos données, restaurez une sauvegarde ou réinitialisez l'application."
      />

      {/* ── Export ── */}
      <div className="border rounded-xl p-5 space-y-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-emerald-500/10 flex items-center justify-center shrink-0">
            <Download size={16} className="text-emerald-500" />
          </div>
          <div>
            <p className="text-sm font-semibold">Exporter une sauvegarde</p>
            <p className="text-xs text-muted-foreground">
              Fichier <code className="text-xs font-mono">backup-YYYY-MM-DD-HHMM.json</code> — données métier uniquement.
              Les comptes, mots de passe et secrets d'intégration ne sont jamais inclus.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5 pl-12">
          {["Clients", "Fournisseurs", "Produits", "Factures", "Projets", "Équipe", "Comptabilité", "Paramètres"].map(t => (
            <span key={t} className="px-2 py-0.5 bg-muted rounded-full text-xs text-muted-foreground">{t}</span>
          ))}
        </div>
        <div className="pl-12">
          <Button size="sm" disabled={exporting} onClick={handleExport}
            className="gap-2 bg-emerald-600 hover:bg-emerald-700 text-white">
            {exporting ? <Loader2 size={13} className="animate-spin" /> : <Download size={13} />}
            {exporting ? "Export en cours…" : "Exporter une sauvegarde"}
          </Button>
        </div>
      </div>

      {/* ── Import ── */}
      <div className="border rounded-xl p-5 space-y-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-blue-500/10 flex items-center justify-center shrink-0">
            <Upload size={16} className="text-blue-500" />
          </div>
          <div>
            <p className="text-sm font-semibold">Importer une sauvegarde</p>
            <p className="text-xs text-muted-foreground">
              Restaure les données métier depuis un fichier backup. Les données actuelles seront <strong>écrasées</strong>.
              Les comptes utilisateurs et mots de passe <strong>ne sont pas touchés</strong>.
            </p>
          </div>
        </div>
        <div className="pl-12">
          <input ref={importRef} type="file" accept=".json" className="hidden" onChange={handleFileChange} />
          <Button size="sm" variant="outline" disabled={importing}
            onClick={() => importRef.current?.click()} className="gap-2">
            {importing ? <Loader2 size={13} className="animate-spin" /> : <Upload size={13} />}
            {importing ? "Restauration en cours…" : "Choisir un fichier backup (.json)"}
          </Button>
        </div>

        {confirmImport && (
          <div className="ml-12 p-4 bg-amber-500/10 border border-amber-500/30 rounded-lg space-y-3">
            <div className="flex items-start gap-2">
              <AlertTriangle size={15} className="text-amber-500 mt-0.5 shrink-0" />
              <div>
                <p className="text-sm font-semibold text-amber-700 dark:text-amber-400">Confirmation requise</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  <strong>{confirmImport.name}</strong> va écraser <strong>les données métier actuelles</strong> (les comptes et mots de passe sont préservés). Action irréversible.
                </p>
              </div>
            </div>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" onClick={() => setConfirmImport(null)}>Annuler</Button>
              <Button size="sm" onClick={handleImportConfirm}
                className="bg-amber-600 hover:bg-amber-700 text-white gap-1.5">
                <Shield size={12} /> Confirmer la restauration
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* ── Reset application ── */}
      <div className="border border-red-500/40 rounded-xl overflow-hidden">
        {/* En-tête danger */}
        <div className="bg-red-500/10 px-5 py-4 flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-red-500/20 flex items-center justify-center shrink-0">
            <RotateCcw size={16} className="text-red-500" />
          </div>
          <div className="flex-1">
            <p className="text-sm font-bold text-red-600 dark:text-red-400">Réinitialiser l'application</p>
            <p className="text-xs text-muted-foreground">
              Supprime <strong>toutes les données</strong> (clients, factures, projets…) et relance l'installation.
            </p>
          </div>
          {resetting && <Loader2 size={16} className="animate-spin text-red-500" />}
        </div>

        <div className="px-5 pb-5 pt-4 space-y-4">

          {/* Étape 0 — bouton initial */}
          {resetStep === 0 && (
            <Button size="sm" variant="outline" disabled={resetting}
              onClick={() => setResetStep(1)}
              className="gap-2 border-red-400 text-red-500 hover:bg-red-500 hover:text-white transition-colors">
              <RotateCcw size={13} />
              Réinitialiser l'application
            </Button>
          )}

          {/* Étape 1 — premier avertissement */}
          {resetStep === 1 && (
            <div className="p-4 bg-red-500/10 border border-red-500/30 rounded-lg space-y-3">
              <div className="flex items-start gap-2">
                <AlertTriangle size={15} className="text-red-500 mt-0.5 shrink-0" />
                <div className="space-y-1">
                  <p className="text-sm font-bold text-red-600 dark:text-red-400">⚠️ Action irréversible</p>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Cette action va supprimer <strong>TOUTES les données</strong> :
                    clients, fournisseurs, factures, devis, projets, équipe, comptabilité, paramètres.
                    <br />La base de données sera entièrement vidée et vous serez redirigé vers l'installation.
                  </p>
                  <p className="text-xs font-semibold text-red-500 mt-1">
                    Faites d'abord un export si vous souhaitez conserver une copie.
                  </p>
                </div>
              </div>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" onClick={cancelReset}>Annuler</Button>
                <Button size="sm" onClick={() => setResetStep(2)}
                  className="bg-red-600 hover:bg-red-700 text-white gap-1.5">
                  <AlertTriangle size={12} /> Je comprends, continuer
                </Button>
              </div>
            </div>
          )}

          {/* Étape 2 — saisie "RESET" + countdown */}
          {resetStep === 2 && (
            <div className="p-4 bg-red-500/10 border-2 border-red-500/50 rounded-lg space-y-4">
              <div className="flex items-start gap-2">
                <AlertTriangle size={15} className="text-red-500 mt-0.5 shrink-0" />
                <div>
                  <p className="text-sm font-bold text-red-600 dark:text-red-400">Confirmation finale</p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Pour confirmer la réinitialisation, tapez exactement{" "}
                    <code className="font-mono font-bold text-red-500 bg-red-500/10 px-1 rounded">RESET</code>{" "}
                    dans le champ ci-dessous.
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <Input
                  value={resetWord}
                  onChange={e => setResetWord(e.target.value.toUpperCase())}
                  placeholder="Tapez RESET"
                  autoFocus
                  className={`font-mono font-bold tracking-widest text-center transition-colors ${
                    resetWord === "RESET"
                      ? "border-red-500 bg-red-500/10 text-red-600 dark:text-red-400"
                      : "border-border"
                  }`}
                />
                {resetWord.length > 0 && resetWord !== "RESET" && (
                  <p className="text-xs text-red-500">
                    ✗ Incorrect ({resetWord}) — tapez exactement : RESET
                  </p>
                )}
              </div>

              <div className="flex items-center justify-between">
                <Button size="sm" variant="outline" onClick={cancelReset}>Annuler</Button>
                <Button
                  size="sm"
                  disabled={!resetOk || resetting}
                  onClick={handleReset}
                  className="bg-red-600 hover:bg-red-700 text-white gap-2 min-w-[180px] disabled:opacity-50"
                >
                  {resetting ? (
                    <><Loader2 size={13} className="animate-spin" /> Réinitialisation…</>
                  ) : countdown > 0 ? (
                    <><Loader2 size={13} className="animate-spin" /> Attendre {countdown}s…</>
                  ) : !resetOk ? (
                    <><AlertTriangle size={13} /> Tapez RESET d'abord</>
                  ) : (
                    <><AlertTriangle size={13} /> Confirmer la réinitialisation</>
                  )}
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Page principale ───────────────────────────────────────────────────────────

export default function ParametresPage() {
  const [activeSection, setActiveSection] = useState("entreprise");

  const SECTION_COMPONENTS: Record<string, React.ReactNode> = {
    entreprise:   <SectionEntreprise />,
    fiscalite:    <SectionFiscalite />,
    utilisateurs: <SectionUtilisateurs />,
    integrations: <SectionIntegrations />,
    documents:    <SectionDocuments />,
    sauvegarde:   <SectionSauvegarde />,
  };

  return (
    <div className="max-w-5xl mx-auto">
      <div className="mb-6">
        <h1 className="text-xl font-bold text-foreground">Paramètres</h1>
        <p className="text-sm text-muted-foreground mt-0.5">Configuration de votre espace DYNIC ERP</p>
      </div>

      <div className="flex gap-6">
        {/* Nav latérale */}
        <aside className="w-48 shrink-0">
          <nav className="space-y-0.5 sticky top-6">
            {SECTIONS.map(s => {
              const active = activeSection === s.id;
              return (
                <button
                  key={s.id}
                  onClick={() => setActiveSection(s.id)}
                  className={`flex items-center gap-2.5 w-full px-3 py-2 rounded-lg text-sm transition-colors ${
                    active ? "bg-primary/10 text-primary font-medium" : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  }`}
                >
                  <s.icon size={14} className={active ? "text-primary" : "text-muted-foreground"} />
                  {s.label}
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Contenu */}
        <div className="flex-1 min-w-0 bg-card border rounded-xl p-6">
          {SECTION_COMPONENTS[activeSection]}
        </div>
      </div>
    </div>
  );
}
