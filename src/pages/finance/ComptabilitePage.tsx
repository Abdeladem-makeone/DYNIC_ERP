import { useState } from "react";
import { StatCard } from "@/components/StatCard";
import { TrendingUp, TrendingDown, Wallet, ArrowUpDown } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const initialEcritures = [
  { date: "28/03/2026", journal: "VT", ref: "VT-2026-089", libelle: "Facture Maroc Telecom - Panneaux LED", debit: "145 000", credit: "—", compte: "7111 - Ventes produits finis" },
  { date: "27/03/2026", journal: "AC", ref: "AC-2026-156", libelle: "Achat vinyle adhésif - Fournisseur MédiaPlast", debit: "—", credit: "42 000", compte: "6111 - Achats matières" },
  { date: "26/03/2026", journal: "BQ", ref: "BQ-2026-203", libelle: "Règlement client OCP Group", debit: "320 000", credit: "—", compte: "5141 - Banque BMCE" },
  { date: "25/03/2026", journal: "OD", ref: "OD-2026-045", libelle: "Dotation amortissement machines", debit: "—", credit: "12 500", compte: "6191 - DEA immob. corp." },
  { date: "24/03/2026", journal: "AC", ref: "AC-2026-155", libelle: "Achat encre grand format - PrintSupply", debit: "—", credit: "28 600", compte: "6111 - Achats matières" },
];

const journaux = ["VT", "AC", "BQ", "OD", "CA"];
const defaultForm = { date: "", journal: "VT", libelle: "", debit: "", credit: "", compte: "" };

export default function ComptabilitePage() {
  const [ecritures, setEcritures] = useState(initialEcritures);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(defaultForm);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const idx = ecritures.filter(ec => ec.journal === form.journal).length + 1;
    const newRef = `${form.journal}-2026-${String(idx + 200).padStart(3, "0")}`;
    setEcritures([{
      ...form,
      ref: newRef,
      debit: form.debit || "—",
      credit: form.credit || "—",
    }, ...ecritures]);
    setOpen(false);
    setForm(defaultForm);
  };

  return (
    <div>
      <div className="module-header">
        <h1 className="module-title">Comptabilité</h1>
        <button
          onClick={() => setOpen(true)}
          className="px-4 py-2 bg-primary text-primary-foreground text-sm font-medium rounded-lg hover:opacity-90 transition-opacity"
        >
          + Écriture comptable
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard title="Produits (mois)" value="1.84M MAD" change="+15%" changeType="up" icon={<TrendingUp size={20} />} />
        <StatCard title="Charges (mois)" value="1.12M MAD" change="+8%" changeType="down" icon={<TrendingDown size={20} />} />
        <StatCard title="Trésorerie" value="2.45M MAD" icon={<Wallet size={20} />} />
        <StatCard title="Balance" value="Équilibrée" icon={<ArrowUpDown size={20} />} />
      </div>

      <div className="bg-card rounded-xl border p-5">
        <h2 className="font-semibold mb-4 text-foreground">Journal comptable</h2>
        <table className="data-table">
          <thead><tr><th>Date</th><th>Journal</th><th>Réf.</th><th>Libellé</th><th>Débit</th><th>Crédit</th><th>Compte</th></tr></thead>
          <tbody>
            {ecritures.map((e) => (
              <tr key={e.ref}>
                <td className="text-muted-foreground">{e.date}</td>
                <td><span className="badge-primary">{e.journal}</span></td>
                <td className="font-medium text-foreground">{e.ref}</td>
                <td className="max-w-[250px] truncate">{e.libelle}</td>
                <td className={e.debit !== "—" ? "font-medium text-success" : "text-muted-foreground"}>{e.debit}</td>
                <td className={e.credit !== "—" ? "font-medium text-destructive" : "text-muted-foreground"}>{e.credit}</td>
                <td className="text-xs text-muted-foreground">{e.compte}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Nouvelle écriture comptable</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4 mt-2">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="date">Date *</Label>
                <Input id="date" type="date" value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} required />
              </div>
              <div className="space-y-1.5">
                <Label>Journal *</Label>
                <Select value={form.journal} onValueChange={v => setForm({ ...form, journal: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {journaux.map(j => <SelectItem key={j} value={j}>{j}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="libelle">Libellé *</Label>
              <Input id="libelle" value={form.libelle} onChange={e => setForm({ ...form, libelle: e.target.value })} required placeholder="Description de l'écriture" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="compte">Compte comptable *</Label>
              <Input id="compte" value={form.compte} onChange={e => setForm({ ...form, compte: e.target.value })} required placeholder="ex: 7111 - Ventes produits finis" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="debit">Débit (MAD)</Label>
                <Input id="debit" value={form.debit} onChange={e => setForm({ ...form, debit: e.target.value })} placeholder="0" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="credit">Crédit (MAD)</Label>
                <Input id="credit" value={form.credit} onChange={e => setForm({ ...form, credit: e.target.value })} placeholder="0" />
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
