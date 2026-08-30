import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Button }   from "@/components/ui/button";
import { Input }    from "@/components/ui/input";
import { Label }    from "@/components/ui/label";
import { Switch }   from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { apiFetch } from "@/lib/api";
import { COUNTRY_LIST, COUNTRY_CONFIGS, resolveOffset, type CountryConfig } from "@/data/countryConfigs";
import i18n, { SUPPORTED_LANGUAGES } from "@/i18n";
import {
  Settings, Building2, User, Package, CheckCircle2,
  ChevronRight, ChevronLeft, Loader2, Globe, Sparkles,
  BookOpen, Minus, Plus,
} from "lucide-react";

// ─── Types ────────────────────────────────────────────────────────────────────
interface FormData {
  // Étape 1 — Config
  pays: string;
  langue: string;
  fuseau: string;
  fuseauAjust: number;   // ±2h pour Maroc (Ramadan/DST)
  devise: string;
  planComptable: boolean;
  planComptableNom: string | null;
  // Étape 2 — Société
  nomSociete: string;
  adresse: string;
  telephone: string;
  email: string;
  ice: string;
  rc: string;
  if_fiscal: string;
  // Étape 3 — Admin
  adminNom: string;
  adminEmail: string;
  adminPassword: string;
  adminPasswordConfirm: string;
  // Étape 4 — Modules
  modules: {
    comptabilite: boolean;
    sav: boolean;
    fabrication: boolean;
    rh: boolean;
  };
}

const STEPS = [
  { id: 1, label: "steps.config",  icon: Settings },
  { id: 2, label: "steps.company", icon: Building2 },
  { id: 3, label: "steps.admin",   icon: User },
  { id: 4, label: "steps.modules", icon: Package },
  { id: 5, label: "steps.summary", icon: CheckCircle2 },
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

function applyCountryConfig(config: CountryConfig, prev: FormData): FormData {
  return {
    ...prev,
    pays:            config.code,
    langue:          config.langueParDefaut,
    fuseau:          config.fuseau,
    fuseauAjust:     0,
    devise:          config.devise,
    planComptable:   config.planComptable.length > 0,
    planComptableNom: config.planComptableNom,
  };
}

// ─── Component ────────────────────────────────────────────────────────────────
export default function SetupPage() {
  const navigate = useNavigate();
  const { t }    = useTranslation();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [step, setStep]       = useState(1);
  const [loading, setLoading] = useState(false);

  const [form, setForm] = useState<FormData>(() => {
    const ma = COUNTRY_CONFIGS['MA']!;
    return {
      pays: 'MA', langue: 'fr', fuseau: 'Africa/Casablanca', fuseauAjust: 0,
      devise: 'MAD', planComptable: true, planComptableNom: 'CGNC',
      nomSociete: "", adresse: "", telephone: "", email: "", ice: "", rc: "", if_fiscal: "",
      adminNom: "", adminEmail: "", adminPassword: "", adminPasswordConfirm: "",
      modules: { comptabilite: false, sav: false, fabrication: false, rh: false },
    };
    void ma; // MA est la valeur par défaut
  });

  const set = (key: keyof FormData, val: unknown) =>
    setForm(f => ({ ...f, [key]: val }));

  const setModule = (key: keyof FormData["modules"], val: boolean) =>
    setForm(f => ({ ...f, modules: { ...f.modules, [key]: val } }));

  const onCountryChange = (code: string) => {
    const config = COUNTRY_CONFIGS[code];
    if (!config) return;
    setForm(prev => applyCountryConfig(config, prev));
    // Changer la langue de l'interface en temps réel
    i18n.changeLanguage(config.langueParDefaut);
  };

  const currentCountry = COUNTRY_CONFIGS[form.pays];
  const effectiveOffset = currentCountry
    ? resolveOffset(currentCountry.fuseauOffset, form.fuseauAjust)
    : form.fuseauAjust === 0 ? '+1' : `+${1 + form.fuseauAjust}`;

  // ── Validation par étape ─────────────────────────────────────────────────
  const validate = (): string | null => {
    if (step === 3) {
      if (!form.adminNom.trim())   return t("setup.step3.errors.nameRequired");
      if (!form.adminEmail.trim()) return t("setup.step3.errors.emailRequired");
      if (form.adminPassword.length < 8) return t("setup.step3.errors.passwordTooShort");
      if (form.adminPassword !== form.adminPasswordConfirm) return t("setup.step3.errors.passwordMismatch");
    }
    return null;
  };

  const next = () => {
    const err = validate();
    if (err) { toast({ title: t("common.error"), description: err, variant: "destructive" }); return; }
    setStep(s => s + 1);
  };
  const prev = () => setStep(s => s - 1);

  // ── Soumission finale ─────────────────────────────────────────────────────
  const submit = async () => {
    setLoading(true);
    try {
      const planComptableEntries = form.planComptable
        ? (currentCountry?.planComptable ?? [])
        : [];

      const res = await apiFetch("/api/setup/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pays: form.pays,
          langue: form.langue,
          fuseau: form.fuseau,
          fuseauAjust: form.fuseauAjust,
          devise: form.devise,
          planComptable: form.planComptable,
          planComptableNom: form.planComptableNom,
          planComptableEntries,
          nomSociete: form.nomSociete, adresse: form.adresse, telephone: form.telephone,
          email: form.email, ice: form.ice, rc: form.rc, if_fiscal: form.if_fiscal,
          adminEmail: form.adminEmail, adminPassword: form.adminPassword, adminNom: form.adminNom,
          modules: form.modules,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Erreur lors de l'installation");
      }
      qc.setQueryData(["setup-status"], { done: true });
      toast({ title: t("setup.done"), description: t("setup.redirecting") });
      setTimeout(() => navigate("/login", { replace: true }), 1500);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Erreur inconnue";
      toast({ title: t("common.error"), description: msg, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  // ─── Render ───────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 to-slate-800 flex items-center justify-center p-4">
      <div className="w-full max-w-2xl">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-2 bg-primary/20 text-primary px-4 py-2 rounded-full text-sm font-medium mb-4">
            <Settings className="h-4 w-4" />
            {t("setup.installBadge")}
          </div>
          <h1 className="text-3xl font-bold text-white">{t("setup.title")}</h1>
          <p className="text-slate-400 mt-2">{t("setup.subtitle")}</p>
        </div>

        {/* Stepper */}
        <div className="flex items-center justify-center gap-1 mb-8">
          {STEPS.map((s, i) => {
            const Icon = s.icon;
            const active = step === s.id;
            const done   = step > s.id;
            return (
              <div key={s.id} className="flex items-center">
                <div className={`flex flex-col items-center gap-1 ${active ? "text-primary" : done ? "text-emerald-400" : "text-slate-500"}`}>
                  <div className={`w-9 h-9 rounded-full flex items-center justify-center border-2 transition-colors ${
                    active ? "border-primary bg-primary/20" :
                    done   ? "border-emerald-400 bg-emerald-400/20" :
                             "border-slate-600 bg-slate-800"}`}>
                    <Icon className="h-4 w-4" />
                  </div>
                  <span className="text-[10px] hidden sm:block">{t(`setup.${s.label}`)}</span>
                </div>
                {i < STEPS.length - 1 && (
                  <div className={`h-px w-8 mx-1 ${done ? "bg-emerald-400" : "bg-slate-700"}`} />
                )}
              </div>
            );
          })}
        </div>

        {/* Card */}
        <div className="bg-slate-800 border border-slate-700 rounded-2xl p-8 shadow-2xl">

          {/* ─── Étape 1 : Configuration ─── */}
          {step === 1 && (
            <div className="space-y-6">
              <h2 className="text-xl font-semibold text-white">{t("setup.step1.title")}</h2>

              {/* Sélection du pays */}
              <div className="space-y-2">
                <Label className="text-slate-300 flex items-center gap-1.5">
                  <Globe className="h-3.5 w-3.5" />
                  {t("setup.step1.country")}
                </Label>
                <Select value={form.pays} onValueChange={onCountryChange}>
                  <SelectTrigger className="bg-slate-700 border-slate-600 text-white h-11">
                    <SelectValue placeholder={t("setup.step1.countryPlaceholder")} />
                  </SelectTrigger>
                  <SelectContent className="max-h-72">
                    {COUNTRY_LIST.map(c => (
                      <SelectItem key={c.code} value={c.code}>
                        <span className="flex items-center gap-2">
                          <span className="text-base">{c.flag}</span>
                          <span>{c.nom.fr}</span>
                          <span className="text-muted-foreground text-xs">{c.devise}</span>
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Bannière auto-config */}
              {currentCountry && (
                <div className="flex items-start gap-3 bg-primary/10 border border-primary/30 rounded-xl p-4">
                  <Sparkles className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-semibold text-primary mb-1">
                      {t("setup.step1.autoConfigBadge")}
                    </p>
                    <p className="text-xs text-slate-300">
                      {t("setup.step1.autoConfigText", { country: currentCountry.nom.fr })}
                    </p>
                    {currentCountry.planComptableNom && (
                      <p className="text-xs text-emerald-400 mt-1 flex items-center gap-1">
                        <BookOpen className="h-3 w-3" />
                        {t("setup.step1.chartLabel", { name: currentCountry.planComptableNom })}
                        <span className="text-slate-400">
                          ({currentCountry.planComptable.length} comptes)
                        </span>
                      </p>
                    )}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Langue */}
                <div className="space-y-2">
                  <Label className="text-slate-300">{t("setup.step1.language")}</Label>
                  <Select value={form.langue} onValueChange={v => {
                    set("langue", v);
                    i18n.changeLanguage(v);
                  }}>
                    <SelectTrigger className="bg-slate-700 border-slate-600 text-white">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {SUPPORTED_LANGUAGES.map(l => (
                        <SelectItem key={l.code} value={l.code}>
                          <span className="flex items-center gap-2">
                            <span>{l.flag}</span>
                            <span>{l.nativeLabel}</span>
                          </span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Devise */}
                <div className="space-y-2">
                  <Label className="text-slate-300">{t("setup.step1.currency")}</Label>
                  <Select value={form.devise} onValueChange={v => set("devise", v)}>
                    <SelectTrigger className="bg-slate-700 border-slate-600 text-white">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {[
                        { value: "MAD", label: "MAD — Dirham marocain",  flag: "🇲🇦" },
                        { value: "EUR", label: "EUR — Euro",              flag: "🇪🇺" },
                        { value: "USD", label: "USD — Dollar américain",  flag: "🇺🇸" },
                        { value: "GBP", label: "GBP — Livre sterling",    flag: "🇬🇧" },
                        { value: "DZD", label: "DZD — Dinar algérien",    flag: "🇩🇿" },
                        { value: "TND", label: "TND — Dinar tunisien",    flag: "🇹🇳" },
                        { value: "SAR", label: "SAR — Riyal saoudien",    flag: "🇸🇦" },
                        { value: "AED", label: "AED — Dirham EAU",        flag: "🇦🇪" },
                        { value: "CAD", label: "CAD — Dollar canadien",   flag: "🇨🇦" },
                        { value: "CHF", label: "CHF — Franc suisse",      flag: "🇨🇭" },
                      ].map(d => (
                        <SelectItem key={d.value} value={d.value}>
                          <span className="flex items-center gap-2">
                            <span>{d.flag}</span>
                            <span>{d.label}</span>
                          </span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Fuseau horaire — lecture seule + ajustement */}
                <div className="sm:col-span-2 space-y-2">
                  <Label className="text-slate-300">{t("setup.step1.timezone")}</Label>
                  <div className="flex items-center gap-2">
                    <div className="flex-1 h-10 px-3 rounded-lg bg-slate-700/60 border border-slate-600 text-slate-300 text-sm flex items-center">
                      {form.fuseau}
                    </div>
                    {currentCountry?.fuseauAjustable && (
                      <div className="flex items-center gap-1 bg-slate-700 border border-slate-600 rounded-lg px-2 h-10">
                        <button
                          type="button"
                          onClick={() => set("fuseauAjust", Math.max(-2, form.fuseauAjust - 1))}
                          className="p-1 hover:text-primary transition-colors text-slate-400"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-8 text-center text-sm font-mono text-white">
                          {form.fuseauAjust >= 0 ? `+${form.fuseauAjust}` : form.fuseauAjust}
                        </span>
                        <button
                          type="button"
                          onClick={() => set("fuseauAjust", Math.min(2, form.fuseauAjust + 1))}
                          className="p-1 hover:text-primary transition-colors text-slate-400"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                  {currentCountry?.fuseauAjustable && (
                    <p className="text-xs text-slate-500">
                      {t("setup.step1.timezoneAdjustHint")} •{" "}
                      <span className="text-slate-400">
                        {t("setup.step1.timezoneResult", { offset: effectiveOffset })}
                      </span>
                    </p>
                  )}
                </div>

                {/* Plan comptable */}
                <div className="sm:col-span-2">
                  {form.planComptableNom ? (
                    <div className="flex items-center gap-3 bg-emerald-500/10 border border-emerald-500/30 rounded-lg p-3">
                      <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0" />
                      <div className="flex-1 min-w-0">
                        <Label className="text-slate-200 block">
                          {t("setup.step1.chartOfAccounts")}
                        </Label>
                        <p className="text-xs text-emerald-400 mt-0.5">
                          {t("setup.step1.chartLabel", { name: form.planComptableNom })}
                          {" — "}
                          <span className="text-slate-400">
                            {currentCountry?.planComptable.length ?? 0} comptes
                          </span>
                        </p>
                      </div>
                      <Switch
                        checked={form.planComptable}
                        onCheckedChange={v => set("planComptable", v)}
                        className="data-[state=checked]:bg-emerald-500"
                      />
                    </div>
                  ) : (
                    <div className="flex items-center gap-3 bg-slate-700/40 border border-slate-600 rounded-lg p-3">
                      <BookOpen className="h-5 w-5 text-slate-500 shrink-0" />
                      <p className="text-sm text-slate-500">{t("setup.step1.chartNone")}</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ─── Étape 2 : Société ─── */}
          {step === 2 && (
            <div className="space-y-6">
              <h2 className="text-xl font-semibold text-white">{t("setup.step2.title")}</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2 space-y-2">
                  <Label className="text-slate-300">{t("setup.step2.name")} *</Label>
                  <Input value={form.nomSociete} onChange={e => set("nomSociete", e.target.value)}
                    placeholder={t("setup.step2.namePlaceholder")} className="bg-slate-700 border-slate-600 text-white" />
                </div>
                <div className="sm:col-span-2 space-y-2">
                  <Label className="text-slate-300">{t("setup.step2.address")}</Label>
                  <Input value={form.adresse} onChange={e => set("adresse", e.target.value)}
                    placeholder={t("setup.step2.addressPlaceholder")} className="bg-slate-700 border-slate-600 text-white" />
                </div>
                <div className="space-y-2">
                  <Label className="text-slate-300">{t("setup.step2.phone")}</Label>
                  <Input value={form.telephone} onChange={e => set("telephone", e.target.value)}
                    placeholder="+212 6XX XXX XXX" className="bg-slate-700 border-slate-600 text-white" />
                </div>
                <div className="space-y-2">
                  <Label className="text-slate-300">{t("setup.step2.email")}</Label>
                  <Input type="email" value={form.email} onChange={e => set("email", e.target.value)}
                    placeholder="contact@societe.ma" className="bg-slate-700 border-slate-600 text-white" />
                </div>
                <div className="space-y-2">
                  <Label className="text-slate-300">{t("setup.step2.ice")}</Label>
                  <Input value={form.ice} onChange={e => set("ice", e.target.value)}
                    placeholder="000000000000000" className="bg-slate-700 border-slate-600 text-white" />
                </div>
                <div className="space-y-2">
                  <Label className="text-slate-300">{t("setup.step2.rc")}</Label>
                  <Input value={form.rc} onChange={e => set("rc", e.target.value)}
                    placeholder="Registre de commerce" className="bg-slate-700 border-slate-600 text-white" />
                </div>
                <div className="space-y-2">
                  <Label className="text-slate-300">{t("setup.step2.if")}</Label>
                  <Input value={form.if_fiscal} onChange={e => set("if_fiscal", e.target.value)}
                    placeholder="IF fiscal" className="bg-slate-700 border-slate-600 text-white" />
                </div>
              </div>
            </div>
          )}

          {/* ─── Étape 3 : Admin ─── */}
          {step === 3 && (
            <div className="space-y-6">
              <h2 className="text-xl font-semibold text-white">{t("setup.step3.title")}</h2>
              <p className="text-slate-400 text-sm">{t("setup.step3.hint")}</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2 space-y-2">
                  <Label className="text-slate-300">{t("setup.step3.fullName")} *</Label>
                  <Input value={form.adminNom} onChange={e => set("adminNom", e.target.value)}
                    placeholder="Prénom Nom" className="bg-slate-700 border-slate-600 text-white" />
                </div>
                <div className="sm:col-span-2 space-y-2">
                  <Label className="text-slate-300">{t("setup.step3.email")} *</Label>
                  <Input type="email" value={form.adminEmail} onChange={e => set("adminEmail", e.target.value)}
                    placeholder="admin@societe.ma" className="bg-slate-700 border-slate-600 text-white" />
                </div>
                <div className="space-y-2">
                  <Label className="text-slate-300">{t("setup.step3.password")}</Label>
                  <Input type="password" value={form.adminPassword} onChange={e => set("adminPassword", e.target.value)}
                    placeholder="••••••••" className="bg-slate-700 border-slate-600 text-white" />
                </div>
                <div className="space-y-2">
                  <Label className="text-slate-300">{t("setup.step3.confirmPassword")}</Label>
                  <Input type="password" value={form.adminPasswordConfirm} onChange={e => set("adminPasswordConfirm", e.target.value)}
                    placeholder="••••••••" className="bg-slate-700 border-slate-600 text-white" />
                </div>
              </div>
            </div>
          )}

          {/* ─── Étape 4 : Modules ─── */}
          {step === 4 && (
            <div className="space-y-6">
              <h2 className="text-xl font-semibold text-white">{t("setup.step4.title")}</h2>

              <div>
                <p className="text-sm font-medium text-slate-300 mb-3">{t("setup.step4.required")}</p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {(["crm", "produits", "facturation"] as const).map(m => (
                    <div key={m} className="flex items-center gap-3 bg-slate-700/50 rounded-lg p-3 border border-emerald-500/30">
                      <CheckCircle2 className="h-4 w-4 text-emerald-400 flex-shrink-0" />
                      <span className="text-sm text-slate-200">{t(`setup.step4.modules.${m}`)}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-sm font-medium text-slate-300 mb-3">{t("setup.step4.optional")}</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {([
                    { key: "comptabilite" as const, descKey: "comptabiliteDesc" },
                    { key: "sav"          as const, descKey: "savDesc" },
                    { key: "fabrication"  as const, descKey: "fabricationDesc" },
                    { key: "rh"           as const, descKey: "rhDesc" },
                  ]).map(m => (
                    <div key={m.key}
                      className={`flex items-start gap-3 rounded-lg p-3 border transition-colors cursor-pointer
                        ${form.modules[m.key]
                          ? "bg-primary/10 border-primary/40"
                          : "bg-slate-700/50 border-slate-600"
                        }`}
                      onClick={() => setModule(m.key, !form.modules[m.key])}>
                      <Switch checked={form.modules[m.key]} onCheckedChange={v => setModule(m.key, v)}
                        className="data-[state=checked]:bg-primary mt-0.5" />
                      <div>
                        <p className="text-sm font-medium text-slate-200">{t(`setup.step4.modules.${m.key}`)}</p>
                        <p className="text-xs text-slate-400">{t(`setup.step4.modules.${m.descKey}`)}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ─── Étape 5 : Résumé ─── */}
          {step === 5 && (
            <div className="space-y-6">
              <div className="flex items-start gap-3">
                <h2 className="text-xl font-semibold text-white flex-1">{t("setup.step5.title")}</h2>
              </div>

              {/* Bannière pays */}
              {currentCountry && (
                <div className="flex items-center gap-3 bg-primary/10 border border-primary/30 rounded-xl px-4 py-3">
                  <span className="text-2xl">{currentCountry.flag}</span>
                  <p className="text-sm text-slate-200">
                    {t("setup.step5.autoConfigNote", { country: currentCountry.nom.fr })}
                  </p>
                </div>
              )}

              <div className="space-y-4 text-sm">
                <Section title={t("setup.step5.configSection")}>
                  <Row k={t("setup.step5.country")}
                    v={currentCountry ? `${currentCountry.flag} ${currentCountry.nom.fr}` : form.pays} />
                  <Row k={t("setup.step5.language")}
                    v={SUPPORTED_LANGUAGES.find(l => l.code === form.langue)?.nativeLabel ?? form.langue} />
                  <Row k={t("setup.step5.timezone")}
                    v={`${form.fuseau} (UTC${effectiveOffset})`} />
                  <Row k={t("setup.step5.currency")} v={form.devise} />
                  <Row k={t("setup.step5.chartOfAccounts")}
                    v={form.planComptable
                      ? `${form.planComptableNom ?? "—"} (${currentCountry?.planComptable.length ?? 0} comptes)`
                      : t("common.no")} />
                </Section>
                <Section title={t("setup.step5.companySection")}>
                  <Row k={t("setup.step5.companyName")} v={form.nomSociete || "—"} />
                  <Row k={t("setup.step5.companyEmail")} v={form.email || "—"} />
                  <Row k={t("setup.step5.companyICE")} v={form.ice || "—"} />
                </Section>
                <Section title={t("setup.step5.adminSection")}>
                  <Row k={t("setup.step5.adminName")} v={form.adminNom} />
                  <Row k={t("setup.step5.adminEmail")} v={form.adminEmail} />
                </Section>
                <Section title={t("setup.step5.modulesSection")}>
                  <div className="flex flex-wrap gap-2 mt-1">
                    {["Clients", "Produits", "Facturation"].map(m => (
                      <span key={m} className="px-2 py-0.5 bg-emerald-500/20 text-emerald-300 rounded text-xs">{m}</span>
                    ))}
                    {form.modules.comptabilite && <span className="px-2 py-0.5 bg-primary/20 text-primary rounded text-xs">Comptabilité</span>}
                    {form.modules.sav          && <span className="px-2 py-0.5 bg-primary/20 text-primary rounded text-xs">SAV</span>}
                    {form.modules.fabrication  && <span className="px-2 py-0.5 bg-primary/20 text-primary rounded text-xs">Fabrication</span>}
                    {form.modules.rh           && <span className="px-2 py-0.5 bg-primary/20 text-primary rounded text-xs">RH</span>}
                  </div>
                </Section>
              </div>
            </div>
          )}

          {/* ── Navigation ── */}
          <div className="flex justify-between mt-8 pt-6 border-t border-slate-700">
            <Button variant="outline" onClick={prev} disabled={step === 1}
              className="border-slate-600 text-slate-300 hover:bg-slate-700">
              <ChevronLeft className="h-4 w-4 mr-1" /> {t("common.previous")}
            </Button>

            {step < 5 ? (
              <Button onClick={next} className="bg-primary hover:bg-primary/90">
                {t("common.next")} <ChevronRight className="h-4 w-4 ml-1" />
              </Button>
            ) : (
              <Button onClick={submit} disabled={loading} className="bg-emerald-600 hover:bg-emerald-700">
                {loading
                  ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> {t("setup.finishing")}</>
                  : <><CheckCircle2 className="h-4 w-4 mr-2" /> {t("setup.finish")}</>}
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Helpers UI ───────────────────────────────────────────────────────────────
function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="bg-slate-700/40 rounded-lg p-4">
      <p className="text-slate-400 text-xs uppercase tracking-wider mb-2">{title}</p>
      <div className="space-y-1">{children}</div>
    </div>
  );
}
function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between gap-4">
      <span className="text-slate-400 shrink-0">{k}</span>
      <span className="text-slate-200 font-medium text-right">{v}</span>
    </div>
  );
}
