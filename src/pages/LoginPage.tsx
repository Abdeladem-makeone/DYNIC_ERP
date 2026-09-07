import { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Eye, EyeOff, Loader2, AlertCircle, MailCheck, ArrowLeft } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { apiPost } from '@/lib/api';

// ─── Validation ───────────────────────────────────────────────────────────────

interface Fields { email: string; password: string; }
interface Errors  { email?: string; password?: string; }

function validate(f: Fields): Errors {
  const e: Errors = {};
  if (!f.email)                             e.email    = "L'email est requis";
  else if (!/\S+@\S+\.\S+/.test(f.email))  e.email    = 'Email invalide';
  if (!f.password)                          e.password = 'Le mot de passe est requis';
  else if (f.password.length < 6)           e.password = 'Minimum 6 caractères';
  return e;
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function LoginPage() {
  const navigate  = useNavigate();
  const location  = useLocation();
  const { login } = useAuth();

  // Redirige vers la page d'origine après login
  const from = (location.state as { from?: { pathname: string } })?.from?.pathname || '/';

  const [fields, setFields]   = useState<Fields>({ email: '', password: '' });
  const [errors, setErrors]   = useState<Errors>({});
  const [serverErr, setServerErr] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);

  // Mot de passe oublié
  const [mode, setMode] = useState<'login' | 'forgot'>('login');
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotBusy, setForgotBusy]   = useState(false);
  const [forgotSent, setForgotSent]   = useState(false);

  const submitForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/\S+@\S+\.\S+/.test(forgotEmail)) { setServerErr('Email invalide'); return; }
    setForgotBusy(true); setServerErr('');
    try {
      await apiPost('/api/auth/forgot-password', { email: forgotEmail });
      setForgotSent(true);
    } catch (err: unknown) {
      setServerErr(err instanceof Error ? err.message : 'Erreur');
    } finally { setForgotBusy(false); }
  };

  const onChange = (k: keyof Fields) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setFields(p => ({ ...p, [k]: e.target.value }));
    if (errors[k])  setErrors(p => ({ ...p, [k]: undefined }));
    if (serverErr)  setServerErr('');
  };

  const onBlur = (k: keyof Fields) => {
    const e = validate(fields);
    if (e[k]) setErrors(p => ({ ...p, [k]: e[k] }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const fe = validate(fields);
    if (Object.keys(fe).length) { setErrors(fe); return; }

    setLoading(true);
    try {
      await login(fields.email, fields.password);
      navigate(from, { replace: true });
    } catch (err: unknown) {
      setServerErr(err instanceof Error ? err.message : 'Erreur de connexion');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F1F5F9] flex items-center justify-center p-4">
      <div className="w-full max-w-[420px]">

        {/* ── Card ── */}
        <div
          className="bg-white rounded-2xl p-8"
          style={{ boxShadow: '0 4px 6px rgba(0,0,0,.06), 0 12px 32px rgba(0,0,0,.10)' }}
        >
          {/* ── Logo ── */}
          <div className="flex flex-col items-center mb-8">
            <div className="w-12 h-12 rounded-xl bg-[#0EA5A4] flex items-center justify-center mb-3 shadow-md">
              <span className="text-white text-xl font-black select-none">D</span>
            </div>
            <h1 className="text-xl font-bold text-[#0F172A] tracking-tight">DYNIC ERP</h1>
            <p className="text-sm text-[#64748B] mt-1">Connecte-toi à ton espace de travail</p>
          </div>

          {/* ── Erreur serveur ── */}
          {serverErr && (
            <div className="flex items-center gap-2.5 bg-red-50 border border-red-200 text-red-700
                            rounded-lg px-4 py-3 mb-5 text-sm animate-in slide-in-from-top-1 duration-200">
              <AlertCircle size={15} className="shrink-0" />
              <span>{serverErr}</span>
            </div>
          )}

          {/* ── Mot de passe oublié ── */}
          {mode === 'forgot' ? (
            forgotSent ? (
              <div className="space-y-4 text-center">
                <MailCheck size={32} className="mx-auto text-[#0EA5A4]" />
                <p className="text-sm text-[#334155]">
                  Si un compte correspond à <strong>{forgotEmail}</strong>, un lien de réinitialisation
                  (valable 1 heure) vient d'être envoyé par email.
                </p>
                <button
                  onClick={() => { setMode('login'); setForgotSent(false); setServerErr(''); }}
                  className="text-sm text-[#0EA5A4] hover:underline inline-flex items-center gap-1"
                >
                  <ArrowLeft size={13} /> Retour à la connexion
                </button>
              </div>
            ) : (
              <form onSubmit={submitForgot} noValidate className="space-y-4">
                <p className="text-sm text-[#64748B]">
                  Saisissez votre adresse email : vous recevrez un lien pour choisir un nouveau mot de passe.
                </p>
                <input
                  type="email" autoComplete="email" autoFocus value={forgotEmail}
                  onChange={e => { setForgotEmail(e.target.value); setServerErr(''); }}
                  placeholder="admin@dynic.ma"
                  className="w-full h-11 px-4 rounded-lg border border-[#CBD5E1] text-sm text-[#0F172A]
                    placeholder:text-[#94A3B8] outline-none focus:ring-2 focus:border-[#0EA5A4] focus:ring-[#0EA5A4]/20"
                />
                <button
                  type="submit" disabled={forgotBusy}
                  className="w-full h-11 rounded-lg font-semibold text-sm text-white bg-[#0EA5A4]
                    hover:bg-[#0B8F8E] transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  {forgotBusy ? <><Loader2 size={16} className="animate-spin" /> Envoi…</> : 'Envoyer le lien'}
                </button>
                <button
                  type="button" onClick={() => { setMode('login'); setServerErr(''); }}
                  className="w-full text-sm text-[#64748B] hover:text-[#334155] inline-flex items-center justify-center gap-1"
                >
                  <ArrowLeft size={13} /> Retour à la connexion
                </button>
              </form>
            )
          ) : (
          /* ── Formulaire connexion ── */
          <form onSubmit={handleSubmit} noValidate className="space-y-4">

            {/* Email */}
            <div>
              <label className="block text-sm font-medium text-[#334155] mb-1.5">
                Adresse email
              </label>
              <input
                type="email"
                autoComplete="email"
                autoFocus
                value={fields.email}
                onChange={onChange('email')}
                onBlur={() => onBlur('email')}
                placeholder="admin@dynic.ma"
                className={`w-full h-11 px-4 rounded-lg border text-sm text-[#0F172A]
                  placeholder:text-[#94A3B8] outline-none transition-all duration-150
                  focus:ring-2 focus:border-[#0EA5A4] focus:ring-[#0EA5A4]/20
                  ${errors.email
                    ? 'border-red-400 bg-red-50/30'
                    : 'border-[#CBD5E1] hover:border-[#94A3B8] bg-white'}`}
              />
              {errors.email && (
                <p className="text-red-500 text-xs mt-1 flex items-center gap-1">
                  <AlertCircle size={11} /> {errors.email}
                </p>
              )}
            </div>

            {/* Password */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-sm font-medium text-[#334155]">
                  Mot de passe
                </label>
                <button
                  type="button"
                  onClick={() => { setMode('forgot'); setForgotEmail(fields.email); setServerErr(''); }}
                  className="text-xs text-[#0EA5A4] hover:text-[#0B8F8E] hover:underline transition-colors"
                  tabIndex={-1}
                >
                  Mot de passe oublié ?
                </button>
              </div>
              <div className="relative">
                <input
                  type={showPwd ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={fields.password}
                  onChange={onChange('password')}
                  onBlur={() => onBlur('password')}
                  placeholder="••••••••"
                  className={`w-full h-11 px-4 pr-11 rounded-lg border text-sm text-[#0F172A]
                    placeholder:text-[#94A3B8] outline-none transition-all duration-150
                    focus:ring-2 focus:border-[#0EA5A4] focus:ring-[#0EA5A4]/20
                    ${errors.password
                      ? 'border-red-400 bg-red-50/30'
                      : 'border-[#CBD5E1] hover:border-[#94A3B8] bg-white'}`}
                />
                <button
                  type="button"
                  onClick={() => setShowPwd(p => !p)}
                  tabIndex={-1}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#94A3B8]
                             hover:text-[#64748B] transition-colors"
                >
                  {showPwd ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              {errors.password && (
                <p className="text-red-500 text-xs mt-1 flex items-center gap-1">
                  <AlertCircle size={11} /> {errors.password}
                </p>
              )}
            </div>

            {/* Submit */}
            <button
              type="submit"
              disabled={loading}
              className="w-full h-11 mt-2 rounded-lg font-semibold text-sm text-white
                         bg-[#0EA5A4] hover:bg-[#0B8F8E] active:bg-[#097878]
                         transition-colors duration-150 flex items-center justify-center gap-2
                         disabled:opacity-60 disabled:cursor-not-allowed
                         shadow-[0_2px_8px_rgba(14,165,164,0.35)]"
            >
              {loading
                ? <><Loader2 size={16} className="animate-spin" /> Connexion…</>
                : 'Se connecter'}
            </button>
          </form>
          )}

          {/* ── Footer ── */}
          <p className="text-center text-[11px] text-[#CBD5E1] mt-4">
            © {new Date().getFullYear()} DYNIC Sarl · ERP v2.0
          </p>
        </div>
      </div>
    </div>
  );
}
