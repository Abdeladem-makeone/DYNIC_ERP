import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Eye, EyeOff, Loader2, AlertCircle, CheckCircle2 } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';

// ─── Types ────────────────────────────────────────────────────────────────────

interface Role { id: string; nom: string; description: string | null }

interface Fields {
  nom:      string;
  prenom:   string;
  email:    string;
  password: string;
  confirm:  string;
  roleId:   string;
}

interface Errors {
  nom?:      string;
  email?:    string;
  password?: string;
  confirm?:  string;
}

function validate(f: Fields): Errors {
  const e: Errors = {};
  if (!f.nom.trim())                           e.nom      = 'Le nom est requis';
  if (!f.email)                                e.email    = "L'email est requis";
  else if (!/\S+@\S+\.\S+/.test(f.email))     e.email    = 'Email invalide';
  if (!f.password)                             e.password = 'Le mot de passe est requis';
  else if (f.password.length < 8)             e.password = 'Minimum 8 caractères';
  else if (!/[A-Z]/.test(f.password))         e.password = 'Au moins une majuscule requise';
  if (f.confirm !== f.password)               e.confirm  = 'Les mots de passe ne correspondent pas';
  return e;
}

// ─── Indicateur de force ──────────────────────────────────────────────────────

function PasswordStrength({ pwd }: { pwd: string }) {
  if (!pwd) return null;
  const checks = [
    { label: '8 caractères min', ok: pwd.length >= 8 },
    { label: '1 majuscule',      ok: /[A-Z]/.test(pwd) },
    { label: '1 chiffre',        ok: /[0-9]/.test(pwd) },
    { label: '1 symbole',        ok: /[^A-Za-z0-9]/.test(pwd) },
  ];
  const score = checks.filter(c => c.ok).length;
  const color = score <= 1 ? 'bg-red-400' : score === 2 ? 'bg-amber-400' : score === 3 ? 'bg-yellow-400' : 'bg-green-500';
  return (
    <div className="mt-1.5 space-y-1.5">
      <div className="flex gap-1">
        {[1, 2, 3, 4].map(i => (
          <div key={i} className={`h-1 flex-1 rounded-full transition-colors ${i <= score ? color : 'bg-muted'}`} />
        ))}
      </div>
      <div className="flex flex-wrap gap-x-3 gap-y-0.5">
        {checks.map(c => (
          <span key={c.label} className={`text-[10px] flex items-center gap-0.5 ${c.ok ? 'text-green-600' : 'text-muted-foreground'}`}>
            <CheckCircle2 size={9} className={c.ok ? 'text-green-500' : 'text-muted-foreground/40'} />
            {c.label}
          </span>
        ))}
      </div>
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function RegisterPage() {
  const navigate       = useNavigate();
  const { register }   = useAuth();
  const [roles, setRoles] = useState<Role[]>([]);

  const [fields, setFields]     = useState<Fields>({ nom: '', prenom: '', email: '', password: '', confirm: '', roleId: '' });
  const [errors, setErrors]     = useState<Errors>({});
  const [serverErr, setServerErr] = useState('');
  const [showPwd, setShowPwd]   = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading]   = useState(false);

  // Charger les rôles disponibles
  useEffect(() => {
    fetch('/api/auth/roles')
      .then(r => r.json())
      .then((data: Role[]) => {
        setRoles(data);
        if (data.length > 0) setFields(f => ({ ...f, roleId: data[0].id }));
      })
      .catch(() => {});
  }, []);

  const onChange = (k: keyof Fields) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setFields(p => ({ ...p, [k]: e.target.value }));
    if (k in errors) setErrors(p => ({ ...p, [k]: undefined }));
    if (serverErr) setServerErr('');
  };

  const onBlur = (k: keyof Fields) => {
    const e = validate(fields);
    if (e[k as keyof Errors]) setErrors(p => ({ ...p, [k]: e[k as keyof Errors] }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const fe = validate(fields);
    if (Object.keys(fe).length) { setErrors(fe); return; }

    setLoading(true);
    try {
      await register({
        email:    fields.email,
        password: fields.password,
        nom:      fields.nom,
        prenom:   fields.prenom || undefined,
        roleId:   fields.roleId || undefined,
      });
      navigate('/', { replace: true });
    } catch (err: unknown) {
      setServerErr(err instanceof Error ? err.message : "Erreur lors de l'inscription");
    } finally {
      setLoading(false);
    }
  };

  const inputCls = (err?: string) =>
    `w-full h-11 px-4 rounded-lg border text-sm text-[#0F172A] placeholder:text-[#94A3B8] outline-none transition-all duration-150
     focus:ring-2 focus:border-[#0EA5A4] focus:ring-[#0EA5A4]/20
     ${err ? 'border-red-400 bg-red-50/30' : 'border-[#CBD5E1] hover:border-[#94A3B8] bg-white'}`;

  return (
    <div className="min-h-screen bg-[#F1F5F9] flex items-center justify-center p-4">
      <div className="w-full max-w-[460px]">
        <div
          className="bg-white rounded-2xl p-8"
          style={{ boxShadow: '0 4px 6px rgba(0,0,0,.06), 0 12px 32px rgba(0,0,0,.10)' }}
        >
          {/* Logo */}
          <div className="flex flex-col items-center mb-7">
            <div className="w-12 h-12 rounded-xl bg-[#0EA5A4] flex items-center justify-center mb-3 shadow-md">
              <span className="text-white text-xl font-black select-none">D</span>
            </div>
            <h1 className="text-xl font-bold text-[#0F172A] tracking-tight">DYNIC ERP</h1>
            <p className="text-sm text-[#64748B] mt-1">Créer un compte</p>
          </div>

          {/* Erreur serveur */}
          {serverErr && (
            <div className="flex items-center gap-2.5 bg-red-50 border border-red-200 text-red-700 rounded-lg px-4 py-3 mb-5 text-sm">
              <AlertCircle size={15} className="shrink-0" />
              <span>{serverErr}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-4">

            {/* Prénom + Nom */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-[#334155] mb-1.5">Prénom</label>
                <input type="text" value={fields.prenom} onChange={onChange('prenom')}
                  placeholder="Prénom" className={inputCls()} />
              </div>
              <div>
                <label className="block text-sm font-medium text-[#334155] mb-1.5">Nom *</label>
                <input type="text" value={fields.nom} onChange={onChange('nom')} onBlur={() => onBlur('nom')}
                  placeholder="Nom de famille" className={inputCls(errors.nom)} />
                {errors.nom && <p className="text-red-500 text-xs mt-1 flex items-center gap-1"><AlertCircle size={11}/>{errors.nom}</p>}
              </div>
            </div>

            {/* Email */}
            <div>
              <label className="block text-sm font-medium text-[#334155] mb-1.5">Adresse email *</label>
              <input type="email" autoComplete="email" value={fields.email}
                onChange={onChange('email')} onBlur={() => onBlur('email')}
                placeholder="vous@dynic.ma" className={inputCls(errors.email)} />
              {errors.email && <p className="text-red-500 text-xs mt-1 flex items-center gap-1"><AlertCircle size={11}/>{errors.email}</p>}
            </div>

            {/* Rôle */}
            {roles.length > 0 && (
              <div>
                <label className="block text-sm font-medium text-[#334155] mb-1.5">Rôle</label>
                <select value={fields.roleId} onChange={onChange('roleId')}
                  className="w-full h-11 px-4 rounded-lg border border-[#CBD5E1] text-sm text-[#0F172A] bg-white outline-none focus:ring-2 focus:border-[#0EA5A4] focus:ring-[#0EA5A4]/20 cursor-pointer">
                  {roles.map(r => (
                    <option key={r.id} value={r.id}>{r.nom}{r.description ? ` — ${r.description}` : ''}</option>
                  ))}
                </select>
              </div>
            )}

            {/* Mot de passe */}
            <div>
              <label className="block text-sm font-medium text-[#334155] mb-1.5">Mot de passe *</label>
              <div className="relative">
                <input type={showPwd ? 'text' : 'password'} autoComplete="new-password"
                  value={fields.password} onChange={onChange('password')} onBlur={() => onBlur('password')}
                  placeholder="••••••••" className={`${inputCls(errors.password)} pr-11`} />
                <button type="button" onClick={() => setShowPwd(p => !p)} tabIndex={-1}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#94A3B8] hover:text-[#64748B]">
                  {showPwd ? <EyeOff size={16}/> : <Eye size={16}/>}
                </button>
              </div>
              <PasswordStrength pwd={fields.password} />
              {errors.password && <p className="text-red-500 text-xs mt-1 flex items-center gap-1"><AlertCircle size={11}/>{errors.password}</p>}
            </div>

            {/* Confirmation */}
            <div>
              <label className="block text-sm font-medium text-[#334155] mb-1.5">Confirmer le mot de passe *</label>
              <div className="relative">
                <input type={showConfirm ? 'text' : 'password'} autoComplete="new-password"
                  value={fields.confirm} onChange={onChange('confirm')} onBlur={() => onBlur('confirm')}
                  placeholder="••••••••" className={`${inputCls(errors.confirm)} pr-11`} />
                <button type="button" onClick={() => setShowConfirm(p => !p)} tabIndex={-1}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#94A3B8] hover:text-[#64748B]">
                  {showConfirm ? <EyeOff size={16}/> : <Eye size={16}/>}
                </button>
              </div>
              {errors.confirm && <p className="text-red-500 text-xs mt-1 flex items-center gap-1"><AlertCircle size={11}/>{errors.confirm}</p>}
            </div>

            {/* Submit */}
            <button type="submit" disabled={loading}
              className="w-full h-11 mt-1 rounded-lg font-semibold text-sm text-white
                         bg-[#0EA5A4] hover:bg-[#0B8F8E] active:bg-[#097878]
                         transition-colors duration-150 flex items-center justify-center gap-2
                         disabled:opacity-60 disabled:cursor-not-allowed
                         shadow-[0_2px_8px_rgba(14,165,164,0.35)]">
              {loading ? <><Loader2 size={16} className="animate-spin"/> Inscription…</> : "Créer mon compte"}
            </button>
          </form>

          {/* Lien retour login */}
          <p className="text-center text-sm text-[#64748B] mt-5">
            Déjà un compte ?{' '}
            <Link to="/login" className="text-[#0EA5A4] font-medium hover:underline">
              Se connecter
            </Link>
          </p>

          <p className="text-center text-[11px] text-[#CBD5E1] mt-4">
            © {new Date().getFullYear()} DYNIC Sarl · ERP v2.0
          </p>
        </div>
      </div>
    </div>
  );
}
