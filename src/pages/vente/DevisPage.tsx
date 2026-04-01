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

// ─── Types ────────────────────────────────────────────────────────────────────

interface DevisComplet {
  ref: string;
  client: string;
  objet: string;
  date: string;
  validite: string;
  statut: string;
  montantTTC: number;
  lignes: Ligne[];
  notes: string;
}

const STATUTS = ["En attente", "Envoyé", "Accepté", "Refusé"];

let _devId = 79;
const newRef = () => `DEV-2026-${String(_devId++).padStart(3, "0")}`;

const today = () => new Date().toISOString().slice(0, 10);
const inDays = (d: number) => new Date(Date.now() + d * 86400000).toISOString().slice(0, 10);

// ─── Données initiales ────────────────────────────────────────────────────────

const INITIAL: DevisComplet[] = [
  { ref: "DEV-2026-078", client: "Maroc Telecom", objet: "Campagne affichage urbain Q2", montantTTC: 185000, lignes: [], date: "2026-03-27", validite: "2026-04-26", statut: "Envoyé", notes: "" },
  { ref: "DEV-2026-077", client: "Inwi", objet: "PLV points de vente", montantTTC: 92000, lignes: [], date: "2026-03-25", validite: "2026-04-24", statut: "Accepté", notes: "" },
  { ref: "DEV-2026-076", client: "BMCE Bank", objet: "Signalétique agences", montantTTC: 340000, lignes: [], date: "2026-03-22", validite: "2026-04-21", statut: "En attente", notes: "" },
  { ref: "DEV-2026-075", client: "OCP Group", objet: "Stand salon international", montantTTC: 520000, lignes: [], date: "2026-03-20", validite: "2026-04-19", statut: "Accepté", notes: "" },
  { ref: "DEV-2026-074", client: "Royal Air Maroc", objet: "Habillage flotte véhicules", montantTTC: 210000, lignes: [], date: "2026-03-18", validite: "2026-04-17", statut: "Refusé", notes: "" },
];

// ─── Formulaire vide ──────────────────────────────────────────────────────────

const emptyForm = (): Omit<DevisComplet, "ref"> => ({
  client: "", objet: "", montantTTC: 0, lignes: [newLigne("Service")],
  date: today(), validite: inDays(30), statut: "En attente", notes: "",
});

// ─── Page ────────────────────────────────────────────────────────────────────

export default function DevisPage() {
  const [devis, setDevis] = useState<DevisComplet[]>(INITIAL);
  const [open, setOpen] = useState(false);
  const [editingRef, setEditingRef] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm());
  const [apercu, setApercu] = useState(false);       // aperçu pendant la saisie
  const [apercuTarget, setApercuTarget] = useState<DevisComplet | null>(null); // aperçu depuis la liste

  const openCreate = () => { setEditingRef(null); setForm(emptyForm()); setOpen(true); };

  const openEdit = (d: DevisComplet) => {
    setEditingRef(d.ref);
    setForm({ client: d.client, objet: d.objet, montantTTC: d.montantTTC, lignes: d.lignes, date: d.date, validite: d.validite, statut: d.statut, notes: d.notes });
    setOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const { ttc } = calcTotaux(form.lignes);
    if (editingRef) {
      setDevis(prev => prev.map(d => d.ref === editingRef ? { ref: editingRef, ...form, montantTTC: ttc } : d));
    } else {
      setDevis(prev => [{ ref: newRef(), ...form, montantTTC: ttc }, ...prev]);
    }
    setOpen(false);
  };

  const badge = (s: string) =>
    s === "Accepté" ? "badge-success" : s === "Refusé" ? "badge-destructive" : s === "Envoyé" ? "badge-info" : "badge-warning";

  // Pour l'aperçu depuis le formulaire (état courant)
  const formAsDevis: DevisComplet = {
    ref: editingRef ?? `DEV-2026-XXX`,
    ...form,
    montantTTC: calcTotaux(form.lignes).ttc,
  };

  return (
    <div>
      <div className="module-header">
        <h1 className="module-title">Devis</h1>
        <button onClick={openCreate} className="px-4 py-2 bg-primary text-primary-foreground text-sm font-medium rounded-lg hover:opacity-90 transition-opacity">
          + Nouveau devis
        </button>
      </div>

      {/* ── Tableau ── */}
      <div className="bg-card rounded-xl border p-5">
        <table className="data-table">
          <thead>
            <tr>
              <th>Réf.</th><th>Client</th><th>Objet</th><th>Montant TTC</th>
              <th>Lignes</th><th>Date</th><th>Validité</th><th>Statut</th><th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {devis.map(d => (
              <tr key={d.ref}>
                <td className="font-medium text-foreground">{d.ref}</td>
                <td>{d.client}</td>
                <td className="max-w-[160px] truncate">{d.objet}</td>
                <td className="font-medium">{fmt(d.montantTTC)} MAD</td>
                <td className="text-center text-muted-foreground text-sm">
                  {d.lignes.length > 0 ? `${d.lignes.length} ligne${d.lignes.length > 1 ? "s" : ""}` : "—"}
                </td>
                <td className="text-muted-foreground">{d.date}</td>
                <td className="text-muted-foreground">{d.validite}</td>
                <td><span className={badge(d.statut)}>{d.statut}</span></td>
                <td>
                  <div className="flex items-center gap-1">
                    <button onClick={() => setApercuTarget(d)} className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors" title="Aperçu">
                      <Eye size={14} />
                    </button>
                    <button onClick={() => openEdit(d)} className="p-1.5 rounded hover:bg-primary/10 text-muted-foreground hover:text-primary transition-colors" title="Modifier">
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
      <Dialog open={open} onOpenChange={v => { setOpen(v); }}>
        <DialogContent className="max-w-5xl max-h-[95vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingRef ? `Modifier — ${editingRef}` : "Nouveau devis"}</DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-5 mt-1">
            {/* Infos générales */}
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2 space-y-1.5">
                <Label>Client *</Label>
                <ClientSelector value={form.client} onChange={v => setForm(f => ({ ...f, client: v }))} />
                <input type="text" value={form.client} onChange={() => {}} required className="sr-only" tabIndex={-1} />
              </div>
              <div className="space-y-1.5">
                <Label>Statut</Label>
                <Select value={form.statut} onValueChange={v => setForm(f => ({ ...f, statut: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{STATUTS.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="objet">Objet du devis *</Label>
              <Input id="objet" value={form.objet} onChange={e => setForm(f => ({ ...f, objet: e.target.value }))} required placeholder="ex: Campagne affichage urbain Q2 2026" />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="date">Date d'émission *</Label>
                <Input id="date" type="date" value={form.date} onChange={e => setForm(f => ({ ...f, date: e.target.value }))} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="validite">Valide jusqu'au *</Label>
                <Input id="validite" type="date" value={form.validite} onChange={e => setForm(f => ({ ...f, validite: e.target.value }))} required />
              </div>
            </div>

            <Separator />

            {/* Lignes */}
            <LignesEditor lignes={form.lignes} onChange={lignes => setForm(f => ({ ...f, lignes }))} />
            <TotauxBloc lignes={form.lignes} />

            <Separator />

            {/* Notes */}
            <div className="space-y-1.5">
              <Label htmlFor="notes">Conditions & Notes</Label>
              <Textarea id="notes" value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} rows={3} placeholder="Délai de réalisation, conditions de paiement, remarques particulières…" />
            </div>

            {/* Actions */}
            <div className="flex justify-between items-center pt-2">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Annuler</Button>
              <div className="flex gap-2">
                <Button type="button" variant="outline" onClick={() => setApercu(true)} className="gap-1.5">
                  <Eye size={15} /> Aperçu
                </Button>
                <Button type="submit">
                  {editingRef ? "Enregistrer les modifications" : "Enregistrer le devis"}
                </Button>
              </div>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* ── Aperçu depuis le formulaire ── */}
      <ApercuDocument
        open={apercu}
        onClose={() => setApercu(false)}
        type="devis"
        header={{
          ref: formAsDevis.ref,
          client: formAsDevis.client,
          objet: formAsDevis.objet,
          date: formAsDevis.date,
          validite: formAsDevis.validite,
          statut: formAsDevis.statut,
          notes: formAsDevis.notes,
        }}
        lignes={formAsDevis.lignes}
      />

      {/* ── Aperçu depuis la liste ── */}
      {apercuTarget && (
        <ApercuDocument
          open={!!apercuTarget}
          onClose={() => setApercuTarget(null)}
          type="devis"
          header={{
            ref: apercuTarget.ref,
            client: apercuTarget.client,
            objet: apercuTarget.objet,
            date: apercuTarget.date,
            validite: apercuTarget.validite,
            statut: apercuTarget.statut,
            notes: apercuTarget.notes,
          }}
          lignes={apercuTarget.lignes}
        />
      )}
    </div>
  );
}
