import { useState } from "react";
import { StatCard } from "@/components/StatCard";
import { Package, AlertTriangle, ArrowUpDown, Warehouse } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

const initialStock = [
  { ref: "ART-001", designation: "Vinyle adhésif blanc 1.52m", categorie: "Matière première", stock: 45, unite: "rouleaux", seuil: 20, emplacement: "Magasin A - Rack 1", statut: "OK" },
  { ref: "ART-002", designation: "Encre éco-solvant Cyan 1L", categorie: "Consommable", stock: 8, unite: "bidons", seuil: 15, emplacement: "Magasin B - Étagère 3", statut: "Alerte" },
  { ref: "ART-003", designation: "Profilé aluminium 3m", categorie: "Matière première", stock: 120, unite: "barres", seuil: 30, emplacement: "Magasin C - Sol", statut: "OK" },
  { ref: "ART-004", designation: "Panneau Dibond 3mm blanc", categorie: "Matière première", stock: 5, unite: "plaques", seuil: 10, emplacement: "Magasin A - Rack 4", statut: "Alerte" },
  { ref: "ART-005", designation: "Toile polyester 320g", categorie: "Matière première", stock: 32, unite: "rouleaux", seuil: 10, emplacement: "Magasin A - Rack 2", statut: "OK" },
  { ref: "ART-006", designation: "Encre éco-solvant Magenta 1L", categorie: "Consommable", stock: 6, unite: "bidons", seuil: 15, emplacement: "Magasin B - Étagère 3", statut: "Alerte" },
  { ref: "ART-007", designation: "LED SMD 5050 blanc froid", categorie: "Composant", stock: 2500, unite: "pièces", seuil: 500, emplacement: "Magasin B - Tiroir 12", statut: "OK" },
  { ref: "ART-008", designation: "Transformateur 12V 150W", categorie: "Composant", stock: 18, unite: "pièces", seuil: 10, emplacement: "Magasin B - Étagère 5", statut: "OK" },
];

const defaultForm = { articleRef: "", type: "Entrée", quantite: "", motif: "" };

export default function InventairePage() {
  const [stock, setStock] = useState(initialStock);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(defaultForm);

  const alertes = stock.filter(s => s.statut === "Alerte").length;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const article = stock.find(s => s.ref === form.articleRef);
    if (!article) return;
    const qty = Number(form.quantite);
    setStock(stock.map(s => {
      if (s.ref !== form.articleRef) return s;
      const newStock = form.type === "Entrée" ? s.stock + qty : Math.max(0, s.stock - qty);
      return { ...s, stock: newStock, statut: newStock <= s.seuil ? "Alerte" : "OK" };
    }));
    setOpen(false);
    setForm(defaultForm);
  };

  return (
    <div>
      <div className="module-header">
        <h1 className="module-title">Inventaire</h1>
        <button
          onClick={() => setOpen(true)}
          className="px-4 py-2 bg-primary text-primary-foreground text-sm font-medium rounded-lg hover:opacity-90 transition-opacity"
        >
          + Mouvement stock
        </button>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard title="Références" value={`${stock.length}`} icon={<Package size={20} />} />
        <StatCard title="Alertes stock" value={`${alertes}`} change="Réapprovisionnement" changeType="down" icon={<AlertTriangle size={20} />} />
        <StatCard title="Mouvements/mois" value="142" icon={<ArrowUpDown size={20} />} />
        <StatCard title="Valeur stock" value="485K MAD" icon={<Warehouse size={20} />} />
      </div>
      <div className="bg-card rounded-xl border p-5">
        <table className="data-table">
          <thead><tr><th>Réf.</th><th>Désignation</th><th>Catégorie</th><th>Stock</th><th>Seuil</th><th>Emplacement</th><th>Statut</th></tr></thead>
          <tbody>
            {stock.map((s) => (
              <tr key={s.ref}>
                <td className="font-medium text-foreground">{s.ref}</td>
                <td>{s.designation}</td>
                <td><span className="badge-primary">{s.categorie}</span></td>
                <td className="font-medium">{s.stock} {s.unite}</td>
                <td className="text-muted-foreground">{s.seuil}</td>
                <td className="text-muted-foreground text-xs">{s.emplacement}</td>
                <td><span className={s.statut === "OK" ? "badge-success" : "badge-destructive"}>{s.statut}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Mouvement de stock</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4 mt-2">
            <div className="space-y-1.5">
              <Label>Article *</Label>
              <Select value={form.articleRef} onValueChange={v => setForm({ ...form, articleRef: v })}>
                <SelectTrigger><SelectValue placeholder="Sélectionner un article" /></SelectTrigger>
                <SelectContent>
                  {stock.map(s => <SelectItem key={s.ref} value={s.ref}>{s.ref} – {s.designation}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Type de mouvement *</Label>
                <Select value={form.type} onValueChange={v => setForm({ ...form, type: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Entrée">Entrée</SelectItem>
                    <SelectItem value="Sortie">Sortie</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="quantite">Quantité *</Label>
                <Input id="quantite" type="number" min="1" value={form.quantite} onChange={e => setForm({ ...form, quantite: e.target.value })} required placeholder="0" />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="motif">Motif</Label>
              <Textarea id="motif" value={form.motif} onChange={e => setForm({ ...form, motif: e.target.value })} placeholder="Raison du mouvement" rows={2} />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Annuler</Button>
              <Button type="submit">Valider</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
