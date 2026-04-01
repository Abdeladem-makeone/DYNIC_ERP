import { useState } from "react";
import { StatCard } from "@/components/StatCard";
import { Factory, Clock, CheckCircle, AlertTriangle } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const initialOrdres = [
  { ref: "OF-2026-028", produit: "Panneau LED 3x2m", quantite: 15, bom: "BOM-LED-3x2", debut: "20/03/2026", fin: "10/04/2026", statut: "En cours", progression: 65 },
  { ref: "OF-2026-027", produit: "Kakémono roll-up 200cm", quantite: 200, bom: "BOM-KAK-200", debut: "18/03/2026", fin: "28/03/2026", statut: "Terminé", progression: 100 },
  { ref: "OF-2026-026", produit: "Habillage véhicule utilitaire", quantite: 8, bom: "BOM-HAB-VU", debut: "15/03/2026", fin: "05/04/2026", statut: "En cours", progression: 40 },
  { ref: "OF-2026-025", produit: "Stand modulaire 4x3m", quantite: 2, bom: "BOM-STD-4x3", debut: "10/03/2026", fin: "30/03/2026", statut: "En retard", progression: 80 },
  { ref: "OF-2026-024", produit: "Totem publicitaire 180cm", quantite: 50, bom: "BOM-TOT-180", debut: "05/03/2026", fin: "25/03/2026", statut: "Terminé", progression: 100 },
];

const defaultForm = { produit: "", quantite: "", bom: "", debut: "", fin: "", statut: "En cours" };

export default function FabricationPage() {
  const [ordres, setOrdres] = useState(initialOrdres);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(defaultForm);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const newRef = `OF-2026-${String(ordres.length + 29).padStart(3, "0")}`;
    setOrdres([{
      ref: newRef,
      produit: form.produit,
      quantite: Number(form.quantite),
      bom: form.bom,
      debut: form.debut,
      fin: form.fin,
      statut: form.statut,
      progression: 0,
    }, ...ordres]);
    setOpen(false);
    setForm(defaultForm);
  };

  return (
    <div>
      <div className="module-header">
        <h1 className="module-title">Fabrication</h1>
        <button
          onClick={() => setOpen(true)}
          className="px-4 py-2 bg-primary text-primary-foreground text-sm font-medium rounded-lg hover:opacity-90 transition-opacity"
        >
          + Ordre de production
        </button>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard title="Ordres actifs" value="12" icon={<Factory size={20} />} />
        <StatCard title="En cours" value="7" icon={<Clock size={20} />} />
        <StatCard title="Terminés (mois)" value="18" icon={<CheckCircle size={20} />} />
        <StatCard title="En retard" value="3" change="Action requise" changeType="down" icon={<AlertTriangle size={20} />} />
      </div>
      <div className="bg-card rounded-xl border p-5">
        <table className="data-table">
          <thead><tr><th>Réf.</th><th>Produit</th><th>Qté</th><th>BOM</th><th>Début</th><th>Fin prévue</th><th>Progression</th><th>Statut</th></tr></thead>
          <tbody>
            {ordres.map((o) => (
              <tr key={o.ref}>
                <td className="font-medium text-foreground">{o.ref}</td>
                <td>{o.produit}</td>
                <td className="text-center">{o.quantite}</td>
                <td><span className="badge-primary">{o.bom}</span></td>
                <td className="text-muted-foreground">{o.debut}</td>
                <td className="text-muted-foreground">{o.fin}</td>
                <td>
                  <div className="flex items-center gap-2">
                    <div className="h-1.5 w-20 bg-muted rounded-full overflow-hidden">
                      <div className="h-full bg-primary rounded-full" style={{ width: `${o.progression}%` }} />
                    </div>
                    <span className="text-xs text-muted-foreground">{o.progression}%</span>
                  </div>
                </td>
                <td><span className={o.statut === "Terminé" ? "badge-success" : o.statut === "En retard" ? "badge-destructive" : "badge-info"}>{o.statut}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Nouvel ordre de production</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4 mt-2">
            <div className="space-y-1.5">
              <Label htmlFor="produit">Produit *</Label>
              <Input id="produit" value={form.produit} onChange={e => setForm({ ...form, produit: e.target.value })} required placeholder="Nom du produit à fabriquer" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="quantite">Quantité *</Label>
                <Input id="quantite" type="number" min="1" value={form.quantite} onChange={e => setForm({ ...form, quantite: e.target.value })} required placeholder="1" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="bom">Référence BOM *</Label>
                <Input id="bom" value={form.bom} onChange={e => setForm({ ...form, bom: e.target.value })} required placeholder="ex: BOM-LED-3x2" />
              </div>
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
            <div className="space-y-1.5">
              <Label>Statut initial</Label>
              <Select value={form.statut} onValueChange={v => setForm({ ...form, statut: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="En cours">En cours</SelectItem>
                  <SelectItem value="En retard">En retard</SelectItem>
                  <SelectItem value="Terminé">Terminé</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Annuler</Button>
              <Button type="submit">Enregistrer</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
