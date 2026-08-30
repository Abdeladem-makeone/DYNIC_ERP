import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { ShieldCheck, Plus, Users, Check, X, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { apiGet, apiPost, apiPut } from "@/lib/api";

// ─── Types ────────────────────────────────────────────────────────────────────

type PermissionLevel = "none" | "read" | "write" | "full";

type Role = {
  id: string;
  nom: string;
  description?: string | null;
  permissions: Record<string, PermissionLevel>;
};

type Employe = {
  id: string;
  nom: string;
  prenom: string;
  poste?: string | null;
  actif: boolean;
  role?: { id: string; nom: string } | null;
};

// ─── Constants ────────────────────────────────────────────────────────────────

const MODULES = [
  { key: "crm",        label: "CRM",        icon: "👥" },
  { key: "ventes",     label: "Ventes",      icon: "💼" },
  { key: "finance",    label: "Finance",     icon: "💰" },
  { key: "stock",      label: "Stock",       icon: "📦" },
  { key: "production", label: "Production",  icon: "🏭" },
  { key: "services",   label: "Services",    icon: "🔧" },
  { key: "projets",    label: "Projets",     icon: "🏗️" },
  { key: "equipe",     label: "Équipe",      icon: "👤" },
  { key: "parametres", label: "Paramètres",  icon: "⚙️" },
];

const LEVELS: PermissionLevel[] = ["none", "read", "write", "full"];

const LEVEL_CFG: Record<PermissionLevel, { label: string; color: string; bg: string; icon: React.ReactNode }> = {
  none:  { label: "Aucun",    color: "text-gray-400",  bg: "bg-gray-100",  icon: <X className="h-3 w-3" /> },
  read:  { label: "Lecture",  color: "text-blue-600",  bg: "bg-blue-50",   icon: <span className="text-xs">👁</span> },
  write: { label: "Écriture", color: "text-amber-600", bg: "bg-amber-50",  icon: <span className="text-xs">✏️</span> },
  full:  { label: "Complet",  color: "text-green-600", bg: "bg-green-50",  icon: <Check className="h-3 w-3" /> },
};

const ROLE_COLORS = [
  { bg: "bg-rose-50",   text: "text-rose-700",   border: "border-rose-200" },
  { bg: "bg-purple-50", text: "text-purple-700", border: "border-purple-200" },
  { bg: "bg-blue-50",   text: "text-blue-700",   border: "border-blue-200" },
  { bg: "bg-amber-50",  text: "text-amber-700",  border: "border-amber-200" },
  { bg: "bg-green-50",  text: "text-green-700",  border: "border-green-200" },
  { bg: "bg-gray-50",   text: "text-gray-700",   border: "border-gray-200" },
];

const getRoleColor = (idx: number) => ROLE_COLORS[idx % ROLE_COLORS.length];

// ─── New role form ────────────────────────────────────────────────────────────

function NewRoleForm({ onClose, onSave }: { onClose: () => void; onSave: (nom: string, description: string, permissions: Record<string, PermissionLevel>) => void }) {
  const allNone = Object.fromEntries(MODULES.map(m => [m.key, "none" as PermissionLevel]));
  const [nom, setNom] = useState("");
  const [description, setDescription] = useState("");
  const [permissions, setPermissions] = useState<Record<string, PermissionLevel>>(allNone);

  return (
    <>
      <div className="fixed inset-0 bg-black/30 z-40" onClick={onClose} />
      <div className="fixed top-0 right-0 h-full w-full max-w-md bg-white shadow-xl z-50 overflow-y-auto">
        <div className="flex items-center justify-between p-4 border-b border-border sticky top-0 bg-white">
          <h2 className="font-semibold">Nouveau rôle</h2>
          <button onClick={onClose}><X className="h-4 w-4" /></button>
        </div>
        <div className="p-4 space-y-4">
          <div>
            <Label className="text-xs">Nom du rôle *</Label>
            <Input className="mt-1" value={nom} onChange={e => setNom(e.target.value)} placeholder="ex: Technicien" />
          </div>
          <div>
            <Label className="text-xs">Description</Label>
            <Input className="mt-1" value={description} onChange={e => setDescription(e.target.value)} />
          </div>
          <div>
            <Label className="text-xs mb-2 block">Permissions par module</Label>
            <div className="space-y-2">
              {MODULES.map(mod => (
                <div key={mod.key} className="flex items-center gap-2">
                  <span className="text-sm w-28">{mod.icon} {mod.label}</span>
                  <div className="flex gap-1">
                    {LEVELS.map(l => {
                      const cfg = LEVEL_CFG[l];
                      const active = permissions[mod.key] === l;
                      return (
                        <button key={l}
                          onClick={() => setPermissions(p => ({ ...p, [mod.key]: l }))}
                          className={`px-2 py-1 rounded text-xs font-medium transition-colors ${active ? `${cfg.bg} ${cfg.color} ring-1 ring-current` : "bg-gray-100 text-gray-500 hover:bg-gray-200"}`}>
                          {cfg.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="sticky bottom-0 bg-white border-t border-border p-4 flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>Annuler</Button>
          <Button onClick={() => {
            if (!nom.trim()) { toast.error("Nom requis"); return; }
            onSave(nom.trim(), description, permissions);
          }}>Créer le rôle</Button>
        </div>
      </div>
    </>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────

export default function RolesPage() {
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showNewForm, setShowNewForm] = useState(false);

  const { data: roles = [] } = useQuery<Role[]>({
    queryKey: ["roles"],
    queryFn: () => apiGet("/api/roles"),
    onSuccess: (data) => {
      if (data.length > 0 && !selectedId) setSelectedId(data[0].id);
    },
  });

  const { data: employesData } = useQuery<{ items: Employe[] }>({
    queryKey: ["employes-roles"],
    queryFn: () => apiGet("/api/employes?limit=200"),
  });

  const employes = employesData?.items ?? [];

  const selected = roles.find(r => r.id === selectedId) ?? roles[0] ?? null;

  const createMut = useMutation({
    mutationFn: (data: { nom: string; description: string; permissions: Record<string, PermissionLevel> }) =>
      apiPost("/api/roles", data),
    onSuccess: (newRole: Role) => {
      queryClient.invalidateQueries({ queryKey: ["roles"] });
      setSelectedId(newRole.id);
      setShowNewForm(false);
      toast.success(`Rôle "${newRole.nom}" créé`);
    },
    onError: () => toast.error("Erreur lors de la création"),
  });

  const updatePermMut = useMutation({
    mutationFn: ({ id, permissions }: { id: string; permissions: Record<string, PermissionLevel> }) =>
      apiPut(`/api/roles/${id}`, { permissions }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["roles"] });
    },
    onError: () => toast.error("Erreur lors de la mise à jour"),
  });

  const handlePermChange = (modKey: string, level: PermissionLevel) => {
    if (!selected) return;
    const newPerms = { ...selected.permissions, [modKey]: level };
    updatePermMut.mutate({ id: selected.id, permissions: newPerms });
  };

  const getEmployeCount = (roleId: string) =>
    employes.filter(e => e.role?.id === roleId).length;

  return (
    <div className="p-6 space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-primary" />Rôles & Permissions
          </h1>
          <p className="text-sm text-muted-foreground">{roles.length} rôles définis · Contrôle d'accès par module</p>
        </div>
        <Button size="sm" onClick={() => setShowNewForm(true)}>
          <Plus className="h-4 w-4 mr-1" />Nouveau rôle
        </Button>
      </div>

      {/* Info banner */}
      <div className="flex items-start gap-2 bg-blue-50 border border-blue-200 rounded-lg p-3 text-sm text-blue-800">
        <Info className="h-4 w-4 mt-0.5 flex-shrink-0" />
        <p>Cliquez sur un niveau pour modifier l'accès d'un rôle. Les modifications sont appliquées immédiatement.</p>
      </div>

      <div className="grid grid-cols-[280px_1fr] gap-4">
        {/* Left: Role list */}
        <div className="space-y-2">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide px-1">Rôles disponibles</p>
          {roles.map((r, idx) => {
            const clr = getRoleColor(idx);
            const count = getEmployeCount(r.id);
            const isSelected = r.id === selected?.id;
            return (
              <button key={r.id} onClick={() => setSelectedId(r.id)}
                className={`w-full text-left p-3 rounded-lg border transition-all ${isSelected ? `${clr.bg} ${clr.border} shadow-sm` : "bg-white border-border hover:bg-muted/20"}`}>
                <div className="flex items-center justify-between">
                  <span className={`font-semibold text-sm ${isSelected ? clr.text : ""}`}>{r.nom}</span>
                  <span className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full ${isSelected ? `${clr.bg} ${clr.text}` : "bg-muted text-muted-foreground"}`}>
                    <Users className="h-3 w-3" />{count}
                  </span>
                </div>
                {r.description && (
                  <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{r.description}</p>
                )}
              </button>
            );
          })}
        </div>

        {/* Right: Permissions matrix */}
        {selected && (() => {
          const roleIdx = roles.findIndex(r => r.id === selected.id);
          const clr = getRoleColor(roleIdx);
          const roleEmployes = employes.filter(e => e.role?.id === selected.id && e.actif);
          return (
            <div className="bg-white rounded-lg border border-border overflow-hidden">
              {/* Role header */}
              <div className={`p-4 border-b border-border ${clr.bg}`}>
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className={`font-bold text-lg ${clr.text}`}>{selected.nom}</h2>
                    {selected.description && <p className="text-sm text-muted-foreground">{selected.description}</p>}
                  </div>
                  <div className="text-right">
                    <p className="text-2xl font-bold">{getEmployeCount(selected.id)}</p>
                    <p className="text-xs text-muted-foreground">employé(s) avec ce rôle</p>
                  </div>
                </div>
                {roleEmployes.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1">
                    {roleEmployes.map(e => (
                      <span key={e.id} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/60 text-xs font-medium">
                        {e.prenom[0]}{e.nom[0]} {e.prenom} {e.nom}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Legend */}
              <div className="px-4 py-2 border-b border-border bg-muted/10 flex items-center gap-4">
                <span className="text-xs text-muted-foreground font-medium">Niveaux :</span>
                {LEVELS.map(l => {
                  const cfg = LEVEL_CFG[l];
                  return (
                    <span key={l} className={`inline-flex items-center gap-1 text-xs ${cfg.color}`}>
                      {cfg.icon} {cfg.label}
                    </span>
                  );
                })}
              </div>

              {/* Permissions grid */}
              <div className="divide-y divide-border">
                {MODULES.map(mod => {
                  const current = (selected.permissions[mod.key] as PermissionLevel) ?? "none";
                  return (
                    <div key={mod.key} className="flex items-center px-4 py-3 hover:bg-muted/10 transition-colors">
                      <div className="w-40 flex items-center gap-2">
                        <span className="text-base">{mod.icon}</span>
                        <span className="text-sm font-medium">{mod.label}</span>
                      </div>
                      <div className="flex gap-2 flex-1">
                        {LEVELS.map(level => {
                          const cfg = LEVEL_CFG[level];
                          const isActive = current === level;
                          return (
                            <button key={level}
                              onClick={() => handlePermChange(mod.key, level)}
                              className={`flex-1 py-2 rounded-lg text-xs font-medium transition-all flex items-center justify-center gap-1.5 border
                                ${isActive
                                  ? `${cfg.bg} ${cfg.color} border-current shadow-sm scale-[1.02]`
                                  : "bg-white border-border text-muted-foreground hover:border-gray-300 hover:bg-muted/30"
                                }`}>
                              {cfg.icon}
                              <span>{cfg.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Summary */}
              <div className="p-4 border-t border-border bg-muted/10">
                <div className="grid grid-cols-4 gap-2 text-center">
                  {LEVELS.map(l => {
                    const cnt = Object.values(selected.permissions).filter(p => p === l).length;
                    const cfg = LEVEL_CFG[l];
                    return (
                      <div key={l} className={`rounded-lg p-2 ${cfg.bg}`}>
                        <p className={`text-lg font-bold ${cfg.color}`}>{cnt}</p>
                        <p className={`text-xs ${cfg.color}`}>{cfg.label}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })()}
      </div>

      {/* Attribution table */}
      <div className="bg-white rounded-lg border border-border overflow-hidden">
        <div className="p-4 border-b border-border">
          <h3 className="font-semibold">Attribution des rôles</h3>
          <p className="text-xs text-muted-foreground">Chaque employé actif est associé à un rôle qui définit ses droits d'accès</p>
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border bg-muted/20">
              <th className="text-left p-3 text-xs font-medium text-muted-foreground">Employé</th>
              <th className="text-left p-3 text-xs font-medium text-muted-foreground">Poste</th>
              <th className="text-left p-3 text-xs font-medium text-muted-foreground">Rôle</th>
              {MODULES.slice(0, 6).map(m => (
                <th key={m.key} className="text-center p-3 text-xs font-medium text-muted-foreground">{m.label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {employes.filter(e => e.actif).map((e, idx) => {
              const role = roles.find(r => r.id === e.role?.id);
              const clr = getRoleColor(roles.findIndex(r => r.id === e.role?.id));
              return (
                <tr key={e.id} className="border-b border-border last:border-0">
                  <td className="p-3 font-medium">{e.prenom} {e.nom}</td>
                  <td className="p-3 text-muted-foreground text-xs">{e.poste ?? "—"}</td>
                  <td className="p-3">
                    {e.role ? (
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${clr.bg} ${clr.text}`}>{e.role.nom}</span>
                    ) : (
                      <span className="text-muted-foreground text-xs">—</span>
                    )}
                  </td>
                  {MODULES.slice(0, 6).map(mod => {
                    const perm = (role?.permissions[mod.key] as PermissionLevel) ?? "none";
                    const cfg = LEVEL_CFG[perm];
                    return (
                      <td key={mod.key} className="p-3 text-center">
                        <span className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-xs ${cfg.bg} ${cfg.color}`}>
                          {cfg.icon}
                        </span>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
            {employes.filter(e => e.actif).length === 0 && (
              <tr><td colSpan={9} className="p-4 text-center text-muted-foreground text-sm">Aucun employé actif</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {showNewForm && (
        <NewRoleForm
          onClose={() => setShowNewForm(false)}
          onSave={(nom, description, permissions) =>
            createMut.mutate({ nom, description, permissions })
          }
        />
      )}
    </div>
  );
}
