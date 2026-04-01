import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const initialFeuilles = [
  { employe: "Rachid Amrani", lun: 8, mar: 7.5, mer: 8, jeu: 8, ven: 6, projet: "Campagne Maroc Telecom Q2" },
  { employe: "Nadia Hakimi", lun: 8, mar: 8, mer: 8, jeu: 7, ven: 8, projet: "Stand OCP Salon Mines" },
  { employe: "Omar Benchekroun", lun: 7, mar: 8, mer: 8, jeu: 8, ven: 7.5, projet: "Signalétique BMCE" },
  { employe: "Samira El Idrissi", lun: 8, mar: 6, mer: 8, jeu: 8, ven: 8, projet: "PLV Inwi réseau" },
  { employe: "Yassine Moussaoui", lun: 8, mar: 8, mer: 7, jeu: 8, ven: 8, projet: "Habillage flotte RAM" },
  { employe: "Hanane Chraibi", lun: 6, mar: 8, mer: 8, jeu: 8, ven: 7, projet: "Campagne Maroc Telecom Q2" },
];

const employes = ["Rachid Amrani", "Nadia Hakimi", "Omar Benchekroun", "Samira El Idrissi", "Yassine Moussaoui", "Hanane Chraibi"];
const projets = ["Campagne Maroc Telecom Q2", "Stand OCP Salon Mines", "Signalétique BMCE", "PLV Inwi réseau", "Habillage flotte RAM"];

const defaultForm = { employe: "", projet: "", lun: "", mar: "", mer: "", jeu: "", ven: "" };

export default function FeuilleTempsPage() {
  const [feuilles, setFeuilles] = useState(initialFeuilles);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(defaultForm);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFeuilles([{
      employe: form.employe,
      projet: form.projet,
      lun: Number(form.lun) || 0,
      mar: Number(form.mar) || 0,
      mer: Number(form.mer) || 0,
      jeu: Number(form.jeu) || 0,
      ven: Number(form.ven) || 0,
    }, ...feuilles]);
    setOpen(false);
    setForm(defaultForm);
  };

  const h = (v: string) => (
    <Input
      type="number" min="0" max="24" step="0.5"
      value={(form as any)[v]}
      onChange={e => setForm({ ...form, [v]: e.target.value })}
      className="w-16 text-center px-1"
      placeholder="0"
    />
  );

  return (
    <div>
      <div className="module-header">
        <h1 className="module-title">Feuille de temps</h1>
        <div className="flex items-center gap-3">
          <p className="text-sm text-muted-foreground">Semaine du 24 au 28 mars 2026</p>
          <button
            onClick={() => setOpen(true)}
            className="px-4 py-2 bg-primary text-primary-foreground text-sm font-medium rounded-lg hover:opacity-90 transition-opacity"
          >
            + Saisie heures
          </button>
        </div>
      </div>
      <div className="bg-card rounded-xl border p-5">
        <table className="data-table">
          <thead><tr><th>Employé</th><th>Projet</th><th>Lun</th><th>Mar</th><th>Mer</th><th>Jeu</th><th>Ven</th><th>Total</th></tr></thead>
          <tbody>
            {feuilles.map((f, i) => {
              const total = f.lun + f.mar + f.mer + f.jeu + f.ven;
              return (
                <tr key={i}>
                  <td className="font-medium text-foreground">{f.employe}</td>
                  <td className="text-sm max-w-[180px] truncate">{f.projet}</td>
                  <td className="text-center">{f.lun}</td>
                  <td className="text-center">{f.mar}</td>
                  <td className="text-center">{f.mer}</td>
                  <td className="text-center">{f.jeu}</td>
                  <td className="text-center">{f.ven}</td>
                  <td className="text-center font-bold">{total}h</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Saisie des heures</DialogTitle>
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
                <Label>Projet *</Label>
                <Select value={form.projet} onValueChange={v => setForm({ ...form, projet: v })}>
                  <SelectTrigger><SelectValue placeholder="Sélectionner" /></SelectTrigger>
                  <SelectContent>
                    {projets.map(p => <SelectItem key={p} value={p}>{p}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2">
              <Label>Heures par jour</Label>
              <div className="grid grid-cols-5 gap-2">
                <div className="text-center"><p className="text-xs text-muted-foreground mb-1">Lun</p>{h("lun")}</div>
                <div className="text-center"><p className="text-xs text-muted-foreground mb-1">Mar</p>{h("mar")}</div>
                <div className="text-center"><p className="text-xs text-muted-foreground mb-1">Mer</p>{h("mer")}</div>
                <div className="text-center"><p className="text-xs text-muted-foreground mb-1">Jeu</p>{h("jeu")}</div>
                <div className="text-center"><p className="text-xs text-muted-foreground mb-1">Ven</p>{h("ven")}</div>
              </div>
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
