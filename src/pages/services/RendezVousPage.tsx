import { useState } from "react";
import { Clock, MapPin, User } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const initialRdvs = [
  { heure: "09:00", duree: "1h", titre: "Réunion briefing - Maroc Telecom", lieu: "Siège IAM, Rabat", contact: "Youssef Alami", type: "Client" },
  { heure: "10:30", duree: "30min", titre: "Point production panneaux LED", lieu: "Atelier DYNIC, Salé", contact: "Équipe production", type: "Interne" },
  { heure: "12:00", duree: "1h30", titre: "Déjeuner commercial - BMCE Bank", lieu: "Restaurant La Table, Rabat", contact: "Karim Idrissi", type: "Client" },
  { heure: "14:30", duree: "1h", titre: "Validation maquettes Inwi", lieu: "Visioconférence", contact: "Mohamed Berrada", type: "Client" },
  { heure: "16:00", duree: "45min", titre: "Revue projet stand OCP", lieu: "Bureau DYNIC, Salé", contact: "Nadia Hakimi", type: "Interne" },
];

const defaultForm = { heure: "", duree: "1h", titre: "", lieu: "", contact: "", type: "Client" };

export default function RendezVousPage() {
  const [rdvs, setRdvs] = useState(initialRdvs);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(defaultForm);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const sorted = [...rdvs, { ...form }].sort((a, b) => a.heure.localeCompare(b.heure));
    setRdvs(sorted);
    setOpen(false);
    setForm(defaultForm);
  };

  return (
    <div>
      <div className="module-header">
        <h1 className="module-title">Rendez-vous</h1>
        <div className="flex items-center gap-3">
          <span className="text-sm text-muted-foreground font-medium">Lundi 31 mars 2026</span>
          <button
            onClick={() => setOpen(true)}
            className="px-4 py-2 bg-primary text-primary-foreground text-sm font-medium rounded-lg hover:opacity-90 transition-opacity"
          >
            + Nouveau RDV
          </button>
        </div>
      </div>
      <div className="space-y-3">
        {rdvs.map((r, i) => (
          <div key={i} className="bg-card rounded-xl border p-5 flex items-start gap-5 hover:shadow-sm transition-shadow">
            <div className="text-center min-w-[60px]">
              <p className="text-lg font-bold text-primary">{r.heure}</p>
              <p className="text-xs text-muted-foreground">{r.duree}</p>
            </div>
            <div className="flex-1">
              <h3 className="font-semibold text-foreground">{r.titre}</h3>
              <div className="flex flex-wrap gap-4 mt-2 text-sm text-muted-foreground">
                <span className="flex items-center gap-1"><MapPin size={13} />{r.lieu}</span>
                <span className="flex items-center gap-1"><User size={13} />{r.contact}</span>
                <span className="flex items-center gap-1"><Clock size={13} />{r.duree}</span>
              </div>
            </div>
            <span className={r.type === "Client" ? "badge-primary" : "badge-info"}>{r.type}</span>
          </div>
        ))}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Nouveau rendez-vous</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4 mt-2">
            <div className="space-y-1.5">
              <Label htmlFor="titre">Titre *</Label>
              <Input id="titre" value={form.titre} onChange={e => setForm({ ...form, titre: e.target.value })} required placeholder="Objet du rendez-vous" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="heure">Heure *</Label>
                <Input id="heure" type="time" value={form.heure} onChange={e => setForm({ ...form, heure: e.target.value })} required />
              </div>
              <div className="space-y-1.5">
                <Label>Durée</Label>
                <Select value={form.duree} onValueChange={v => setForm({ ...form, duree: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="15min">15 min</SelectItem>
                    <SelectItem value="30min">30 min</SelectItem>
                    <SelectItem value="45min">45 min</SelectItem>
                    <SelectItem value="1h">1h</SelectItem>
                    <SelectItem value="1h30">1h30</SelectItem>
                    <SelectItem value="2h">2h</SelectItem>
                    <SelectItem value="3h">3h</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="lieu">Lieu *</Label>
              <Input id="lieu" value={form.lieu} onChange={e => setForm({ ...form, lieu: e.target.value })} required placeholder="Adresse ou Visioconférence" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="contact">Contact *</Label>
                <Input id="contact" value={form.contact} onChange={e => setForm({ ...form, contact: e.target.value })} required placeholder="Nom du participant" />
              </div>
              <div className="space-y-1.5">
                <Label>Type</Label>
                <Select value={form.type} onValueChange={v => setForm({ ...form, type: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Client">Client</SelectItem>
                    <SelectItem value="Interne">Interne</SelectItem>
                  </SelectContent>
                </Select>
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
