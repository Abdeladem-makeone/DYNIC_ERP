import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Loader2, AlertCircle, CheckCircle2, Eye, EyeOff } from 'lucide-react';
import { apiPost } from '@/lib/api';

const RULE = '12 caractères minimum, avec au moins une lettre et un chiffre.';
const strong = (p: string) => p.length >= 12 && /[A-Za-zÀ-ÿ]/.test(p) && /[0-9]/.test(p);

export default function ResetPasswordPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';

  const [pwd, setPwd]       = useState('');
  const [pwd2, setPwd2]     = useState('');
  const [show, setShow]     = useState(false);
  const [busy, setBusy]     = useState(false);
  const [err, setErr]       = useState('');
  const [done, setDone]     = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!strong(pwd))       { setErr(`Mot de passe trop faible : ${RULE}`); return; }
    if (pwd !== pwd2)       { setErr('Les deux mots de passe ne correspondent pas.'); return; }
    setBusy(true); setErr('');
    try {
      await apiPost('/api/auth/reset-password', { token, password: pwd });
      setDone(true);
      setTimeout(() => navigate('/login', { replace: true }), 2200);
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : 'Erreur');
    } finally { setBusy(false); }
  };

  return (
    <div className="min-h-screen bg-[#F1F5F9] flex items-center justify-center p-4">
      <div className="w-full max-w-[420px] bg-white rounded-2xl p-8"
        style={{ boxShadow: '0 4px 6px rgba(0,0,0,.06), 0 12px 32px rgba(0,0,0,.10)' }}>
        <div className="flex flex-col items-center mb-6">
          <div className="w-12 h-12 rounded-xl bg-[#0EA5A4] flex items-center justify-center mb-3 shadow-md">
            <span className="text-white text-xl font-black">D</span>
          </div>
          <h1 className="text-xl font-bold text-[#0F172A]">Nouveau mot de passe</h1>
        </div>

        {!token ? (
          <p className="text-sm text-red-600 text-center">Lien invalide — le paramètre de réinitialisation est manquant.</p>
        ) : done ? (
          <div className="text-center space-y-3">
            <CheckCircle2 size={32} className="mx-auto text-[#0EA5A4]" />
            <p className="text-sm text-[#334155]">Mot de passe réinitialisé. Redirection vers la connexion…</p>
          </div>
        ) : (
          <form onSubmit={submit} noValidate className="space-y-4">
            {err && (
              <div className="flex items-center gap-2.5 bg-red-50 border border-red-200 text-red-700 rounded-lg px-4 py-3 text-sm">
                <AlertCircle size={15} className="shrink-0" /> <span>{err}</span>
              </div>
            )}
            <div className="relative">
              <input type={show ? 'text' : 'password'} autoFocus value={pwd}
                onChange={e => { setPwd(e.target.value); setErr(''); }}
                placeholder="Nouveau mot de passe"
                className="w-full h-11 px-4 pr-11 rounded-lg border border-[#CBD5E1] text-sm outline-none focus:ring-2 focus:border-[#0EA5A4] focus:ring-[#0EA5A4]/20" />
              <button type="button" onClick={() => setShow(s => !s)} tabIndex={-1}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#94A3B8] hover:text-[#64748B]">
                {show ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            <input type={show ? 'text' : 'password'} value={pwd2}
              onChange={e => { setPwd2(e.target.value); setErr(''); }}
              placeholder="Confirmer le mot de passe"
              className="w-full h-11 px-4 rounded-lg border border-[#CBD5E1] text-sm outline-none focus:ring-2 focus:border-[#0EA5A4] focus:ring-[#0EA5A4]/20" />
            <p className="text-xs text-[#94A3B8]">{RULE}</p>
            <button type="submit" disabled={busy}
              className="w-full h-11 rounded-lg font-semibold text-sm text-white bg-[#0EA5A4] hover:bg-[#0B8F8E] transition-colors flex items-center justify-center gap-2 disabled:opacity-60">
              {busy ? <><Loader2 size={16} className="animate-spin" /> …</> : 'Réinitialiser'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
