import { useState, useRef, useEffect } from "react";
import { useLocation, Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { apiGet } from "@/lib/api";
import {
  TrendingUp, Users, FileText, ShoppingCart,
  Receipt, Banknote, Wallet, PiggyBank, BookOpen,
  Package, Box, Warehouse, Truck, Factory, Cpu,
  Wrench, CalendarDays, Headphones,
  FolderKanban, CheckSquare, Clock,
  BarChart2, LayoutDashboard, Target,
  UserCheck, Shield,
  Building2, Percent, Plug, FolderOpen,
  ChevronDown, ChevronLeft, ChevronRight,
  Settings, Layers, SlidersHorizontal, TrendingDown, History, ClipboardList,
} from "lucide-react";

// ─── Types ────────────────────────────────────────────────────────────────────

interface NavItem { title: string; path: string; icon: React.ElementType; badge?: string; moduleKey?: string; }
interface NavGroup {
  id: string;
  label: string;
  icon: React.ElementType;
  color: string;
  bgColor: string;
  items: NavItem[];
  moduleKey?: string; // si défini, le groupe n'est visible que si Company.modules[moduleKey] === true
}

// ─── Menu complet (structure corrigée) ────────────────────────────────────────

const ALL_GROUPS: NavGroup[] = [
  {
    id: "crm", label: "CRM & VENTES", icon: TrendingUp,
    color: "text-blue-500", bgColor: "bg-blue-500/10",
    items: [
      { title: "Pipeline",  path: "/pipeline",       icon: BarChart2 },
      { title: "Clients",   path: "/vente/crm",      icon: Users },
      { title: "Devis",     path: "/vente/devis",    icon: FileText },
      { title: "Commandes", path: "/vente/commandes", icon: ShoppingCart },
    ],
  },
  {
    id: "finance", label: "FINANCE", icon: Receipt,
    color: "text-emerald-500", bgColor: "bg-emerald-500/10",
    items: [
      { title: "Factures",     path: "/finance/facturation",  icon: Receipt },
      { title: "Avoirs",       path: "/finance/avoirs",       icon: TrendingDown },
      { title: "Paiements",    path: "/finance/paiements",    icon: Banknote },
      { title: "Dépenses",     path: "/finance/frais",        icon: Wallet },
      { title: "Trésorerie",   path: "/finance/tresorerie",   icon: PiggyBank },
      { title: "Comptabilité", path: "/finance/comptabilite", icon: BookOpen, moduleKey: "comptabilite" },
      { title: "États réglementaires", path: "/finance/etats", icon: ClipboardList },
    ],
  },
  {
    id: "stock", label: "STOCK & PRODUITS", icon: Package,
    color: "text-amber-500", bgColor: "bg-amber-500/10",
    items: [
      { title: "Catalogue",           path: "/stock/catalogue",   icon: Package },
      { title: "Mouvements",          path: "/stock/mouvements",  icon: History },
      { title: "Inventaire & Réappro",path: "/stock/inventaire",  icon: ClipboardList },
      { title: "Configuration",       path: "/parametres/stock",  icon: SlidersHorizontal },
    ],
  },
  {
    id: "achats", label: "ACHATS", icon: Truck,
    color: "text-orange-500", bgColor: "bg-orange-500/10",
    items: [
      { title: "Commandes achats",   path: "/achats",       icon: ShoppingCart },
      { title: "Dettes fournisseurs", path: "/finance/dettes-fournisseurs", icon: Wallet },
      { title: "Fournisseurs",       path: "/fournisseurs", icon: Truck },
    ],
  },
  {
    id: "production", label: "PRODUCTION", icon: Factory,
    moduleKey: "fabrication",
    color: "text-indigo-500", bgColor: "bg-indigo-500/10",
    items: [
      { title: "Ordres de fabrication", path: "/production/of", icon: Factory },
      { title: "Machines & découpe", path: "/production/machines", icon: Cpu },
    ],
  },
  {
    id: "services", label: "SERVICES & SUPPORT", icon: Wrench,
    moduleKey: "sav",
    color: "text-violet-500", bgColor: "bg-violet-500/10",
    items: [
      { title: "Interventions", path: "/interventions", icon: Wrench },
      { title: "Planning",      path: "/planning",      icon: CalendarDays },
      { title: "Support SAV",   path: "/sav",           icon: Headphones },
    ],
  },
  {
    id: "projets", label: "PROJETS", icon: FolderKanban,
    color: "text-purple-500", bgColor: "bg-purple-500/10",
    items: [
      { title: "Projets",          path: "/projets", icon: FolderKanban },
      { title: "Tâches",           path: "/taches",  icon: CheckSquare },
      { title: "Feuille de temps", path: "/temps",   icon: Clock },
    ],
  },
  {
    id: "analyse", label: "ANALYSE & RAPPORTS", icon: BarChart2,
    color: "text-cyan-500", bgColor: "bg-cyan-500/10",
    items: [
      { title: "Dashboard",  path: "/",          icon: LayoutDashboard },
      { title: "KPI",        path: "/kpi",       icon: Target },
      { title: "Rapports",   path: "/rapports",  icon: BarChart2 },
      { title: "Prévisions", path: "/previsions",icon: TrendingUp },
    ],
  },
  {
    id: "equipe", label: "ÉQUIPES", icon: Users,
    color: "text-rose-500", bgColor: "bg-rose-500/10",
    items: [
      { title: "Employés", path: "/equipe/employes", icon: Users },
      { title: "Présence", path: "/equipe/presence", icon: UserCheck },
      { title: "RH — Congés & paie", path: "/equipe/rh", icon: CalendarDays },
      { title: "Rôles",    path: "/equipe/roles",    icon: Shield },
    ],
  },
  {
    id: "parametres", label: "PARAMÈTRES", icon: Settings,
    color: "text-slate-400", bgColor: "bg-slate-500/10",
    items: [
      { title: "Entreprise",     path: "/parametres/entreprise",   icon: Building2 },
      { title: "TVA & Fiscalité",path: "/parametres/tva",          icon: Percent },
      { title: "Utilisateurs",   path: "/parametres/utilisateurs", icon: Users },
      { title: "Intégrations",   path: "/parametres/integrations", icon: Plug },
      { title: "Documents",      path: "/parametres/documents",    icon: FolderOpen },
      { title: "Stock",          path: "/parametres/stock",        icon: SlidersHorizontal },
    ],
  },
];

// ─── Accès par rôle ───────────────────────────────────────────────────────────

const ROLE_ACCESS: Record<string, string[]> = {
  admin:       ["crm", "finance", "stock", "achats", "production", "services", "projets", "analyse", "equipe", "parametres"],
  commercial:  ["crm", "analyse"],
  comptable:   ["finance", "achats", "analyse"],
  technicien:  ["services", "projets", "stock", "achats", "production", "analyse"],
};

const ROLES = [
  { value: "admin", label: "Admin", color: "bg-rose-500" },
  { value: "commercial", label: "Commercial", color: "bg-blue-500" },
  { value: "comptable", label: "Comptable", color: "bg-emerald-500" },
  { value: "technicien", label: "Technicien", color: "bg-purple-500" },
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

const isItemActive = (pathname: string, path: string) =>
  pathname === path || pathname.startsWith(path + "/");

// ─── Flyout menu (mode réduit) ─────────────────────────────────────────────────

function FlyoutMenu({ group, location }: { group: NavGroup; location: ReturnType<typeof useLocation> }) {
  return (
    <div className="absolute left-full top-0 ml-2 z-50 w-52 rounded-xl border bg-card shadow-xl py-2 animate-in slide-in-from-left-2 duration-150">
      <p className={`px-3 pb-2 text-[10px] font-bold uppercase tracking-widest ${group.color}`}>
        {group.label}
      </p>
      {group.items.map(item => {
        const active = isItemActive(location.pathname, item.path);
        return (
          <Link
            key={item.path}
            to={item.path}
            className={`flex items-center gap-2.5 px-3 py-1.5 text-sm transition-colors ${active ? "text-primary font-medium bg-primary/5" : "text-foreground hover:bg-muted"
              }`}
          >
            <item.icon size={14} className={active ? "text-primary" : "text-muted-foreground"} />
            {item.title}
            {item.badge && (
              <span className="ml-auto text-[10px] bg-red-500 text-white rounded-full px-1.5 py-0.5 font-bold">{item.badge}</span>
            )}
          </Link>
        );
      })}
    </div>
  );
}

// ─── Composant principal ──────────────────────────────────────────────────────

const activeGroupId = (pathname: string) =>
  ALL_GROUPS.find(g => g.items.some(i => isItemActive(pathname, i.path)))?.id ?? null;

export function AppSidebar() {
  const [collapsed, setCollapsed] = useState(false);
  const location = useLocation();
  const { user } = useAuth();
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() => {
    const active = activeGroupId(location.pathname);
    return Object.fromEntries(ALL_GROUPS.map(g => [g.id, g.id === active]));
  });
  const [hoveredGroup, setHoveredGroup] = useState<string | null>(null);
  // Rôle réel depuis l'auth — fallback "admin" si rôle inconnu
  const userRole = user?.role?.nom?.toLowerCase() ?? "admin";
  // Permet à l'admin de prévisualiser d'autres rôles (sinon, rôle réel)
  const [previewRole, setPreviewRole] = useState<string | null>(null);
  const role = previewRole ?? userRole;
  const [roleOpen, setRoleOpen] = useState(false);

  // Réinitialiser le previewRole quand l'utilisateur change
  useEffect(() => { setPreviewRole(null); }, [userRole]);
  const hoverTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const active = activeGroupId(location.pathname);
    if (active) {
      setOpenGroups(prev => {
        if (prev[active]) return prev;
        return Object.fromEntries(ALL_GROUPS.map(g => [g.id, g.id === active]));
      });
    }
  }, [location.pathname]);

  // Modules activés depuis Company
  const { data: company } = useQuery({ queryKey: ["company"], queryFn: () => apiGet("/api/company"), staleTime: 60_000 });
  const enabledModules = (company?.modules ?? {}) as Record<string, boolean>;
  const isModuleOn = (key?: string) => !key || enabledModules[key] !== false;

  const visibleGroups = ALL_GROUPS
    .filter(g => (ROLE_ACCESS[role] ?? ROLE_ACCESS["admin"])?.includes(g.id))
    .filter(g => isModuleOn(g.moduleKey))
    .map(g => ({ ...g, items: g.items.filter(item => isModuleOn(item.moduleKey)) }))
    .filter(g => g.items.length > 0);
  const currentRole = ROLES.find(r => r.value === role) ?? ROLES[0];

  const toggleGroup = (id: string) =>
    setOpenGroups(prev => ({ ...prev, [id]: !prev[id] }));

  const handleMouseEnter = (id: string) => {
    if (hoverTimer.current) clearTimeout(hoverTimer.current);
    setHoveredGroup(id);
  };

  const handleMouseLeave = () => {
    hoverTimer.current = setTimeout(() => setHoveredGroup(null), 150);
  };

  useEffect(() => {
    if (!roleOpen) return;
    const handler = () => setRoleOpen(false);
    document.addEventListener("click", handler);
    return () => document.removeEventListener("click", handler);
  }, [roleOpen]);

  return (
    <aside
      className={`relative flex flex-col bg-sidebar text-sidebar-foreground border-r border-sidebar-border transition-all duration-200 ${collapsed ? "w-14" : "w-60"
        } min-h-screen shrink-0`}
    >
      {/* ── Logo ── */}
      <div className={`flex items-center h-16 border-b border-sidebar-border px-2 ${collapsed ? "justify-center" : "justify-between px-3"}`}>
        {!collapsed && (
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-primary flex items-center justify-center text-xs font-black text-primary-foreground">D</div>
            <span className="text-sm font-bold text-sidebar-foreground tracking-wide">SYSERP</span>
          </div>
        )}
        {collapsed && (
          <div className="w-7 h-7 rounded-lg bg-primary flex items-center justify-center text-xs font-black text-primary-foreground">D</div>
        )}
        <button
          onClick={() => setCollapsed(c => !c)}
          className={`p-1 rounded-md hover:bg-sidebar-accent text-sidebar-foreground/50 hover:text-sidebar-foreground transition-colors ${collapsed ? "hidden" : ""}`}
        >
          <ChevronLeft size={15} />
        </button>
      </div>

      {collapsed && (
        <button
          onClick={() => setCollapsed(false)}
          className="mx-auto mt-2 p-1 rounded-md hover:bg-sidebar-accent text-sidebar-foreground/40 hover:text-sidebar-foreground transition-colors"
        >
          <ChevronRight size={15} />
        </button>
      )}

      {/* ── Nav ── */}
      <nav className="flex-1 overflow-y-auto overflow-x-hidden py-2">
        {visibleGroups.map((group) => {
          return (
            <div key={group.id}>
              <div
                className="relative"
                onMouseEnter={() => collapsed && handleMouseEnter(group.id)}
                onMouseLeave={() => collapsed && handleMouseLeave()}
              >
                {/* ── Collapsed: icône groupe ── */}
                {collapsed ? (
                  <div
                    className={`mx-auto mb-0.5 flex items-center justify-center w-9 h-9 rounded-xl cursor-default transition-colors ${group.items.some(i => isItemActive(location.pathname, i.path))
                      ? `${group.bgColor}`
                      : "hover:bg-sidebar-accent"
                      }`}
                  >
                    <group.icon
                      size={17}
                      className={
                        group.items.some(i => isItemActive(location.pathname, i.path))
                          ? group.color
                          : "text-sidebar-foreground/50"
                      }
                    />
                  </div>
                ) : (
                  /* ── Expanded: label groupe ── */
                  <button
                    onClick={() => toggleGroup(group.id)}
                    className="flex items-center justify-between w-full px-3 pt-3 pb-1"
                  >
                    <div className="flex items-center gap-1.5">
                      <group.icon size={11} className={group.color} />
                      <span className="text-[10px] font-bold uppercase tracking-widest text-sidebar-foreground/40">
                        {group.label}
                      </span>
                    </div>
                    <ChevronDown
                      size={10}
                      className={`text-sidebar-foreground/30 transition-transform ${openGroups[group.id] ? "" : "-rotate-90"}`}
                    />
                  </button>
                )}

                {/* ── Items (expanded) ── */}
                {!collapsed && openGroups[group.id] && (
                  <div className="space-y-0.5 mb-1 px-2">
                    {group.items.map(item => {
                      const active = isItemActive(location.pathname, item.path);
                      return (
                        <Link
                          key={item.path}
                          to={item.path}
                          className={`relative flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-sm transition-colors ${active
                            ? "bg-sidebar-accent text-sidebar-primary font-medium"
                            : "text-sidebar-foreground/70 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground"
                            }`}
                        >
                          {active && (
                            <span className="absolute left-0 top-[3px] bottom-[3px] w-[3px] rounded-r bg-sidebar-primary" />
                          )}
                          <item.icon
                            size={15}
                            className={active ? "text-sidebar-primary" : "text-sidebar-foreground/40"}
                          />
                          <span className="truncate">{item.title}</span>
                          {item.badge && (
                            <span className="ml-auto text-[9px] bg-red-500 text-white rounded-full px-1.5 font-bold">{item.badge}</span>
                          )}
                          {active && !item.badge && (
                            <span className="ml-auto w-1.5 h-1.5 rounded-full bg-sidebar-primary shrink-0" />
                          )}
                        </Link>
                      );
                    })}
                  </div>
                )}

                {/* ── Flyout (collapsed hover) ── */}
                {collapsed && hoveredGroup === group.id && (
                  <div
                    onMouseEnter={() => handleMouseEnter(group.id)}
                    onMouseLeave={handleMouseLeave}
                  >
                    <FlyoutMenu group={group} location={location} />
                  </div>
                )}
              </div>

            </div>
          );
        })}
      </nav>

      {/* ── Role switcher (admin uniquement) ── */}
      {userRole === "admin" && (
        <div className={`border-t border-sidebar-border ${collapsed ? "p-2" : "p-3"}`}>
          {collapsed ? (
            <div
              className={`w-7 h-7 rounded-full ${currentRole.color} flex items-center justify-center text-white text-[10px] font-bold mx-auto cursor-pointer`}
              title={currentRole.label}
              onClick={() => setRoleOpen(r => !r)}
            />
          ) : (
            <button
              onClick={e => { e.stopPropagation(); setRoleOpen(r => !r); }}
              className="flex items-center gap-2 w-full px-2 py-1.5 rounded-lg hover:bg-sidebar-accent transition-colors"
            >
              <div className={`w-5 h-5 rounded-full ${currentRole.color} flex items-center justify-center text-white text-[9px] font-bold shrink-0`}>
                {currentRole.label[0]}
              </div>
              <span className="text-xs text-sidebar-foreground/70 truncate">{currentRole.label}</span>
              <ChevronDown size={11} className="ml-auto text-sidebar-foreground/30" />
            </button>
          )}

          {roleOpen && (
            <div
              className={`absolute bottom-14 ${collapsed ? "left-14" : "left-0 right-0"} bg-card border rounded-xl shadow-xl py-1 z-50 mx-2`}
              onClick={e => e.stopPropagation()}
            >
              <p className="px-3 py-1.5 text-[10px] font-semibold uppercase text-muted-foreground tracking-wider">Vue par rôle</p>
              {ROLES.map(r => (
                <button
                  key={r.value}
                  onClick={() => { setPreviewRole(r.value === userRole ? null : r.value); setRoleOpen(false); }}
                  className={`flex items-center gap-2 w-full px-3 py-1.5 text-sm hover:bg-muted transition-colors ${role === r.value ? "font-medium text-foreground" : "text-muted-foreground"}`}
                >
                  <div className={`w-4 h-4 rounded-full ${r.color} shrink-0`} />
                  {r.label}
                  {role === r.value && <span className="ml-auto text-xs text-primary">✓</span>}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </aside>
  );
}
