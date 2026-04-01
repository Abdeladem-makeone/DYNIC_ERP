import { useState } from "react";
import { StatCard } from "@/components/StatCard";
import { CreditCard, CheckCircle, AlertCircle, Clock, Plus, Eye, Pencil, Banknote, ChevronDown, ChevronUp } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { ClientSelector } from "@/components/forms/ClientSelector";
import { LignesEditor, TotauxBloc } from "@/components/forms/LignesEditor";
import { ApercuDocument } from "@/components/forms/ApercuDocument";
import { Ligne, newLigne, calcTotaux, fmt } from "@/data/catalogue";

// ─── Types ────────────────────────────────────────────────────────────────────

interface Paiement {
  id: number;
  date: string;
  montant: number;
  mode: string;
  reference: string;
  notes: string;
}

interface Facture {
  ref: string;
  client: string;
  objet: string;
  montantTTC: number;
  lignes: Ligne[];
  date: string;
  echeance: string;
  statut: string;
  paiement: string;
  notes: string;
  paiements: Paiement[];
}

const STATUTS = ["Émise", "Payée", "En retard", "Annulée"];
const MODES_PAIEMENT = ["Virement bancaire", "Chèque", "Espèces", "Carte bancaire", "Traite", "Compensation"];

let _facId = 113;
let _payId = 1;
const newFactureRef = () => `FAC-2026-${String(_facId++).padStart(3, "0")}`;
const today = () => new Date().toISOString().slice(0, 10);
const inDays = (d: number) => new Date(Date.now() + d * 86400000).toISOString().slice(0, 10);

// ─── Données initiales ────────────────────────────────────────────────────────

const INITIAL: Facture[] = [
  {
    ref: "FAC-2026-112", client: "Maroc Telecom", objet: "Panneaux LED Rabat", montantTTC: 173900,
    lignes: [], date: "2026-03-28", echeance: "2026-04-27", statut: "Émise", paiement: "En attente", notes: "",
    paiements: [],
  },
  {
    ref: "FAC-2026-111", client: "OCP Group", objet: "Stand exposition Jorf Lasfar", montantTTC: 384000,
    lignes: [], date: "2026-03-25", echeance: "2026-04-24", statut: "Payée", paiement: "Virement", notes: "",
    paiements: [
      { id: 1, date: "2026-04-01", montant: 115200, mode: "Virement bancaire", reference: "VIR-2026-001", notes: "Acompte 30%" },
      { id: 2, date: "2026-04-20", montant: 268800, mode: "Virement bancaire", reference: "VIR-2026-018", notes: "Solde final" },
    ],
  },
  {
    ref: "FAC-2026-110", client: "Inwi", objet: "Kakémonos réseau", montantTTC: 90000,
    lignes: [], date: "2026-03-24", echeance: "2026-04-23", statut: "Émise", paiement: "En attente", notes: "",
    paiements: [{ id: 3, date: "2026-03-30", montant: 27000, mode: "Chèque", reference: "CHQ-456789", notes: "Acompte à la commande" }],
  },
  {
    ref: "FAC-2026-109", client: "Royal Air Maroc", objet: "Habillage comptoirs aéroport", montantTTC: 252000,
    lignes: [], date: "2026-03-22", echeance: "2026-04-21", statut: "En retard", paiement: "Relance", notes: "",
    paiements: [],
  },
  {
    ref: "FAC-2026-108", client: "Centrale Danone", objet: "PLV lancement produit", montantTTC: 107400,
    lignes: [], date: "2026-03-20", echeance: "2026-04-19", statut: "Payée", paiement: "Chèque", notes: "",
    paiements: [{ id: 4, date: "2026-04-15", montant: 107400, mode: "Chèque", reference: "CHQ-331122", notes: "Règlement total" }],
  },
];

// ─── Helpers paiements ────────────────────────────────────────────────────────

const totalPaye = (f: Facture) => f.paiements.reduce((s, p) => s + p.montant, 0);
const restant = (f: Facture) => Math.max(0, f.montantTTC - totalPaye(f));
const pctPaye = (f: Facture) => f.montantTTC > 0 ? Math.min(100, Math.round((totalPaye(f) / f.montantTTC) * 100)) : 0;

const statutAuto = (f: Facture): string => {
  const pct = pctPaye(f);
  if (pct >= 100) return "Payée";
  if (pct > 0) return "Partiel";
  return f.statut === "En retard" ? "En retard" : "Émise";
};

const badgeStatut = (s: string) =>
  s === "Payée" ? "badge-success" : s === "Partiel" ? "badge-info" : s === "En retard" ? "badge-destructive" : "badge-warning";

// ─── Barre de progression paiement ───────────────────────────────────────────

function ProgressPaiement({ facture }: { facture: Facture }) {
  const pct = pctPaye(facture);
  const color = pct >= 100 ? "bg-emerald-500" : pct > 0 ? "bg-teal-500" : "bg-muted-foreground/20";
  return (
    <div className="w-full">
      <div className="flex justify-between text-[10px] text-muted-foreground mb-0.5">
        <span>{fmt(totalPaye(facture))} MAD</span>
        <span>{pct}%</span>
      </div>
      <div className="h-1.5 w-full bg-muted rounded-full overflow-hidden">
        <div className={`h-full rounded-full transition-all ${color}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

// ─── Dialog gestion des paiements ────────────────────────────────────────────

function PaiementsDialog({ facture, open, onClose, onUpdate }: {
  facture: Facture;
  open: boolean;
  onClose: () => void;
  onUpdate: (f: Facture) => void;
}) {
  const [newPay, setNewPay] = useState({ date: today(), montant: 0, mode: "Virement bancaire", reference: "", notes: "" });
  const [showForm, setShowForm] = useState(false);

  const reste = restant(facture);
  const pct = pctPaye(facture);

  const ajouterPaiement = () => {
    if (newPay.montant <= 0) return;
    const updated: Facture = {
      ...facture,
      paiements: [...facture.paiements, { id: _payId++, ...newPay }],
    };
    // Auto-update statut
    const nouveauStatut = statutAuto(updated);
    onUpdate({ ...updated, statut: nouveauStatut, paiement: newPay.mode });
    setNewPay({ date: today(), montant: 0, mode: "Virement bancaire", reference: "", notes: "" });
    setShowForm(false);
  };

  const supprimerPaiement = (id: number) => {
    const updated: Facture = { ...facture, paiements: facture.paiements.filter(p => p.id !== id) };
    onUpdate({ ...updated, statut: statutAuto(updated) });
  };

  const reglementTotal = () => {
    setNewPay(p => ({ ...p, montant: reste }));
    setShowForm(true);
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Banknote size={18} className="text-teal-600" />
            Paiements — {facture.ref}
          </DialogTitle>
        </DialogHeader>

        {/* ── Situation financière ── */}
        <div className="rounded-xl border bg-muted/30 p-4 space-y-3">
          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="rounded-lg bg-card border p-3">
              <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1">Total facture</p>
              <p className="font-bold text-base">{fmt(facture.montantTTC)} <span className="text-xs font-normal text-muted-foreground">MAD</span></p>
            </div>
            <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-3">
              <p className="text-[10px] text-emerald-600 uppercase tracking-wider mb-1">Déjà réglé</p>
              <p className="font-bold text-base text-emerald-700">{fmt(totalPaye(facture))} <span className="text-xs font-normal">MAD</span></p>
            </div>
            <div className={`rounded-lg border p-3 ${reste > 0 ? "bg-amber-50 border-amber-200" : "bg-emerald-50 border-emerald-200"}`}>
              <p className={`text-[10px] uppercase tracking-wider mb-1 ${reste > 0 ? "text-amber-600" : "text-emerald-600"}`}>Reste à payer</p>
              <p className={`font-bold text-base ${reste > 0 ? "text-amber-700" : "text-emerald-700"}`}>{fmt(reste)} <span className="text-xs font-normal">MAD</span></p>
            </div>
          </div>

          {/* Barre de progression */}
          <div>
            <div className="flex justify-between text-xs text-muted-foreground mb-1">
              <span>Progression du règlement</span>
              <span className="font-semibold">{pct}% payé</span>
            </div>
            <div className="h-3 w-full bg-muted rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${pct >= 100 ? "bg-emerald-500" : pct > 0 ? "bg-teal-500" : "bg-muted-foreground/20"}`}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>

          {/* Statut & Bouton règlement total */}
          <div className="flex items-center justify-between">
            <span className={badgeStatut(statutAuto(facture))}>{statutAuto(facture)}</span>
            {reste > 0 && (
              <Button type="button" size="sm" variant="outline" className="h-7 text-xs gap-1 text-teal-600 border-teal-300 hover:bg-teal-50" onClick={reglementTotal}>
                <CheckCircle size={12} /> Règlement total ({fmt(reste)} MAD)
              </Button>
            )}
          </div>
        </div>

        {/* ── Historique des paiements ── */}
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase text-muted-foreground tracking-wider">Historique des paiements</p>
          {facture.paiements.length === 0 ? (
            <div className="text-center text-muted-foreground text-sm py-6 rounded-lg border-2 border-dashed">
              Aucun paiement enregistré
            </div>
          ) : (
            <div className="space-y-2">
              {facture.paiements.map((p, i) => (
                <div key={p.id} className="flex items-start gap-3 rounded-lg border bg-card p-3">
                  <div className="w-7 h-7 rounded-full bg-teal-100 text-teal-700 flex items-center justify-center text-xs font-bold shrink-0">{i + 1}</div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-sm">{fmt(p.montant)} MAD</span>
                      <span className="text-xs text-muted-foreground">{p.date}</span>
                    </div>
                    <div className="flex items-center gap-2 mt-0.5 text-xs text-muted-foreground">
                      <span className="bg-muted px-1.5 py-0.5 rounded">{p.mode}</span>
                      {p.reference && <span>Réf: {p.reference}</span>}
                    </div>
                    {p.notes && <p className="text-xs text-muted-foreground mt-1 italic">{p.notes}</p>}
                  </div>
                  <button onClick={() => supprimerPaiement(p.id)} className="text-muted-foreground hover:text-destructive p-1 rounded hover:bg-destructive/10 transition-colors">
                    <AlertCircle size={13} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* ── Formulaire ajout paiement ── */}
        {reste > 0 && (
          <>
            <Separator />
            <div className="space-y-3">
              <button
                type="button"
                onClick={() => setShowForm(v => !v)}
                className="flex items-center gap-2 text-sm font-semibold text-teal-600 hover:text-teal-700"
              >
                {showForm ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                {showForm ? "Masquer le formulaire" : "+ Enregistrer un paiement"}
              </button>

              {showForm && (
                <div className="rounded-lg border bg-muted/20 p-4 space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="pay-date">Date du paiement *</Label>
                      <Input id="pay-date" type="date" value={newPay.date} onChange={e => setNewPay(p => ({ ...p, date: e.target.value }))} />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="pay-montant">Montant (MAD) *</Label>
                      <div className="relative">
                        <Input
                          id="pay-montant"
                          type="number"
                          min={0.01}
                          max={reste}
                          step={0.01}
                          value={newPay.montant || ""}
                          onChange={e => setNewPay(p => ({ ...p, montant: +e.target.value }))}
                          placeholder={`Max : ${fmt(reste)}`}
                        />
                        <button
                          type="button"
                          onClick={() => setNewPay(p => ({ ...p, montant: reste }))}
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-teal-600 hover:text-teal-700 font-medium"
                        >
                          MAX
                        </button>
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label>Mode de paiement *</Label>
                      <Select value={newPay.mode} onValueChange={v => setNewPay(p => ({ ...p, mode: v }))}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>{MODES_PAIEMENT.map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}</SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="pay-ref">Référence (chèque, virement…)</Label>
                      <Input id="pay-ref" value={newPay.reference} onChange={e => setNewPay(p => ({ ...p, reference: e.target.value }))} placeholder="N° chèque / virement" />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="pay-notes">Notes</Label>
                    <Textarea id="pay-notes" value={newPay.notes} onChange={e => setNewPay(p => ({ ...p, notes: e.target.value }))} rows={2} placeholder="Acompte, solde, remarque…" />
                  </div>
                  <div className="flex justify-end gap-2">
                    <Button type="button" variant="outline" size="sm" onClick={() => setShowForm(false)}>Annuler</Button>
                    <Button type="button" size="sm" onClick={ajouterPaiement} disabled={newPay.montant <= 0} className="gap-1">
                      <Plus size={14} /> Enregistrer le paiement
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </>
        )}

        {pct >= 100 && (
          <div className="flex items-center gap-2 rounded-lg bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-700">
            <CheckCircle size={16} />
            <span className="font-semibold">Facture entièrement réglée</span>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

// ─── Page principale ──────────────────────────────────────────────────────────

const emptyForm = (): Omit<Facture, "ref"> => ({
  client: "", objet: "", montantTTC: 0, lignes: [newLigne("Service")],
  date: today(), echeance: inDays(30), statut: "Émise", paiement: "En attente", notes: "",
  paiements: [],
});

export default function FacturationPage() {
  const [factures, setFactures] = useState<Facture[]>(INITIAL);
  const [open, setOpen] = useState(false);
  const [editingRef, setEditingRef] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm());
  const [apercuTarget, setApercuTarget] = useState<Facture | null>(null);
  const [paiementsTarget, setPaiementsTarget] = useState<Facture | null>(null);

  const openCreate = () => { setEditingRef(null); setForm(emptyForm()); setOpen(true); };
  const openEdit = (f: Facture) => {
    setEditingRef(f.ref);
    setForm({ client: f.client, objet: f.objet, montantTTC: f.montantTTC, lignes: f.lignes, date: f.date, echeance: f.echeance, statut: f.statut, paiement: f.paiement, notes: f.notes, paiements: f.paiements });
    setOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const { ttc } = calcTotaux(form.lignes);
    if (editingRef) {
      setFactures(prev => prev.map(f => f.ref === editingRef ? { ref: editingRef, ...form, montantTTC: ttc } : f));
    } else {
      setFactures(prev => [{ ref: newFactureRef(), ...form, montantTTC: ttc }, ...prev]);
    }
    setOpen(false);
  };

  const handlePaiementUpdate = (updated: Facture) => {
    setFactures(prev => prev.map(f => f.ref === updated.ref ? updated : f));
    setPaiementsTarget(updated);
  };

  // KPIs
  const totalFacture = factures.reduce((s, f) => s + f.montantTTC, 0);
  const totalRegle = factures.reduce((s, f) => s + totalPaye(f), 0);
  const totalEnAttente = factures.filter(f => f.statut !== "Payée" && f.statut !== "Annulée").reduce((s, f) => s + restant(f), 0);
  const countRetard = factures.filter(f => f.statut === "En retard").length;

  return (
    <div>
      <div className="module-header">
        <h1 className="module-title">Facturation</h1>
        <button onClick={openCreate} className="px-4 py-2 bg-primary text-primary-foreground text-sm font-medium rounded-lg hover:opacity-90 transition-opacity">
          + Nouvelle facture
        </button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard title="Total facturé" value={`${(totalFacture / 1000).toFixed(0)}K MAD`} icon={<CreditCard size={20} />} />
        <StatCard title="Encaissé" value={`${(totalRegle / 1000).toFixed(0)}K MAD`} icon={<CheckCircle size={20} />} />
        <StatCard title="Reste à encaisser" value={`${(totalEnAttente / 1000).toFixed(0)}K MAD`} icon={<Clock size={20} />} />
        <StatCard title="En retard" value={`${countRetard}`} change={countRetard > 0 ? "Relance nécessaire" : "Aucun impayé"} changeType={countRetard > 0 ? "down" : "up"} icon={<AlertCircle size={20} />} />
      </div>

      {/* Tableau */}
      <div className="bg-card rounded-xl border p-5">
        <table className="data-table">
          <thead>
            <tr>
              <th>Réf.</th>
              <th>Client</th>
              <th>Montant TTC</th>
              <th>Échéance</th>
              <th>Règlement</th>
              <th>Statut</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {factures.map(f => {
              const st = statutAuto(f);
              return (
                <tr key={f.ref}>
                  <td className="font-medium text-foreground">{f.ref}</td>
                  <td>
                    <div>
                      <p className="font-medium text-sm">{f.client}</p>
                      <p className="text-xs text-muted-foreground truncate max-w-[140px]">{f.objet}</p>
                    </div>
                  </td>
                  <td className="font-medium">{fmt(f.montantTTC)} MAD</td>
                  <td className="text-muted-foreground text-sm">{f.echeance}</td>
                  <td className="min-w-[140px]">
                    <ProgressPaiement facture={f} />
                  </td>
                  <td><span className={badgeStatut(st)}>{st}</span></td>
                  <td>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => setPaiementsTarget(f)}
                        className="p-1.5 rounded hover:bg-teal-50 text-teal-600 hover:text-teal-700 transition-colors"
                        title="Gérer les paiements"
                      >
                        <Banknote size={14} />
                      </button>
                      <button onClick={() => setApercuTarget(f)} className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors" title="Aperçu">
                        <Eye size={14} />
                      </button>
                      <button onClick={() => openEdit(f)} className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors" title="Modifier">
                        <Pencil size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* ── Formulaire ── */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingRef ? `Modifier ${editingRef}` : "Nouvelle facture"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-5 mt-2">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Client *</Label>
                <ClientSelector value={form.client} onChange={v => setForm(f => ({ ...f, client: v }))} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="objet">Objet *</Label>
                <Input id="objet" value={form.objet} onChange={e => setForm(f => ({ ...f, objet: e.target.value }))} required placeholder="Objet de la facture" />
              </div>
            </div>
            <div className="grid grid-cols-4 gap-4">
              <div className="space-y-1.5">
                <Label>Date d'émission</Label>
                <Input type="date" value={form.date} onChange={e => setForm(f => ({ ...f, date: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label>Date d'échéance</Label>
                <Input type="date" value={form.echeance} onChange={e => setForm(f => ({ ...f, echeance: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label>Statut</Label>
                <Select value={form.statut} onValueChange={v => setForm(f => ({ ...f, statut: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{STATUTS.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Mode paiement</Label>
                <Select value={form.paiement} onValueChange={v => setForm(f => ({ ...f, paiement: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{MODES_PAIEMENT.map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
            <Separator />
            <LignesEditor lignes={form.lignes} onChange={lignes => setForm(f => ({ ...f, lignes }))} />
            <TotauxBloc lignes={form.lignes} />
            <Separator />
            <div className="space-y-1.5">
              <Label>Notes / Conditions de paiement</Label>
              <Textarea value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} rows={2} placeholder="Conditions de règlement, RIB bancaire, pénalités de retard…" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Annuler</Button>
              <Button type="submit">{editingRef ? "Enregistrer les modifications" : "Créer la facture"}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* ── Aperçu ── */}
      {apercuTarget && (
        <ApercuDocument
          open={!!apercuTarget}
          onClose={() => setApercuTarget(null)}
          type="facture"
          header={{
            ref: apercuTarget.ref,
            client: apercuTarget.client,
            objet: apercuTarget.objet,
            date: apercuTarget.date,
            dateEcheance: apercuTarget.echeance,
            statut: apercuTarget.statut,
            notes: apercuTarget.notes,
          }}
          lignes={apercuTarget.lignes}
        />
      )}

      {/* ── Gestion paiements ── */}
      {paiementsTarget && (
        <PaiementsDialog
          facture={paiementsTarget}
          open={!!paiementsTarget}
          onClose={() => setPaiementsTarget(null)}
          onUpdate={handlePaiementUpdate}
        />
      )}
    </div>
  );
}
