import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  FileText, Download, Calendar, Search,
  TrendingUp, Wrench, FolderOpen, Package, Users, DollarSign, Eye,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { apiGet } from "@/lib/api";

// ─── Types ────────────────────────────────────────────────────────────────────

interface RapportTemplate {
  id: string;
  titre: string;
  description: string;
  module: string;
  icon: string;
  derniereGen: string;
}

// ─── Static data ──────────────────────────────────────────────────────────────

const fmt = (n: number) =>
  n >= 1000000 ? `${(n / 1000000).toFixed(2)} M`
  : n >= 1000  ? `${(n / 1000).toFixed(0)} K`
  : String(n);

const MONTHLY_DATA = [
  { mois: "Oct 25", ca: 420000, depenses: 262000, marge: 158000 },
  { mois: "Nov 25", ca: 385000, depenses: 248000, marge: 137000 },
  { mois: "Déc 25", ca: 458000, depenses: 285000, marge: 173000 },
  { mois: "Jan 26", ca: 525000, depenses: 312000, marge: 213000 },
  { mois: "Fév 26", ca: 492000, depenses: 298000, marge: 194000 },
  { mois: "Mar 26", ca: 582000, depenses: 342000, marge: 240000 },
];

const RAPPORT_TEMPLATES: RapportTemplate[] = [
  { id: "ca-mensuel",          titre: "CA mensuel",                    description: "Chiffre d'affaires par mois avec comparaison N-1",               module: "Finance",  icon: "💰", derniereGen: "2026-04-01" },
  { id: "marges",              titre: "Analyse des marges",            description: "Marge brute par client, projet et type de prestation",           module: "Finance",  icon: "📊", derniereGen: "2026-04-01" },
  { id: "tresorerie",          titre: "État de trésorerie",            description: "Entrées/sorties de cash, solde bancaire prévisionnel",           module: "Finance",  icon: "🏦", derniereGen: "2026-03-31" },
  { id: "bilan-depenses",      titre: "Bilan dépenses",                description: "Notes de frais par catégorie, par employé et par projet",        module: "Finance",  icon: "💸", derniereGen: "2026-04-03" },
  { id: "interventions-tech",  titre: "Interventions par technicien",  description: "Charge, type et durée des interventions par technicien",         module: "Services", icon: "🔧", derniereGen: "2026-04-03" },
  { id: "sav-kpi",             titre: "KPI SAV",                       description: "Taux résolution, délai moyen, tickets par client",               module: "Services", icon: "🎫", derniereGen: "2026-04-02" },
  { id: "rentabilite-projets", titre: "Rentabilité projets",           description: "Budget vs réel, marge, coûts MO et matériaux par projet",        module: "Projets",  icon: "🏗️", derniereGen: "2026-04-03" },
  { id: "suivi-taches",        titre: "Suivi tâches",                  description: "Avancement, retards et charge par employé",                      module: "Projets",  icon: "✅", derniereGen: "2026-04-02" },
  { id: "inventaire",          titre: "Inventaire complet",            description: "Stocks, valeur, seuil min et rotation par article",              module: "Stock",    icon: "📦", derniereGen: "2026-04-01" },
  { id: "mouvements-stock",    titre: "Mouvements de stock",           description: "Entrées/sorties par article et période",                         module: "Stock",    icon: "🔄", derniereGen: "2026-04-03" },
  { id: "presence",            titre: "Rapport de présence",           description: "Pointage, retards, absences et congés par employé",              module: "Équipe",   icon: "🕐", derniereGen: "2026-04-03" },
  { id: "cout-mo",             titre: "Coût main d'œuvre",             description: "Heures travaillées et coût par employé et par projet",           module: "Équipe",   icon: "👷", derniereGen: "2026-04-02" },
  { id: "pipeline-crm",        titre: "Pipeline commercial",           description: "Devis par statut, taux conversion, CA prévisionnel",             module: "CRM",      icon: "🎯", derniereGen: "2026-04-01" },
  { id: "top-clients",         titre: "Top clients",                   description: "Classement clients par CA, fréquence et type de prestation",     module: "CRM",      icon: "👥", derniereGen: "2026-03-31" },
];

// ─── Constants ────────────────────────────────────────────────────────────────

const MODULE_ICONS: Record<string, React.ReactNode> = {
  Finance:    <DollarSign className="h-4 w-4" />,
  Services:   <Wrench className="h-4 w-4" />,
  Projets:    <FolderOpen className="h-4 w-4" />,
  Stock:      <Package className="h-4 w-4" />,
  Équipe:     <Users className="h-4 w-4" />,
  CRM:        <TrendingUp className="h-4 w-4" />,
};

const MODULE_COLORS: Record<string, string> = {
  Finance:  "bg-green-50 text-green-700 border-green-200",
  Services: "bg-amber-50 text-amber-700 border-amber-200",
  Projets:  "bg-purple-50 text-purple-700 border-purple-200",
  Stock:    "bg-orange-50 text-orange-700 border-orange-200",
  Équipe:   "bg-rose-50 text-rose-700 border-rose-200",
  CRM:      "bg-blue-50 text-blue-700 border-blue-200",
};

const MODULES_LIST = ["Tous", "Finance", "CRM", "Services", "Projets", "Stock", "Équipe"];

// ─── Preview modal ────────────────────────────────────────────────────────────

function PreviewModal({ r, onClose }: { r: RapportTemplate; onClose: () => void }) {
  // Finance: CA mensuel — static data
  if (r.id === "ca-mensuel") {
    const columns = ["Mois", "CA (MAD)", "Dépenses (MAD)", "Marge (MAD)", "Marge %"];
    const rows = MONTHLY_DATA.map(m => [
      m.mois,
      m.ca.toLocaleString("fr-MA"),
      m.depenses.toLocaleString("fr-MA"),
      m.marge.toLocaleString("fr-MA"),
      `${Math.round((m.marge / m.ca) * 100)}%`,
    ]);
    return <PreviewTable r={r} onClose={onClose} columns={columns} rows={rows} />;
  }
  return <PreviewApiModal r={r} onClose={onClose} />;
}

// Static preview table (finance/CA)
function PreviewTable({ r, onClose, columns, rows }: {
  r: RapportTemplate; onClose: () => void;
  columns: string[]; rows: (string | number)[][];
}) {
  return <PreviewLayout r={r} onClose={onClose} rowCount={rows.length} columns={columns} rows={rows} />;
}

// API-based preview
function PreviewApiModal({ r, onClose }: { r: RapportTemplate; onClose: () => void }) {
  const { data: projets, isLoading: loadingP } = useQuery<{ items: { id: string; ref: string; nom: string; client?: { nom: string } | null; budget: number; statut: string; avancement: number }[] }>({
    queryKey: ["preview-projets"],
    queryFn: () => apiGet("/api/projets?limit=100"),
    enabled: r.module === "Projets" || r.id === "rentabilite-projets",
  });

  const { data: interventions, isLoading: loadingI } = useQuery<{ items: { id: string; employe?: { nom: string; prenom: string } | null; type: string; statut: string; duree?: number | null }[] }>({
    queryKey: ["preview-interventions"],
    queryFn: () => apiGet("/api/interventions?limit=500"),
    enabled: r.id === "interventions-tech",
  });

  const { data: employes, isLoading: loadingE } = useQuery<{ items: { id: string; nom: string; prenom: string; poste?: string | null; actif: boolean }[] }>({
    queryKey: ["preview-employes"],
    queryFn: () => apiGet("/api/employes?limit=200"),
    enabled: r.module === "Équipe",
  });

  const { data: clients, isLoading: loadingC } = useQuery<{ items: { id: string; nom: string; ca?: string | null; statut: string }[] }>({
    queryKey: ["preview-clients"],
    queryFn: () => apiGet("/api/clients?limit=200"),
    enabled: r.id === "top-clients" || r.id === "pipeline-crm",
  });

  const { data: devis, isLoading: loadingD } = useQuery<{ items: { id: string; ref: string; statut: string; client?: { nom: string } | null; montantTTC?: number | null }[] }>({
    queryKey: ["preview-devis"],
    queryFn: () => apiGet("/api/devis?limit=200"),
    enabled: r.id === "pipeline-crm",
  });

  const isLoading = loadingP || loadingI || loadingE || loadingC || loadingD;

  if (isLoading) {
    return (
      <PreviewLayout r={r} onClose={onClose} rowCount={0} columns={["Chargement..."]} rows={[]} loading />
    );
  }

  let columns: string[] = [];
  let rows: (string | number)[][] = [];

  if (r.id === "rentabilite-projets" && projets) {
    columns = ["Réf", "Nom", "Client", "Budget", "Avancement", "Statut"];
    rows = projets.items.map(p => [
      p.ref, p.nom.slice(0, 30), p.client?.nom ?? "—",
      p.budget.toLocaleString("fr-MA") + " MAD",
      `${p.avancement}%`,
      p.statut,
    ]);
  } else if (r.id === "interventions-tech" && interventions) {
    const byTech: Record<string, typeof interventions.items> = {};
    interventions.items.forEach(i => {
      const key = i.employe ? `${i.employe.prenom} ${i.employe.nom}` : "Non assigné";
      (byTech[key] ??= []).push(i);
    });
    columns = ["Technicien", "Nb interventions", "Terminées", "En cours", "Durée moy. (h)"];
    rows = Object.entries(byTech).map(([tech, list]) => [
      tech,
      list.length,
      list.filter(i => i.statut === "TERMINEE").length,
      list.filter(i => i.statut === "EN_COURS").length,
      list.length > 0
        ? (list.reduce((s, i) => s + (i.duree ?? 1), 0) / list.length).toFixed(1)
        : "0",
    ]);
  } else if (r.module === "Équipe" && employes) {
    columns = ["Employé", "Poste", "Statut"];
    rows = employes.items.map(e => [
      `${e.prenom} ${e.nom}`, e.poste ?? "—", e.actif ? "Actif" : "Inactif",
    ]);
  } else if (r.id === "top-clients" && clients) {
    columns = ["Nom", "Statut", "CA"];
    rows = clients.items.map(c => [c.nom, c.statut, c.ca ?? "—"]);
  } else if (r.id === "pipeline-crm" && devis) {
    const byStatut: Record<string, number> = {};
    devis.items.forEach(d => { byStatut[d.statut] = (byStatut[d.statut] ?? 0) + 1; });
    columns = ["Statut", "Nombre de devis"];
    rows = Object.entries(byStatut).map(([s, n]) => [s, n]);
  } else {
    columns = ["Information"];
    rows = [["Aperçu non disponible pour ce rapport"]];
  }

  return <PreviewLayout r={r} onClose={onClose} rowCount={rows.length} columns={columns} rows={rows} />;
}

function PreviewLayout({ r, onClose, rowCount, columns, rows, loading }: {
  r: RapportTemplate; onClose: () => void;
  rowCount: number; columns: string[]; rows: (string | number)[][];
  loading?: boolean;
}) {
  return (
    <>
      <div className="fixed inset-0 bg-black/40 z-40" onClick={onClose} />
      <div className="fixed inset-8 bg-white rounded-xl shadow-2xl z-50 overflow-hidden flex flex-col">
        <div className="flex items-center justify-between p-4 border-b border-border">
          <div className="flex items-center gap-3">
            <span className="text-2xl">{r.icon}</span>
            <div>
              <h2 className="font-bold">{r.titre}</h2>
              <p className="text-xs text-muted-foreground">{r.description}</p>
            </div>
          </div>
          <div className="flex gap-2">
            <Button size="sm" variant="outline"><Download className="h-3.5 w-3.5 mr-1" />Excel</Button>
            <Button size="sm"><Download className="h-3.5 w-3.5 mr-1" />PDF</Button>
            <button onClick={onClose} className="p-2 rounded hover:bg-muted ml-2">✕</button>
          </div>
        </div>
        <div className="flex-1 overflow-auto p-4">
          {loading ? (
            <div className="flex items-center justify-center h-full text-muted-foreground text-sm">
              Chargement des données...
            </div>
          ) : (
            <>
              <div className="text-xs text-muted-foreground mb-3">
                {rowCount} ligne(s) · Généré le {new Date().toLocaleDateString("fr-MA")}
              </div>
              <table className="w-full text-sm border border-border rounded-lg overflow-hidden">
                <thead>
                  <tr className="bg-muted/40">
                    {columns.map((c, i) => (
                      <th key={i} className="text-left p-2.5 text-xs font-medium text-muted-foreground border-b border-border whitespace-nowrap">{c}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, ri) => (
                    <tr key={ri} className="border-b border-border last:border-0 hover:bg-muted/10">
                      {row.map((cell, ci) => (
                        <td key={ci} className="p-2.5 text-xs whitespace-nowrap">{cell}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
        </div>
      </div>
    </>
  );
}

// ─── Report card ──────────────────────────────────────────────────────────────

function ReportCard({ r, onPreview }: { r: RapportTemplate; onPreview: (r: RapportTemplate) => void }) {
  const clr = MODULE_COLORS[r.module] ?? "bg-gray-50 text-gray-700 border-gray-200";

  const handleExport = (format: "pdf" | "excel") => {
    toast.success(`Export ${format.toUpperCase()} : ${r.titre}`, {
      description: "Génération en cours... (simulation)",
    });
  };

  return (
    <div className="bg-white rounded-xl border border-border p-4 flex flex-col gap-3 hover:shadow-sm transition-shadow">
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-2">
          <span className="text-2xl">{r.icon}</span>
          <span className={`px-2 py-0.5 rounded-full text-xs font-medium border ${clr}`}>{r.module}</span>
        </div>
        <p className="text-xs text-muted-foreground flex items-center gap-1">
          <Calendar className="h-3 w-3" />{r.derniereGen}
        </p>
      </div>
      <div>
        <h3 className="font-semibold text-sm">{r.titre}</h3>
        <p className="text-xs text-muted-foreground mt-0.5">{r.description}</p>
      </div>
      <div className="flex gap-2 pt-1 border-t border-border">
        <Button size="sm" variant="outline" className="flex-1 text-xs h-7" onClick={() => onPreview(r)}>
          <Eye className="h-3 w-3 mr-1" />Aperçu
        </Button>
        <Button size="sm" variant="outline" className="flex-1 text-xs h-7" onClick={() => handleExport("excel")}>
          <Download className="h-3 w-3 mr-1" />Excel
        </Button>
        <Button size="sm" className="flex-1 text-xs h-7" onClick={() => handleExport("pdf")}>
          <Download className="h-3 w-3 mr-1" />PDF
        </Button>
      </div>
    </div>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────

export default function RapportsPage() {
  const [search, setSearch]       = useState("");
  const [filterModule, setFilter] = useState("Tous");
  const [preview, setPreview]     = useState<RapportTemplate | null>(null);

  const filtered = RAPPORT_TEMPLATES.filter(r => {
    if (filterModule !== "Tous" && r.module !== filterModule) return false;
    if (search && !r.titre.toLowerCase().includes(search.toLowerCase()) &&
        !r.description.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const grouped = MODULES_LIST.slice(1).reduce((acc, mod) => {
    const items = filtered.filter(r => r.module === mod);
    if (items.length > 0) acc[mod] = items;
    return acc;
  }, {} as Record<string, RapportTemplate[]>);

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2">
            <FileText className="h-5 w-5 text-primary" />Rapports
          </h1>
          <p className="text-sm text-muted-foreground">{RAPPORT_TEMPLATES.length} rapports disponibles · Export PDF & Excel</p>
        </div>
        <Button>
          <Download className="h-4 w-4 mr-1" />Exporter tout
        </Button>
      </div>

      <div className="flex gap-2">
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <Input className="pl-8 h-9" placeholder="Rechercher un rapport..." value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <div className="flex gap-1 bg-muted rounded-lg p-1">
          {MODULES_LIST.map(m => (
            <button key={m} onClick={() => setFilter(m)}
              className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${filterModule === m ? "bg-white shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"}`}>
              {m}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-6 gap-3">
        {MODULES_LIST.slice(1).map(mod => {
          const count = RAPPORT_TEMPLATES.filter(r => r.module === mod).length;
          const clr = MODULE_COLORS[mod] ?? "bg-gray-50 text-gray-700 border-gray-200";
          return (
            <button key={mod} onClick={() => setFilter(filterModule === mod ? "Tous" : mod)}
              className={`rounded-lg border p-3 text-center transition-all hover:shadow-sm ${filterModule === mod ? clr : "bg-white border-border"}`}>
              <div className="flex justify-center mb-1">{MODULE_ICONS[mod]}</div>
              <p className="text-lg font-bold">{count}</p>
              <p className="text-xs text-muted-foreground">{mod}</p>
            </button>
          );
        })}
      </div>

      {filterModule === "Tous" ? (
        Object.entries(grouped).map(([mod, items]) => (
          <div key={mod}>
            <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg mb-3 ${MODULE_COLORS[mod]}`}>
              {MODULE_ICONS[mod]}
              <span className="text-sm font-semibold">{mod}</span>
              <span className="text-xs opacity-70">({items.length})</span>
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {items.map(r => <ReportCard key={r.id} r={r} onPreview={setPreview} />)}
            </div>
          </div>
        ))
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filtered.map(r => <ReportCard key={r.id} r={r} onPreview={setPreview} />)}
        </div>
      )}

      {filtered.length === 0 && (
        <div className="text-center py-12 text-muted-foreground">
          <FileText className="h-8 w-8 mx-auto mb-2 opacity-30" />
          <p>Aucun rapport trouvé</p>
        </div>
      )}

      {preview && <PreviewModal r={preview} onClose={() => setPreview(null)} />}
    </div>
  );
}
