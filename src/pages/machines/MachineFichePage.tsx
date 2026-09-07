import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft, Cpu, Clock, Gauge, Plus, Trash2, Package, Scissors, Wrench, X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PageLoader } from "@/components/PageLoader";
import { apiGet, apiPost, apiPut, apiDelete } from "@/lib/api";
import { toast } from "sonner";

// ─── Types ────────────────────────────────────────────────────────────────────

interface Produit { id: string; reference: string; nom: string; stockTotal?: number; unite?: string; }
interface Matiere { id: string; reference: string; designation: string; }
interface Projet { id: string; numero: string; nom: string; }

interface Composant {
  id: string; libelle: string; produitId?: string | null;
  dureeVieHeures?: number | null; heuresDepuisRemplacement: number;
  stockMini: number | string; notes?: string | null; actif: boolean;
  produit?: { id: string; reference: string; nom: string; stockActuel?: number | string } | null;
}
interface Recette {
  id: string; epaisseurMm: number; matiereLibre?: string | null;
  puissancePct?: number | null; vitesse?: number | null; passes: number;
  coutM2?: number | string | null; coutMinute?: number | string | null; notes?: string | null;
  matierePremiere?: { id: string; designation: string } | null;
}
interface Job {
  id: string; numero: string; titre: string; statut: string;
  quantite: number; surfaceM2?: number | null; tempsEstimeMin?: number | null; tempsReelMin?: number | null;
  projet?: { id: string; numero: string; nom: string } | null;
  createdAt: string;
}
interface MachineDetail {
  id: string; nom: string; type: string; modele?: string | null; marque?: string | null;
  numeroSerie?: string | null; localisation?: string | null; surfaceTravail?: string | null;
  puissance?: string | null; tauxHoraire: number | string; heuresUsage: number; actif: boolean;
  coutFeuille?: number | string | null; coutPiece?: number | string | null;
  notes?: string | null;
  composants: Composant[]; parametres: Recette[]; jobs: Job[];
}

const JOB_STATUTS = ["PLANIFIE", "EN_COURS", "TERMINE", "ANNULE"];
const JOB_BADGE: Record<string, string> = {
  PLANIFIE: "bg-muted text-muted-foreground",
  EN_COURS: "bg-blue-100 text-blue-700",
  TERMINE: "bg-emerald-100 text-emerald-700",
  ANNULE: "bg-red-100 text-red-700",
};

function fmtNum(n: number) {
  return new Intl.NumberFormat("fr-MA", { maximumFractionDigits: 1 }).format(n);
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function MachineFichePage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const { data: m, isLoading } = useQuery<MachineDetail>({
    queryKey: ["machine", id],
    queryFn: () => apiGet(`/api/machines/${id}`),
    enabled: !!id,
  });

  const invalidate = () => qc.invalidateQueries({ queryKey: ["machine", id] });

  if (isLoading) return <PageLoader />;
  if (!m) return (
    <div className="p-8 text-center">
      <p className="text-muted-foreground">Machine introuvable.</p>
      <Button variant="link" onClick={() => navigate("/production/machines")}>← Retour</Button>
    </div>
  );

  return (
    <div className="space-y-5">
      {/* En-tête */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate("/production/machines")} className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft size={16} /> Parc machines
          </button>
          <span className="text-muted-foreground/40">/</span>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center">
              <Cpu size={16} />
            </div>
            <div>
              <h1 className="text-lg font-bold leading-tight">{m.nom}</h1>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <span>{m.type}</span>
                {m.modele && <span>· {m.modele}</span>}
                {!m.actif && <Badge variant="destructive" className="text-[10px]">Inactive</Badge>}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Taux horaire", value: `${Number(m.tauxHoraire) || 0} DH/h`, icon: <Gauge size={16} className="text-indigo-600" /> },
          { label: "Heures cumulées", value: `${fmtNum(m.heuresUsage)} h`, icon: <Clock size={16} className="text-amber-600" /> },
          { label: "Composants", value: String(m.composants.length), icon: <Package size={16} className="text-teal-600" /> },
          { label: "Recettes découpe", value: String(m.parametres.length), icon: <Scissors size={16} className="text-purple-600" /> },
        ].map((s) => (
          <div key={s.label} className="rounded-xl border bg-card p-4 flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-muted flex items-center justify-center shrink-0">{s.icon}</div>
            <div>
              <p className="text-lg font-bold leading-none">{s.value}</p>
              <p className="text-xs text-muted-foreground mt-1">{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="bg-card border rounded-xl overflow-hidden">
        <Tabs defaultValue="infos">
          <TabsList className="w-full rounded-none border-b bg-muted/30 h-auto p-0 justify-start">
            {[
              { value: "infos", label: "Informations" },
              { value: "composants", label: `Composants (${m.composants.length})` },
              { value: "recettes", label: `Recettes (${m.parametres.length})` },
              { value: "jobs", label: `Jobs (${m.jobs.length})` },
            ].map((t) => (
              <TabsTrigger
                key={t.value} value={t.value}
                className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-background px-5 py-3 text-sm"
              >
                {t.label}
              </TabsTrigger>
            ))}
          </TabsList>

          <TabsContent value="infos" className="p-6">
            <dl className="grid grid-cols-2 md:grid-cols-3 gap-4 text-sm">
              {[
                ["Marque", m.marque],
                ["Modèle", m.modele],
                ["N° de série", m.numeroSerie],
                ["Surface de travail", m.surfaceTravail],
                ["Puissance", m.puissance],
                ["Localisation", m.localisation],
                ["Coût / feuille", m.coutFeuille != null ? `${Number(m.coutFeuille)} DH` : null],
                ["Coût / pièce", m.coutPiece != null ? `${Number(m.coutPiece)} DH` : null],
              ].map(([k, v]) => (
                <div key={k as string}>
                  <dt className="text-xs text-muted-foreground">{k}</dt>
                  <dd className="font-medium">{v || "—"}</dd>
                </div>
              ))}
            </dl>
            {m.notes && (
              <div className="mt-4 rounded-lg bg-muted/40 border p-4 text-sm text-muted-foreground">
                <p className="font-medium text-foreground mb-1">Notes</p>
                <p>{m.notes}</p>
              </div>
            )}
          </TabsContent>

          <TabsContent value="composants" className="p-6">
            <ComposantsTab machineId={m.id} composants={m.composants} onChange={invalidate} />
          </TabsContent>

          <TabsContent value="recettes" className="p-6">
            <RecettesTab machineId={m.id} recettes={m.parametres} onChange={invalidate} />
          </TabsContent>

          <TabsContent value="jobs" className="p-6">
            <JobsTab machineId={m.id} jobs={m.jobs} onChange={invalidate} />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}

// ─── Onglet Composants ───────────────────────────────────────────────────────

function ComposantsTab({ machineId, composants, onChange }: { machineId: string; composants: Composant[]; onChange: () => void }) {
  const [show, setShow] = useState(false);
  const [form, setForm] = useState({ libelle: "", produitId: "", dureeVieHeures: "", stockMini: "", notes: "" });
  const { data: produits } = useQuery({
    queryKey: ["produits-catalogue"],
    queryFn: () => apiGet<Produit[]>("/api/produits/catalogue"),
    enabled: show,
  });

  const addMut = useMutation({
    mutationFn: (body: Record<string, unknown>) => apiPost(`/api/machines/${machineId}/composants`, body),
    onSuccess: () => { toast.success("Composant ajouté"); setShow(false); setForm({ libelle: "", produitId: "", dureeVieHeures: "", stockMini: "", notes: "" }); onChange(); },
    onError: (e: Error) => toast.error(e.message),
  });
  const delMut = useMutation({
    mutationFn: (cid: string) => apiDelete(`/api/machines/${machineId}/composants/${cid}`),
    onSuccess: () => { toast.success("Composant supprimé"); onChange(); },
    onError: (e: Error) => toast.error(e.message),
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.libelle.trim()) { toast.error("Libellé requis"); return; }
    const body: Record<string, unknown> = { libelle: form.libelle.trim() };
    if (form.produitId) body.produitId = form.produitId;
    if (form.dureeVieHeures) body.dureeVieHeures = Number(form.dureeVieHeures);
    if (form.stockMini) body.stockMini = Number(form.stockMini);
    if (form.notes) body.notes = form.notes;
    addMut.mutate(body);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">Consommables et pièces d'usure (tube, lentille, fraises, plateau martyr…).</p>
        <Button size="sm" variant="outline" onClick={() => setShow((s) => !s)} className="gap-1.5">
          <Plus size={13} /> Ajouter
        </Button>
      </div>

      {show && (
        <form onSubmit={submit} className="rounded-lg border bg-muted/30 p-3 grid grid-cols-1 md:grid-cols-5 gap-2 items-end">
          <div className="space-y-1">
            <Label className="text-xs">Libellé *</Label>
            <Input value={form.libelle} onChange={(e) => setForm((f) => ({ ...f, libelle: e.target.value }))} placeholder="Tube laser 130W" className="h-8" />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Produit (stock)</Label>
            <select
              value={form.produitId}
              onChange={(e) => setForm((f) => ({ ...f, produitId: e.target.value }))}
              className="h-8 w-full px-2 rounded-md border bg-background text-xs outline-none focus:border-primary"
            >
              <option value="">—</option>
              {(produits ?? []).map((p) => <option key={p.id} value={p.id}>{p.reference} — {p.nom}</option>)}
            </select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Durée de vie (h)</Label>
            <Input type="number" min="0" value={form.dureeVieHeures} onChange={(e) => setForm((f) => ({ ...f, dureeVieHeures: e.target.value }))} className="h-8" />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Stock mini</Label>
            <Input type="number" min="0" value={form.stockMini} onChange={(e) => setForm((f) => ({ ...f, stockMini: e.target.value }))} className="h-8" />
          </div>
          <div className="flex gap-2">
            <Button type="submit" size="sm" disabled={addMut.isPending}>Ajouter</Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setShow(false)}><X size={14} /></Button>
          </div>
        </form>
      )}

      {composants.length === 0 ? (
        <p className="text-sm text-muted-foreground text-center py-8">Aucun composant.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-xs text-muted-foreground">
                <th className="text-left pb-2">Libellé</th>
                <th className="text-left pb-2">Produit lié</th>
                <th className="text-right pb-2">Stock</th>
                <th className="text-right pb-2">Usure</th>
                <th className="pb-2" />
              </tr>
            </thead>
            <tbody>
              {composants.map((c) => {
                const usurePct = c.dureeVieHeures ? Math.min(100, Math.round((c.heuresDepuisRemplacement / c.dureeVieHeures) * 100)) : null;
                return (
                  <tr key={c.id} className="border-t">
                    <td className="py-2 font-medium">{c.libelle}</td>
                    <td className="py-2 text-muted-foreground text-xs">
                      {c.produit ? `${c.produit.reference} — ${c.produit.nom}` : "—"}
                    </td>
                    <td className="py-2 text-right tabular-nums">
                      {c.produit ? Number(c.produit.stockActuel ?? 0) : "—"}
                    </td>
                    <td className="py-2 text-right tabular-nums">
                      {usurePct === null ? "—" : (
                        <span className={usurePct >= 90 ? "text-red-600 font-semibold" : usurePct >= 70 ? "text-amber-600" : ""}>
                          {usurePct}%
                        </span>
                      )}
                    </td>
                    <td className="py-2 text-right">
                      <button
                        onClick={() => { if (confirm(`Supprimer « ${c.libelle} » ?`)) delMut.mutate(c.id); }}
                        className="p-1 rounded hover:bg-destructive/10 text-destructive"
                      >
                        <Trash2 size={13} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ─── Onglet Recettes de découpe ──────────────────────────────────────────────

function RecettesTab({ machineId, recettes, onChange }: { machineId: string; recettes: Recette[]; onChange: () => void }) {
  const [show, setShow] = useState(false);
  const [form, setForm] = useState({
    matierePremiereId: "", matiereLibre: "", epaisseurMm: "",
    puissancePct: "", vitesse: "", passes: "1", coutM2: "", coutMinute: "", notes: "",
  });
  const { data: matieres } = useQuery({
    queryKey: ["matieres-catalogue"],
    queryFn: () => apiGet<Matiere[]>("/api/matieres/catalogue"),
    enabled: show,
  });

  const addMut = useMutation({
    mutationFn: (body: Record<string, unknown>) => apiPost("/api/decoupe", body),
    onSuccess: () => {
      toast.success("Recette ajoutée");
      setShow(false);
      setForm({ matierePremiereId: "", matiereLibre: "", epaisseurMm: "", puissancePct: "", vitesse: "", passes: "1", coutM2: "", coutMinute: "", notes: "" });
      onChange();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const delMut = useMutation({
    mutationFn: (rid: string) => apiDelete(`/api/decoupe/${rid}`),
    onSuccess: () => { toast.success("Recette supprimée"); onChange(); },
    onError: (e: Error) => toast.error(e.message),
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.matierePremiereId && !form.matiereLibre.trim()) { toast.error("Indiquez une matière"); return; }
    if (!(Number(form.epaisseurMm) > 0)) { toast.error("Épaisseur invalide"); return; }
    const body: Record<string, unknown> = { machineId, epaisseurMm: Number(form.epaisseurMm), passes: Number(form.passes) || 1 };
    if (form.matierePremiereId) body.matierePremiereId = form.matierePremiereId;
    if (form.matiereLibre.trim()) body.matiereLibre = form.matiereLibre.trim();
    (["puissancePct", "vitesse", "coutM2", "coutMinute"] as const).forEach((k) => { if (form[k]) body[k] = Number(form[k]); });
    if (form.notes) body.notes = form.notes;
    addMut.mutate(body);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">Réglages et coûts par matière × épaisseur. Le coût m² alimente la calculette du devis.</p>
        <Button size="sm" variant="outline" onClick={() => setShow((s) => !s)} className="gap-1.5">
          <Plus size={13} /> Ajouter
        </Button>
      </div>

      {show && (
        <form onSubmit={submit} className="rounded-lg border bg-muted/30 p-3 grid grid-cols-2 md:grid-cols-4 gap-2 items-end">
          <div className="space-y-1">
            <Label className="text-xs">Matière (fiche)</Label>
            <select
              value={form.matierePremiereId}
              onChange={(e) => setForm((f) => ({ ...f, matierePremiereId: e.target.value }))}
              className="h-8 w-full px-2 rounded-md border bg-background text-xs outline-none focus:border-primary"
            >
              <option value="">— texte libre —</option>
              {(matieres ?? []).map((mt) => <option key={mt.id} value={mt.id}>{mt.designation}</option>)}
            </select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">…ou matière libre</Label>
            <Input value={form.matiereLibre} onChange={(e) => setForm((f) => ({ ...f, matiereLibre: e.target.value }))} placeholder="MDF" className="h-8" disabled={!!form.matierePremiereId} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Épaisseur (mm) *</Label>
            <Input type="number" step="0.1" min="0" value={form.epaisseurMm} onChange={(e) => setForm((f) => ({ ...f, epaisseurMm: e.target.value }))} className="h-8" />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Passes</Label>
            <Input type="number" min="1" value={form.passes} onChange={(e) => setForm((f) => ({ ...f, passes: e.target.value }))} className="h-8" />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Puissance %</Label>
            <Input type="number" min="0" max="100" value={form.puissancePct} onChange={(e) => setForm((f) => ({ ...f, puissancePct: e.target.value }))} className="h-8" />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Vitesse (mm/min)</Label>
            <Input type="number" min="0" value={form.vitesse} onChange={(e) => setForm((f) => ({ ...f, vitesse: e.target.value }))} className="h-8" />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Coût (DH/m²)</Label>
            <Input type="number" step="0.01" min="0" value={form.coutM2} onChange={(e) => setForm((f) => ({ ...f, coutM2: e.target.value }))} className="h-8" />
          </div>
          <div className="flex gap-2">
            <Button type="submit" size="sm" disabled={addMut.isPending}>Ajouter</Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setShow(false)}><X size={14} /></Button>
          </div>
        </form>
      )}

      {recettes.length === 0 ? (
        <p className="text-sm text-muted-foreground text-center py-8">Aucune recette.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-xs text-muted-foreground">
                <th className="text-left pb-2">Matière</th>
                <th className="text-right pb-2">Ép. (mm)</th>
                <th className="text-right pb-2">Puiss.</th>
                <th className="text-right pb-2">Vitesse</th>
                <th className="text-right pb-2">Passes</th>
                <th className="text-right pb-2">DH/m²</th>
                <th className="pb-2" />
              </tr>
            </thead>
            <tbody>
              {recettes.map((r) => (
                <tr key={r.id} className="border-t">
                  <td className="py-2 font-medium">{r.matierePremiere?.designation || r.matiereLibre || "—"}</td>
                  <td className="py-2 text-right tabular-nums">{r.epaisseurMm}</td>
                  <td className="py-2 text-right tabular-nums">{r.puissancePct ?? "—"}</td>
                  <td className="py-2 text-right tabular-nums">{r.vitesse ?? "—"}</td>
                  <td className="py-2 text-right tabular-nums">{r.passes}</td>
                  <td className="py-2 text-right tabular-nums font-medium">{r.coutM2 != null ? Number(r.coutM2) : "—"}</td>
                  <td className="py-2 text-right">
                    <button
                      onClick={() => { if (confirm("Supprimer cette recette ?")) delMut.mutate(r.id); }}
                      className="p-1 rounded hover:bg-destructive/10 text-destructive"
                    >
                      <Trash2 size={13} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ─── Onglet Jobs ─────────────────────────────────────────────────────────────

function JobsTab({ machineId, jobs, onChange }: { machineId: string; jobs: Job[]; onChange: () => void }) {
  const [show, setShow] = useState(false);
  const [form, setForm] = useState({ titre: "", projetId: "", quantite: "1", surfaceM2: "", tempsEstimeMin: "" });
  const { data: projetsRes } = useQuery({
    queryKey: ["projets", "lite"],
    queryFn: () => apiGet<{ items: Projet[] }>("/api/projets?limit=200"),
    enabled: show,
  });

  const addMut = useMutation({
    mutationFn: (body: Record<string, unknown>) => apiPost("/api/machines/jobs", body),
    onSuccess: () => { toast.success("Job créé"); setShow(false); setForm({ titre: "", projetId: "", quantite: "1", surfaceM2: "", tempsEstimeMin: "" }); onChange(); },
    onError: (e: Error) => toast.error(e.message),
  });
  const patchMut = useMutation({
    mutationFn: ({ jobId, body }: { jobId: string; body: Record<string, unknown> }) => apiPut(`/api/machines/jobs/${jobId}`, body),
    onSuccess: () => { onChange(); },
    onError: (e: Error) => toast.error(e.message),
  });
  const delMut = useMutation({
    mutationFn: (jobId: string) => apiDelete(`/api/machines/jobs/${jobId}`),
    onSuccess: () => { toast.success("Job supprimé"); onChange(); },
    onError: (e: Error) => toast.error(e.message),
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.titre.trim()) { toast.error("Titre requis"); return; }
    const body: Record<string, unknown> = { machineId, titre: form.titre.trim(), quantite: Number(form.quantite) || 1 };
    if (form.projetId) body.projetId = form.projetId;
    if (form.surfaceM2) body.surfaceM2 = Number(form.surfaceM2);
    if (form.tempsEstimeMin) body.tempsEstimeMin = Number(form.tempsEstimeMin);
    addMut.mutate(body);
  };

  const setStatut = (job: Job, statut: string) => {
    const body: Record<string, unknown> = { statut };
    // Passage à TERMINE sans temps réel : reprendre le temps estimé pour créditer le compteur.
    if (statut === "TERMINE" && !job.tempsReelMin && job.tempsEstimeMin) body.tempsReelMin = job.tempsEstimeMin;
    patchMut.mutate({ jobId: job.id, body });
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">Jobs réalisés sur cette machine. Passer un job à « Terminé » crédite le compteur d'heures.</p>
        <Button size="sm" variant="outline" onClick={() => setShow((s) => !s)} className="gap-1.5">
          <Plus size={13} /> Nouveau job
        </Button>
      </div>

      {show && (
        <form onSubmit={submit} className="rounded-lg border bg-muted/30 p-3 grid grid-cols-2 md:grid-cols-5 gap-2 items-end">
          <div className="space-y-1">
            <Label className="text-xs">Titre *</Label>
            <Input value={form.titre} onChange={(e) => setForm((f) => ({ ...f, titre: e.target.value }))} placeholder="Découpe façade MDF" className="h-8" />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Projet</Label>
            <select
              value={form.projetId}
              onChange={(e) => setForm((f) => ({ ...f, projetId: e.target.value }))}
              className="h-8 w-full px-2 rounded-md border bg-background text-xs outline-none focus:border-primary"
            >
              <option value="">—</option>
              {(projetsRes?.items ?? []).map((p) => <option key={p.id} value={p.id}>{p.numero} — {p.nom}</option>)}
            </select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Quantité</Label>
            <Input type="number" min="1" value={form.quantite} onChange={(e) => setForm((f) => ({ ...f, quantite: e.target.value }))} className="h-8" />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Surface (m²)</Label>
            <Input type="number" step="0.01" min="0" value={form.surfaceM2} onChange={(e) => setForm((f) => ({ ...f, surfaceM2: e.target.value }))} className="h-8" />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Temps estimé (min)</Label>
            <Input type="number" min="0" value={form.tempsEstimeMin} onChange={(e) => setForm((f) => ({ ...f, tempsEstimeMin: e.target.value }))} className="h-8" />
          </div>
          <div className="flex gap-2 md:col-span-5">
            <Button type="submit" size="sm" disabled={addMut.isPending}>Créer le job</Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setShow(false)}>Annuler</Button>
          </div>
        </form>
      )}

      {jobs.length === 0 ? (
        <p className="text-sm text-muted-foreground text-center py-8">Aucun job.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-xs text-muted-foreground">
                <th className="text-left pb-2">N°</th>
                <th className="text-left pb-2">Titre</th>
                <th className="text-left pb-2">Projet</th>
                <th className="text-right pb-2">Tps réel (min)</th>
                <th className="text-left pb-2">Statut</th>
                <th className="pb-2" />
              </tr>
            </thead>
            <tbody>
              {jobs.map((j) => (
                <tr key={j.id} className="border-t">
                  <td className="py-2 font-mono text-xs">{j.numero}</td>
                  <td className="py-2 font-medium">{j.titre}</td>
                  <td className="py-2 text-muted-foreground text-xs">{j.projet ? j.projet.numero : "—"}</td>
                  <td className="py-2 text-right tabular-nums">{j.tempsReelMin ?? j.tempsEstimeMin ?? "—"}</td>
                  <td className="py-2">
                    <select
                      value={j.statut}
                      onChange={(e) => setStatut(j, e.target.value)}
                      className={`text-[11px] px-2 py-1 rounded-full border-0 font-medium outline-none ${JOB_BADGE[j.statut] ?? "bg-muted"}`}
                    >
                      {JOB_STATUTS.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </td>
                  <td className="py-2 text-right">
                    <button
                      onClick={() => { if (confirm(`Supprimer le job ${j.numero} ?`)) delMut.mutate(j.id); }}
                      className="p-1 rounded hover:bg-destructive/10 text-destructive"
                    >
                      <Trash2 size={13} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
