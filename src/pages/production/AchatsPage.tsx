import { useState } from "react";
import { StatCard } from "@/components/StatCard";
import { Truck, CheckCircle, Clock, AlertCircle } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { Eye, Pencil } from "lucide-react";
import { LignesEditor, TotauxBloc } from "@/components/forms/LignesEditor";
import { ApercuDocument } from "@/components/forms/ApercuDocument";
import { Ligne, newLigne, calcTotaux, fmt } from "@/data/catalogue";

interface BonCommande {
  ref: string;
  fournisseur: string;
  objet: string;
  montantTTC: number;
  lignes: Ligne[];
  date: string;
  livraison: string;
  statut: string;
  notes: string;
}

const STATUTS = ["Brouillon", "Confirmé", "En transit", "Livré", "En retard", "Annulé"];

let _bcId = 68;
const newRef = () => `BC-2026-${String(_bcId++).padStart(3, "0")}`;

const today = () => new Date().toISOString().slice(0, 10);
const inDays = (d: number) => new Date(Date.now() + d * 86400000).toISOString().slice(0, 10);

const INITIAL: BonCommande[] = [
  { ref: "BC-2026-067", fournisseur: "MédiaPlast Casablanca", objet: "Vinyle adhésif blanc - 50 rouleaux", montantTTC: 42000, lignes: [], date: "2026-03-27", livraison: "2026-04-03", statut: "Confirmé", notes: "" },
  { ref: "BC-2026-066", fournisseur: "PrintSupply Rabat", objet: "Encres éco-solvant CMYK", montantTTC: 28600, lignes: [], date: "2026-03-25", livraison: "2026-03-30", statut: "Livré", notes: "" },
  { ref: "BC-2026-065", fournisseur: "AluMaroc Kénitra", objet: "Profilés aluminium 3m - 200 barres", montantTTC: 65000, lignes: [], date: "2026-03-22", livraison: "2026-04-01", statut: "En transit", notes: "" },
  { ref: "BC-2026-064", fournisseur: "LEDPro Import", objet: "LED SMD 5050 - 5000 pcs", montantTTC: 18500, lignes: [], date: "2026-03-20", livraison: "2026-03-28", statut: "Livré", notes: "" },
  { ref: "BC-2026-063", fournisseur: "Dibond Maroc", objet: "Panneaux Dibond 3mm - 30 plaques", montantTTC: 24000, lignes: [], date: "2026-03-18", livraison: "2026-03-25", statut: "En retard", notes: "" },
];

const emptyForm = (): Omit<BonCommande, "ref"> => ({
  fournisseur: "", objet: "", montantTTC: 0, lignes: [newLigne("Produit")],
  date: today(), livraison: inDays(7), statut: "Confirmé", notes: "",
});

export default function AchatsPage() {
  const [achats, setAchats] = useState<BonCommande[]>(INITIAL);
  const [open, setOpen] = useState(false);
  const [editingRef, setEditingRef] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm());
  const [apercuTarget, setApercuTarget] = useState<BonCommande | null>(null);

  const openCreate = () => { setEditingRef(null); setForm(emptyForm()); setOpen(true); };
  const openEdit = (a: BonCommande) => { setEditingRef(a.ref); setForm({ fournisseur: a.fournisseur, objet: a.objet, montantTTC: a.montantTTC, lignes: a.lignes, date: a.date, livraison: a.livraison, statut: a.statut, notes: a.notes }); setOpen(true); };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const { ttc } = calcTotaux(form.lignes);
    if (editingRef) {
      setAchats(prev => prev.map(a => a.ref === editingRef ? { ref: editingRef, ...form, montantTTC: ttc } : a));
    } else {
      setAchats(prev => [{ ref: newRef(), ...form, montantTTC: ttc }, ...prev]);
    }
    setOpen(false);
  };

  const enCours = achats.filter(a => ["Confirmé", "En transit"].includes(a.statut));
  const livres = achats.filter(a => a.statut === "Livré");
  const retard = achats.filter(a => a.statut === "En retard");

  const badge = (s: string) => {
    if (s === "Livré") return "badge-success";
    if (s === "En retard" || s === "Annulé") return "badge-destructive";
    if (s === "En transit") return "badge-info";
    return "badge-warning";
  };

  return (
    <div>
      <div className="module-header">
        <h1 className="module-title">Achats</h1>
        <button onClick={openCreate} className="px-4 py-2 bg-primary text-primary-foreground text-sm font-medium rounded-lg hover:opacity-90 transition-opacity">
          + Bon de commande
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard title="Commandes (mois)" value={String(achats.length)} icon={<Truck size={20} />} />
        <StatCard title="Livrées" value={String(livres.length)} icon={<CheckCircle size={20} />} />
        <StatCard title="En cours" value={String(enCours.length)} icon={<Clock size={20} />} />
        <StatCard title="En retard" value={String(retard.length)} change={retard.length > 0 ? "Relancer fournisseur" : ""} changeType="down" icon={<AlertCircle size={20} />} />
      </div>

      <div className="bg-card rounded-xl border p-5">
        <table className="data-table">
          <thead>
            <tr>
              <th>Réf.</th><th>Fournisseur</th><th>Objet</th><th>Montant</th>
              <th>Date</th><th>Livraison</th><th>Statut</th><th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {achats.map(a => (
              <tr key={a.ref}>
                <td className="font-medium text-foreground">{a.ref}</td>
                <td>{a.fournisseur}</td>
                <td className="max-w-[200px] truncate">{a.objet}</td>
                <td className="font-medium">{fmt(a.montantTTC)} MAD</td>
                <td className="text-muted-foreground">{a.date}</td>
                <td className="text-muted-foreground">{a.livraison}</td>
                <td><span className={badge(a.statut)}>{a.statut}</span></td>
                <td>
                  <div className="flex items-center gap-1">
                    <button onClick={() => setApercuTarget(a)} className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors" title="Aperçu">
                      <Eye size={14} />
                    </button>
                    <button onClick={() => openEdit(a)} className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors" title="Modifier">
                      <Pencil size={14} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* ── Formulaire ── */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingRef ? `Modifier ${editingRef}` : "Nouveau bon de commande"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-5 mt-2">
            {/* Fournisseur + Objet */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="fournisseur">Fournisseur *</Label>
                <Input id="fournisseur" value={form.fournisseur} onChange={e => setForm(f => ({ ...f, fournisseur: e.target.value }))} required placeholder="Nom du fournisseur" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="objet">Objet *</Label>
                <Input id="objet" value={form.objet} onChange={e => setForm(f => ({ ...f, objet: e.target.value }))} required placeholder="Description de la commande" />
              </div>
            </div>

            {/* Dates + Statut */}
            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="date">Date de commande</Label>
                <Input id="date" type="date" value={form.date} onChange={e => setForm(f => ({ ...f, date: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="livraison">Livraison prévue</Label>
                <Input id="livraison" type="date" value={form.livraison} onChange={e => setForm(f => ({ ...f, livraison: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label>Statut</Label>
                <Select value={form.statut} onValueChange={v => setForm(f => ({ ...f, statut: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{STATUTS.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>

            <Separator />

            {/* Lignes */}
            <LignesEditor lignes={form.lignes} onChange={lignes => setForm(f => ({ ...f, lignes }))} />
            <TotauxBloc lignes={form.lignes} />

            <Separator />

            {/* Notes */}
            <div className="space-y-1.5">
              <Label htmlFor="notes">Conditions / Notes</Label>
              <Textarea id="notes" value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} rows={2} placeholder="Délai de paiement, conditions de livraison…" />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Annuler</Button>
              <Button type="submit">{editingRef ? "Enregistrer les modifications" : "Créer le bon de commande"}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* ── Aperçu ── */}
      {apercuTarget && (
        <ApercuDocument
          open={!!apercuTarget}
          onClose={() => setApercuTarget(null)}
          type="bon-commande"
          header={{
            ref: apercuTarget.ref,
            client: apercuTarget.fournisseur,
            fournisseur: apercuTarget.fournisseur,
            objet: apercuTarget.objet,
            date: apercuTarget.date,
            dateLivraison: apercuTarget.livraison,
            statut: apercuTarget.statut,
            notes: apercuTarget.notes,
          }}
          lignes={apercuTarget.lignes}
        />
      )}
    </div>
  );
}
