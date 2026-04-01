import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

const initialFrais = [
  { ref: "NF-2026-034", employe: "Rachid Amrani", categorie: "Déplacement", description: "Visite client OCP - Casablanca", montant: "1 850 MAD", date: "27/03/2026", statut: "Approuvée" },
  { ref: "NF-2026-033", employe: "Nadia Hakimi", categorie: "Fournitures", description: "Échantillons matériaux salon", montant: "3 200 MAD", date: "25/03/2026", statut: "En attente" },
  { ref: "NF-2026-032", employe: "Omar Benchekroun", categorie: "Repas", description: "Déjeuner client Inwi", montant: "450 MAD", date: "24/03/2026", statut: "Approuvée" },
  { ref: "NF-2026-031", employe: "Samira El Idrissi", categorie: "Transport", description: "Taxi livraison urgente Rabat", montant: "280 MAD", date: "23/03/2026", statut: "Refusée" },
  { ref: "NF-2026-030", employe: "Rachid Amrani", categorie: "Hébergement", description: "Nuit hôtel Marrakech - montage stand", montant: "1 100 MAD", date: "20/03/2026", statut: "Approuvée" },
];

const categories = ["Déplacement", "Transport", "Repas", "Hébergement", "Fournitures", "Autre"];
const employes = ["Rachid Amrani", "Nadia Hakimi", "Omar Benchekroun", "Samira El Idrissi", "Yassine Moussaoui", "Hanane Chraibi"];

const defaultForm = { employe: "", categorie: "Déplacement", description: "", montant: "", date: "", statut: "En attente" };

export default function FraisPage() {
  const [frais, setFrais] = useState(initialFrais);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(defaultForm);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const newRef = `NF-2026-${String(frais.length + 35).padStart(3, "0")}`;
    setFrais([{ ref: newRef, ...form }, ...frais]);
    setOpen(false);
    setForm(defaultForm);
  };

  return (
    <div>
      <div className="module-header">
        <h1 className="module-title">Notes de frais</h1>
        <button
          onClick={() => setOpen(true)}
          className="px-4 py-2 bg-primary text-primary-foreground text-sm font-medium rounded-lg hover:opacity-90 transition-opacity"
        >
          + Nouvelle note
        </button>
      </div>
      <div className="bg-card rounded-xl border p-5">
        <table className="data-table">
          <thead><tr><th>Réf.</th><th>Employé</th><th>Catégorie</th><th>Description</th><th>Montant</th><th>Date</th><th>Statut</th></tr></thead>
          <tbody>
            {frais.map((f) => (
              <tr key={f.ref}>
                <td className="font-medium text-foreground">{f.ref}</td>
                <td>{f.employe}</td>
                <td><span className="badge-primary">{f.categorie}</span></td>
                <td className="max-w-[200px] truncate">{f.description}</td>
                <td className="font-medium">{f.montant}</td>
                <td className="text-muted-foreground">{f.date}</td>
                <td><span className={f.statut === "Approuvée" ? "badge-success" : f.statut === "Refusée" ? "badge-destructive" : "badge-warning"}>{f.statut}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Nouvelle note de frais</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4 mt-2">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Employé *</Label>
                <Select value={form.employe} onValueChange={v => setForm({ ...form, employe: v })}>
                  <SelectTrigger><SelectValue placeholder="Sélectionner" /></SelectTrigger>
                  <SelectContent>
                    {employes.map(e => <SelectItem key={e} value={e}>{e}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Catégorie *</Label>
                <Select value={form.categorie} onValueChange={v => setForm({ ...form, categorie: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {categories.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="description">Description *</Label>
              <Textarea id="description" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} required placeholder="Motif de la dépense" rows={2} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="montant">Montant (MAD) *</Label>
                <Input id="montant" value={form.montant} onChange={e => setForm({ ...form, montant: e.target.value })} required placeholder="ex: 1 200 MAD" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="date">Date *</Label>
                <Input id="date" type="date" value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} required />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Annuler</Button>
              <Button type="submit">Soumettre</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
