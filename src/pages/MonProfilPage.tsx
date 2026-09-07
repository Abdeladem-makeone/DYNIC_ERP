import { useState, useRef, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  User, Mail, Lock, Bell, Globe, Moon, Sun, Camera, ShieldCheck,
  CheckCircle, Loader2,
} from "lucide-react";
import { Input }     from "@/components/ui/input";
import { Label }     from "@/components/ui/label";
import { Button }    from "@/components/ui/button";
import { Switch }    from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { toast }     from "@/components/ui/sonner";
import { useAuth }   from "@/contexts/AuthContext";
import { apiFetch, apiGet, apiPost, apiPut } from "@/lib/api";
import { compressImage } from "@/lib/image";

// ─── Types ────────────────────────────────────────────────────────────────────

interface Preferences {
  theme:                  string;
  language:               string;
  notificationsEmail:     boolean;
  notificationsPush:      boolean;
  notificationsFactures:  boolean;
  notificationsCommandes: boolean;
  notificationsMessages:  boolean;
}

// ─── Section wrapper ──────────────────────────────────────────────────────────

function Section({ title, icon: Icon, children }: {
  title: string; icon: React.ElementType; children: React.ReactNode;
}) {
  return (
    <div className="bg-card border rounded-xl p-6">
      <div className="flex items-center gap-2 mb-5">
        <div className="w-7 h-7 rounded-lg bg-primary/10 flex items-center justify-center">
          <Icon size={14} className="text-primary" />
        </div>
        <h2 className="text-sm font-semibold text-foreground">{title}</h2>
      </div>
      {children}
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function MonProfilPage() {
  const fileRef = useRef<HTMLInputElement>(null);
  const { user, refreshUser } = useAuth();
  const qc = useQueryClient();

  // ── Profil local state ──────────────────────────────────────────────────────
  const [profil, setProfil] = useState({ nom: "", prenom: "", email: "", photo: "" });
  const [pwd,    setPwd]    = useState({ actuel: "", nouveau: "", confirmer: "" });
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  useEffect(() => {
    if (user) {
      setProfil(p => ({
        ...p,
        nom:    user.nom    ?? "",
        prenom: user.prenom ?? "",
        email:  user.email  ?? "",
        photo:  user.avatar ?? "",
      }));
    }
  }, [user]);

  // ── Preferences query ───────────────────────────────────────────────────────
  const { data: prefs } = useQuery<Preferences>({
    queryKey: ["preferences"],
    queryFn:  () => apiGet("/api/preferences"),
  });

  const [theme,  setTheme]  = useState("light");
  const [langue, setLangue] = useState("fr");
  const [notifs, setNotifs] = useState({
    email: true, push: false, factures: true, commandes: true, messages: true,
  });

  // Sync prefs from API into local state once loaded
  useEffect(() => {
    if (!prefs) return;
    setTheme(prefs.theme);
    setLangue(prefs.language);
    setNotifs({
      email:     prefs.notificationsEmail,
      push:      prefs.notificationsPush,
      factures:  prefs.notificationsFactures,
      commandes: prefs.notificationsCommandes,
      messages:  prefs.notificationsMessages,
    });
  }, [prefs]);

  // Appliquer le thème au document dès qu'il change
  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  // ── Mutations ───────────────────────────────────────────────────────────────

  const profilMut = useMutation({
    mutationFn: (data: { nom: string; prenom?: string; avatar?: string | null }) =>
      apiFetch("/api/auth/me", {
        method:  "PUT",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify(data),
      }).then(async res => {
        if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "Erreur serveur");
        return res.json();
      }),
    onSuccess: async () => {
      toast.success("Profil enregistré");
      await refreshUser(); // Met à jour le nom et la photo dans la topbar
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const pwdMut = useMutation({
    mutationFn: (data: { passwordActuel: string; passwordNouveau: string }) =>
      apiFetch("/api/auth/me", {
        method:  "PUT",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify(data),
      }).then(async res => {
        if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "Erreur serveur");
        return res.json();
      }),
    onSuccess: () => { toast.success("Mot de passe modifié"); setPwd({ actuel: "", nouveau: "", confirmer: "" }); },
    onError:   (e: Error) => toast.error(e.message),
  });

  const prefsMut = useMutation({
    mutationFn: (data: Partial<Preferences>) => apiPut<Preferences>("/api/preferences", data),
    onSuccess:  () => { toast.success("Préférences enregistrées"); qc.invalidateQueries({ queryKey: ["preferences"] }); },
    onError:    (e: Error) => toast.error(e.message),
  });

  const notifsMut = useMutation({
    mutationFn: (data: Partial<Preferences>) => apiPut<Preferences>("/api/preferences", data),
    onSuccess:  () => { toast.success("Notifications mises à jour"); qc.invalidateQueries({ queryKey: ["preferences"] }); },
    onError:    (e: Error) => toast.error(e.message),
  });

  // ── Handlers ────────────────────────────────────────────────────────────────

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // permet de re-sélectionner le même fichier
    if (!file) return;
    if (file.size > 12 * 1024 * 1024) { toast.error("Fichier trop volumineux (max 12 Mo)"); return; }
    setUploadingPhoto(true);
    try {
      const data = await compressImage(file, { maxDim: 256, quality: 0.85 });
      const res  = await apiPost<{ url: string }>("/api/upload/image", { data });
      setProfil(p => ({ ...p, photo: res.url }));
      profilMut.mutate({
        nom:    profil.nom.trim() || (user?.nom ?? ""),
        prenom: profil.prenom.trim() || undefined,
        avatar: res.url,
      });
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setUploadingPhoto(false);
    }
  };

  const removePhoto = () => {
    setProfil(p => ({ ...p, photo: "" }));
    profilMut.mutate({
      nom:    profil.nom.trim() || (user?.nom ?? ""),
      prenom: profil.prenom.trim() || undefined,
      avatar: null,
    });
  };

  const saveProfil = (e: React.FormEvent) => {
    e.preventDefault();
    if (!profil.nom.trim()) { toast.error("Le nom est requis"); return; }
    profilMut.mutate({
      nom:    profil.nom.trim(),
      prenom: profil.prenom.trim() || undefined,
      avatar: profil.photo || null,
    });
  };

  const savePassword = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pwd.actuel) { toast.error("Le mot de passe actuel est requis"); return; }
    if (!pwd.nouveau) { toast.error("Le nouveau mot de passe est requis"); return; }
    if (pwd.nouveau !== pwd.confirmer) { toast.error("Les mots de passe ne correspondent pas"); return; }
    if (pwd.nouveau.length < 12 || !/[A-Za-zÀ-ÿ]/.test(pwd.nouveau) || !/[0-9]/.test(pwd.nouveau)) {
      toast.error("Mot de passe trop faible : 12 caractères min., avec au moins une lettre et un chiffre.");
      return;
    }
    pwdMut.mutate({ passwordActuel: pwd.actuel, passwordNouveau: pwd.nouveau });
  };

  const savePreferences = () => {
    prefsMut.mutate({ theme, language: langue });
  };

  const saveNotifications = () => {
    notifsMut.mutate({
      notificationsEmail:     notifs.email,
      notificationsPush:      notifs.push,
      notificationsFactures:  notifs.factures,
      notificationsCommandes: notifs.commandes,
      notificationsMessages:  notifs.messages,
    });
  };

  const initials = [profil.prenom?.[0], profil.nom?.[0]].filter(Boolean).join("").toUpperCase() || "U";

  return (
    <div className="max-w-3xl mx-auto space-y-6">

      {/* ── En-tête ── */}
      <div>
        <h1 className="text-xl font-bold text-foreground">Mon profil</h1>
        <p className="text-sm text-muted-foreground mt-0.5">Gérez vos informations personnelles et préférences</p>
      </div>

      {/* ── Informations personnelles ── */}
      <Section title="Informations personnelles" icon={User}>
        <form onSubmit={saveProfil} className="space-y-5">
          {/* Avatar */}
          <div className="flex items-center gap-4">
            <div className="relative">
              <div className="w-16 h-16 rounded-full bg-primary flex items-center justify-center overflow-hidden">
                {uploadingPhoto
                  ? <Loader2 size={20} className="animate-spin text-primary-foreground" />
                  : profil.photo
                    ? <img src={profil.photo} alt="avatar" className="w-full h-full object-cover" />
                    : <span className="text-2xl font-bold text-primary-foreground">{initials}</span>
                }
              </div>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={uploadingPhoto}
                className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-primary border-2 border-background flex items-center justify-center hover:opacity-90 disabled:opacity-50"
              >
                <Camera size={11} className="text-primary-foreground" />
              </button>
              <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={handlePhotoChange} />
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground">
                {[profil.prenom, profil.nom].filter(Boolean).join(" ") || profil.email}
              </p>
              <p className="text-xs text-muted-foreground">{profil.email}</p>
              <div className="flex items-center gap-2 mt-1">
                {user?.role && (
                  <span className="text-[10px] bg-primary/10 text-primary font-medium px-1.5 py-0.5 rounded inline-block">
                    {user.role.nom}
                  </span>
                )}
                {profil.photo && !uploadingPhoto && (
                  <button type="button" onClick={removePhoto}
                    className="text-[11px] text-muted-foreground hover:text-destructive hover:underline">
                    Retirer la photo
                  </button>
                )}
              </div>
            </div>
          </div>

          <Separator />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="prenom" className="flex items-center gap-1.5"><User size={12} />Prénom</Label>
              <Input id="prenom" value={profil.prenom} onChange={e => setProfil(p => ({ ...p, prenom: e.target.value }))} placeholder="Prénom" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="nom" className="flex items-center gap-1.5"><User size={12} />Nom *</Label>
              <Input id="nom" value={profil.nom} onChange={e => setProfil(p => ({ ...p, nom: e.target.value }))} required placeholder="Nom" />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="email" className="flex items-center gap-1.5"><Mail size={12} />Email</Label>
              <Input id="email" type="email" value={profil.email} disabled className="bg-muted/50 cursor-not-allowed" />
              <p className="text-[10px] text-muted-foreground">L'email ne peut pas être modifié</p>
            </div>
          </div>

          <div className="flex justify-end">
            <Button type="submit" size="sm" disabled={profilMut.isPending} className="gap-1.5">
              {profilMut.isPending ? <Loader2 size={13} className="animate-spin" /> : <CheckCircle size={13} />}
              Enregistrer
            </Button>
          </div>
        </form>
      </Section>

      {/* ── Sécurité ── */}
      <Section title="Sécurité" icon={Lock}>
        <form onSubmit={savePassword} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="pwd-actuel">Mot de passe actuel</Label>
            <Input id="pwd-actuel" type="password" placeholder="••••••••" value={pwd.actuel} onChange={e => setPwd(p => ({ ...p, actuel: e.target.value }))} autoComplete="current-password" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="pwd-new">Nouveau mot de passe</Label>
              <Input id="pwd-new" type="password" placeholder="••••••••" value={pwd.nouveau} onChange={e => setPwd(p => ({ ...p, nouveau: e.target.value }))} autoComplete="new-password" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pwd-confirm">Confirmer</Label>
              <Input id="pwd-confirm" type="password" placeholder="••••••••" value={pwd.confirmer} onChange={e => setPwd(p => ({ ...p, confirmer: e.target.value }))} autoComplete="new-password" />
            </div>
          </div>
          {pwd.nouveau && pwd.confirmer && pwd.nouveau !== pwd.confirmer && (
            <p className="text-xs text-red-500">Les mots de passe ne correspondent pas</p>
          )}
          <div className="flex justify-end">
            <Button type="submit" size="sm" variant="outline" disabled={pwdMut.isPending || !pwd.actuel || !pwd.nouveau} className="gap-1.5">
              {pwdMut.isPending ? <Loader2 size={13} className="animate-spin" /> : null}
              Changer le mot de passe
            </Button>
          </div>
        </form>

        <Separator className="my-5" />

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 flex items-center justify-center">
              <ShieldCheck size={15} className="text-emerald-500" />
            </div>
            <div>
              <p className="text-sm font-medium text-foreground">Double authentification</p>
              <p className="text-xs text-muted-foreground">Sécurisez votre compte avec un code SMS</p>
            </div>
          </div>
          <Switch onCheckedChange={v => toast.info(v ? "2FA — bientôt disponible" : "")} />
        </div>
      </Section>

      {/* ── Préférences ── */}
      <Section title="Préférences" icon={Globe}>
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Langue</Label>
              <Select value={langue} onValueChange={setLangue}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="fr">Français</SelectItem>
                  <SelectItem value="ar">العربية</SelectItem>
                  <SelectItem value="en">English</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Thème</Label>
              <div className="flex gap-2">
                {(["light", "dark"] as const).map(t => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTheme(t)}
                    className={`flex-1 flex items-center justify-center gap-2 h-9 rounded-lg border text-sm transition-colors ${
                      theme === t
                        ? "border-primary bg-primary/5 text-primary font-medium"
                        : "border-border hover:bg-muted text-muted-foreground"
                    }`}
                  >
                    {t === "light" ? <><Sun size={14} /> Clair</> : <><Moon size={14} /> Sombre</>}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="flex justify-end">
            <Button size="sm" variant="outline" disabled={prefsMut.isPending} onClick={savePreferences} className="gap-1.5">
              {prefsMut.isPending ? <Loader2 size={13} className="animate-spin" /> : <CheckCircle size={13} />}
              Enregistrer les préférences
            </Button>
          </div>
        </div>
      </Section>

      {/* ── Notifications ── */}
      <Section title="Notifications" icon={Bell}>
        <div className="space-y-4">
          {[
            { key: "email",     label: "Notifications par email",  sub: "Recevoir les alertes sur votre adresse email" },
            { key: "push",      label: "Notifications push",       sub: "Alertes en temps réel dans le navigateur" },
            { key: "factures",  label: "Factures & paiements",     sub: "Factures en retard, paiements reçus" },
            { key: "commandes", label: "Commandes & livraisons",   sub: "Statuts et mises à jour des commandes" },
            { key: "messages",  label: "Nouveaux messages",        sub: "Messages clients et équipe" },
          ].map(item => (
            <div key={item.key} className="flex items-center justify-between py-1">
              <div>
                <p className="text-sm font-medium text-foreground">{item.label}</p>
                <p className="text-xs text-muted-foreground">{item.sub}</p>
              </div>
              <Switch
                checked={notifs[item.key as keyof typeof notifs]}
                onCheckedChange={v => setNotifs(n => ({ ...n, [item.key]: v }))}
              />
            </div>
          ))}
          <div className="flex justify-end pt-1">
            <Button size="sm" disabled={notifsMut.isPending} onClick={saveNotifications} className="gap-1.5">
              {notifsMut.isPending ? <Loader2 size={13} className="animate-spin" /> : <CheckCircle size={13} />}
              Enregistrer
            </Button>
          </div>
        </div>
      </Section>

    </div>
  );
}
