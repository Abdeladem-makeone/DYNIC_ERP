import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "@/components/ui/sonner";
import { LockKeyhole } from "lucide-react";

/**
 * UX-1 — Reconnexion sans quitter la page.
 * S'ouvre sur l'évènement `dynic:session-expired` émis par `src/lib/api.ts`.
 * La route et l'état des formulaires en cours sont préservés : on ne navigue pas.
 */
export function SessionExpiredDialog() {
  const { login } = useAuth();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onExpired = () => {
      try { setEmail(localStorage.getItem("dynic:lastEmail") ?? ""); } catch { /* ignore */ }
      setPassword("");
      setError(null);
      setOpen(true);
    };
    window.addEventListener("dynic:session-expired", onExpired);
    return () => window.removeEventListener("dynic:session-expired", onExpired);
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await login(email, password);
      setOpen(false);
      setPassword("");
      qc.invalidateQueries(); // rafraîchit les données avec le nouveau token
      toast.success("Reconnecté");
    } catch (err) {
      setError((err as Error).message || "Échec de la reconnexion");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={() => { /* non fermable : reconnexion obligatoire */ }}>
      <DialogContent className="max-w-sm" onEscapeKeyDown={(e) => e.preventDefault()} onInteractOutside={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <LockKeyhole size={16} /> Session expirée
          </DialogTitle>
          <DialogDescription>
            Votre session a expiré. Reconnectez-vous pour continuer — votre travail en cours est conservé.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="reauth-email">Email</Label>
            <Input id="reauth-email" type="email" autoComplete="username" value={email}
              onChange={(e) => setEmail(e.target.value)} required />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="reauth-password">Mot de passe</Label>
            <Input id="reauth-password" type="password" autoComplete="current-password" autoFocus value={password}
              onChange={(e) => setPassword(e.target.value)} required />
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? "Connexion…" : "Se reconnecter"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
