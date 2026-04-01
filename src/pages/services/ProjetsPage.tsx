import { useState } from "react";
import { StatCard } from "@/components/StatCard";
import { FolderKanban, Clock, CheckCircle, Users } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const initialProjets = [
  { ref: "PRJ-2026-015", nom: "Campagne Maroc Telecom Q2", client: "Maroc Telecom", chef: "Rachid Amrani", debut: "01/03/2026", fin: "30/04/2026", budget: "185 000 MAD", progression: 45, statut: "En cours" },
  { ref: "PRJ-2026-014", nom: "Stand OCP Salon Mines", client: "OCP Group", chef: "Nadia Hakimi", debut: "15/02/2026", fin: "15/04/2026", budget: "520 000 MAD", progression: 70, statut: "En cours" },
  { ref: "PRJ-2026-013", nom: "Signalétique BMCE agences", client: "BMCE Bank", chef: "Omar Benchekroun", debut: "01/02/2026", fin: "31/03/2026", budget: "340 000 MAD", progression: 90, statut: "En cours" },
  { ref: "PRJ-2026-012", nom: "Habillage flotte RAM", client: "Royal Air Maroc", chef: "Rachid Amrani", debut: "10/01/2026", fin: "10/04/2026", budget: "210 000 MAD", progression: 55, statut: "En cours" },
  { ref: "PRJ-2026-011", nom: "PLV Inwi réseau", client: "Inwi", chef: "Samira El Idrissi", debut: "01/01/2026", fin: "28/02/2026", budget: "92 000 MAD", progression: 100, statut: "Terminé" },
];

const chefs = ["Rachid Amrani", "Nadia Hakimi", "Omar Benchekroun", "Samira El Idrissi", "Yassine Moussaoui"];
const defaultForm = { nom: "", client: "", chef: "", debut: "", fin: "", budget: "", statut: "En cours" };

export default function ProjetsPage() {
  const [projets, setProjets] = useState(initialProjets);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(defaultForm);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const newRef = `PRJ-2026-${String(projets.length + 16).padStart(3, "0")}`;
    setProjets([{ ref: newRef, ...form, progression: 0 }, ...projets]);
    setOpen(false);
    setForm(defaultForm);
  };

  return (
    <div>
      <div className="module-header">
        <h1 className="module-title">Projets</h1>
        <button
          onClick={() => setOpen(true)}
          className="px-4 py-2 bg-primary text-primary-foreground text-sm font-medium rounded-lg hover:opacity-90 transition-opacity"
        >
          + Nouveau projet
        </button>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard title="Projets actifs" value="8" icon={<FolderKanban size={20} />} />
        <StatCard title="Heures (mois)" value="1 240h" icon={<Clock size={20} />} />
        <StatCard title="Terminés" value="23" icon={<CheckCircle size={20} />} />
        <StatCard title="Équipe" value="14 pers." icon={<Users size={20} />} />
      </div>
      <div className="bg-card rounded-xl border p-5">
        <table className="data-table">
          <thead><tr><th>Réf.</th><th>Projet</th><th>Client</th><th>Chef</th><th>Budget</th><th>Progression</th><th>Statut</th></tr></thead>
          <tbody>
            {projets.map((p) => (
              <tr key={p.ref}>
                <td className="font-medium text-foreground">{p.ref}</td>
                <td className="max-w-[200px] truncate">{p.nom}</td>
                <td>{p.client}</td>
                <td>{p.chef}</td>
                <td className="font-medium">{p.budget}</td>
                <td>
                  <div className="flex items-center gap-2">
                    <div className="h-1.5 w-20 bg-muted rounded-full overflow-hidden">
                      <div className="h-full bg-primary rounded-full" style={{ width: `${p.progression}%` }} />
                    </div>
                    <span className="text-xs text-muted-foreground">{p.progression}%</span>
                  </div>
                </td>
                <td><span className={p.statut === "Terminé" ? "badge-success" : "badge-info"}>{p.statut}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Nouveau projet</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4 mt-2">
            <div className="space-y-1.5">
              <Label htmlFor="nom">Nom du projet *</Label>
              <Input id="nom" value={form.nom} onChange={e => setForm({ ...form, nom: e.target.value })} required placeholder="Intitulé du projet" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="client">Client *</Label>
                <Input id="client" value={form.client} onChange={e => setForm({ ...form, client: e.target.value })} required placeholder="Nom du client" />
              </div>
              <div className="space-y-1.5">
                <Label>Chef de projet *</Label>
                <Select value={form.chef} onValueChange={v => setForm({ ...form, chef: v })}>
                  <SelectTrigger><SelectValue placeholder="Sélectionner" /></SelectTrigger>
                  <SelectContent>
                    {chefs.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="budget">Budget (MAD) *</Label>
              <Input id="budget" value={form.budget} onChange={e => setForm({ ...form, budget: e.target.value })} required placeholder="ex: 300 000 MAD" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="debut">Date de début *</Label>
                <Input id="debut" type="date" value={form.debut} onChange={e => setForm({ ...form, debut: e.target.value })} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="fin">Date de fin prévue *</Label>
                <Input id="fin" type="date" value={form.fin} onChange={e => setForm({ ...form, fin: e.target.value })} required />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Annuler</Button>
              <Button type="submit">Créer le projet</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
