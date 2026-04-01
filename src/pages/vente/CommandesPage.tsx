import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { Eye, Pencil } from "lucide-react";
import { ClientSelector } from "@/components/forms/ClientSelector";
import { LignesEditor, TotauxBloc } from "@/components/forms/LignesEditor";
import { ApercuDocument } from "@/components/forms/ApercuDocument";
import { Ligne, newLigne, calcTotaux, fmt } from "@/data/catalogue";

interface Commande {
  ref: string;
  client: string;
  objet: string;
  montantTTC: number;
  lignes: Ligne[];
  date: string;
  livraison: string;
  statut: string;
  notes: string;
}

const STATUTS = ["En préparation", "En production", "En transit", "Livrée", "Annulée"];

let _cmdId = 42;
const newRef = () => `CMD-2026-${String(_cmdId++).padStart(3, "0")}`;

const today = () => new Date().toISOString().slice(0, 10);
const inDays = (d: number) => new Date(Date.now() + d * 86400000).toISOString().slice(0, 10);

const INITIAL: Commande[] = [
  { ref: "CMD-2026-041", client: "Maroc Telecom", objet: "Panneaux LED Rabat centre", montantTTC: 145000, lignes: [], date: "2026-03-28", livraison: "2026-04-15", statut: "En production", notes: "" },
  { ref: "CMD-2026-040", client: "OCP Group", objet: "Stand exposition Jorf Lasfar", montantTTC: 320000, lignes: [], date: "2026-03-25", livraison: "2026-04-10", statut: "Livrée", notes: "" },
  { ref: "CMD-2026-039", client: "Inwi", objet: "Kakémonos réseau distribution", montantTTC: 75000, lignes: [], date: "2026-03-24", livraison: "2026-04-05", statut: "En préparation", notes: "" },
];

const emptyForm = (): Omit<Commande, "ref"> => ({
  client: "", objet: "", montantTTC: 0, lignes: [newLigne("Service")],
  date: today(), livraison: inDays(21), statut: "En préparation", notes: "",
});

export default function CommandesPage() {
  const [commandes, setCommandes] = useState<Commande[]>(INITIAL);
  const [open, setOpen] = useState(false);
  const [editingRef, setEditingRef] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm());
  const [apercuTarget, setApercuTarget] = useState<Commande | null>(null);

  const openCreate = () => { setEditingRef(null); setForm(emptyForm()); setOpen(true); };
  const openEdit = (c: Commande) => { setEditingRef(c.ref); setForm({ client: c.client, objet: c.objet, montantTTC: c.montantTTC, lignes: c.lignes, date: c.date, livraison: c.livraison, statut: c.statut, notes: c.notes }); setOpen(true); };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const { ttc } = calcTotaux(form.lignes);
    if (editingRef) {
      setCommandes(prev => prev.map(c => c.ref === editingRef ? { ref: editingRef, ...form, montantTTC: ttc } : c));
    } else {
      setCommandes(prev => [{ ref: newRef(), ...form, montantTTC: ttc }, ...prev]);
    }
    setOpen(false);
  };

  const badge = (s: string) => {
    if (s === "Livrée") return "badge-success";
    if (s === "En production" || s === "En transit") return "badge-info";
    if (s === "Annulée") return "badge-destructive";
    return "badge-warning";
  };

  return (
    <div>
      <div className="module-header">
        <h1 className="module-title">Commandes</h1>
        <button onClick={openCreate} className="px-4 py-2 bg-primary text-primary-foreground text-sm font-medium rounded-lg hover:opacity-90 transition-opacity">
          + Nouvelle commande
        </button>
      </div>

      <div className="bg-card rounded-xl border p-5">
        <table className="data-table">
          <thead>
            <tr>
              <th>Réf.</th><th>Client</th><th>Objet</th><th>Montant TTC</th>
              <th>Livraison</th><th>Statut</th><th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {commandes.map(c => (
              <tr key={c.ref}>
                <td className="font-medium text-foreground">{c.ref}</td>
                <td>{c.client}</td>
                <td className="max-w-[200px] truncate">{c.objet}</td>
                <td className="font-medium">{fmt(c.montantTTC)} MAD</td>
                <td className="text-muted-foreground">{c.livraison}</td>
                <td><span className={badge(c.statut)}>{c.statut}</span></td>
                <td>
                  <div className="flex items-center gap-1">
                    <button onClick={() => setApercuTarget(c)} className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors" title="Aperçu">
                      <Eye size={14} />
                    </button>
                    <button onClick={() => openEdit(c)} className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors" title="Modifier">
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
            <DialogTitle>{editingRef ? `Modifier ${editingRef}` : "Nouvelle commande"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-5 mt-2">
            {/* Client + Objet */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Client *</Label>
                <ClientSelector value={form.client} onChange={v => setForm(f => ({ ...f, client: v }))} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="objet">Objet *</Label>
                <Input id="objet" value={form.objet} onChange={e => setForm(f => ({ ...f, objet: e.target.value }))} required placeholder="Description de la commande" />
              </div>
            </div>

            {/* Dates + Statut */}
            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="date">Date commande</Label>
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
              <Label htmlFor="notes">Notes internes</Label>
              <Textarea id="notes" value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} rows={2} placeholder="Remarques, conditions particulières…" />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Annuler</Button>
              <Button type="submit">{editingRef ? "Enregistrer les modifications" : "Créer la commande"}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* ── Aperçu ── */}
      {apercuTarget && (
        <ApercuDocument
          open={!!apercuTarget}
          onClose={() => setApercuTarget(null)}
          type="commande"
          header={{
            ref: apercuTarget.ref,
            client: apercuTarget.client,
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
