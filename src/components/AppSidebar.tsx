import { useState } from "react";
import { useLocation, Link } from "react-router-dom";
import {
  ShoppingCart, FileText, Receipt, CreditCard, FolderOpen,
  Factory, Package, Truck, FolderKanban, Clock, CalendarDays,
  MessageSquare, ChevronDown, ChevronLeft, ChevronRight,
  LayoutDashboard, TrendingUp, BookOpen
} from "lucide-react";

const menuGroups = [
  {
    label: "VENTE",
    items: [
      { title: "CRM & Pipeline", path: "/vente/crm", icon: TrendingUp },
      { title: "Devis", path: "/vente/devis", icon: FileText },
      { title: "Commandes", path: "/vente/commandes", icon: ShoppingCart },
    ],
  },
  {
    label: "FINANCE",
    items: [
      { title: "Comptabilité", path: "/finance/comptabilite", icon: Receipt },
      { title: "Facturation", path: "/finance/facturation", icon: CreditCard },
      { title: "Notes de frais", path: "/finance/frais", icon: FileText },
      { title: "Documents", path: "/finance/documents", icon: FolderOpen },
    ],
  },
  {
    label: "INVENTAIRE & FAB.",
    items: [
      { title: "Catalogue", path: "/catalogue", icon: BookOpen },
      { title: "Fabrication", path: "/fabrication", icon: Factory },
      { title: "Inventaire", path: "/inventaire", icon: Package },
      { title: "Achats", path: "/achats", icon: Truck },
    ],
  },
  {
    label: "SERVICES",
    items: [
      { title: "Projets", path: "/projets", icon: FolderKanban },
      { title: "Feuille de temps", path: "/temps", icon: Clock },
      { title: "Rendez-vous", path: "/rendezvous", icon: CalendarDays },
    ],
  },
  {
    label: "PRODUCTIVITÉ",
    items: [
      { title: "Discussion", path: "/discussion", icon: MessageSquare },
    ],
  },
];

export function AppSidebar() {
  const [collapsed, setCollapsed] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(
    Object.fromEntries(menuGroups.map((g) => [g.label, true]))
  );
  const location = useLocation();

  const toggleGroup = (label: string) => {
    setOpenGroups((prev) => ({ ...prev, [label]: !prev[label] }));
  };

  return (
    <aside
      className={`flex flex-col bg-sidebar text-sidebar-foreground border-r border-sidebar-border transition-all duration-300 ${
        collapsed ? "w-16" : "w-60"
      } min-h-screen`}
    >
      {/* Logo */}
      <div className="flex items-center justify-between px-4 h-16 border-b border-sidebar-border">
        {!collapsed && (
          <span className="text-lg font-bold text-sidebar-primary tracking-wide">
            DYNIC
          </span>
        )}
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="p-1.5 rounded-md hover:bg-sidebar-accent text-sidebar-foreground transition-colors"
        >
          {collapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
        </button>
      </div>

      {/* Dashboard link */}
      <div className="px-2 pt-3">
        <Link
          to="/"
          className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
            location.pathname === "/"
              ? "bg-sidebar-accent text-sidebar-primary"
              : "hover:bg-sidebar-accent text-sidebar-foreground"
          }`}
        >
          <LayoutDashboard size={18} />
          {!collapsed && <span>Tableau de bord</span>}
        </Link>
      </div>

      {/* Nav groups */}
      <nav className="flex-1 overflow-y-auto px-2 py-2 space-y-1">
        {menuGroups.map((group) => (
          <div key={group.label}>
            {!collapsed && (
              <button
                onClick={() => toggleGroup(group.label)}
                className="flex items-center justify-between w-full px-3 py-2 text-[10px] font-semibold uppercase tracking-widest text-sidebar-foreground/50 hover:text-sidebar-foreground/70 transition-colors"
              >
                {group.label}
                <ChevronDown
                  size={12}
                  className={`transition-transform ${openGroups[group.label] ? "" : "-rotate-90"}`}
                />
              </button>
            )}
            {(collapsed || openGroups[group.label]) && (
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const active = location.pathname === item.path;
                  return (
                    <Link
                      key={item.path}
                      to={item.path}
                      title={collapsed ? item.title : undefined}
                      className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors ${
                        active
                          ? "bg-sidebar-accent text-sidebar-primary font-medium"
                          : "hover:bg-sidebar-accent/60 text-sidebar-foreground"
                      }`}
                    >
                      <item.icon size={17} className={active ? "text-sidebar-primary" : ""} />
                      {!collapsed && <span>{item.title}</span>}
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        ))}
      </nav>

      {/* Footer */}
      {!collapsed && (
        <div className="px-4 py-3 border-t border-sidebar-border text-[11px] text-sidebar-foreground/40">
          DYNIC Sarl © 2026
        </div>
      )}
    </aside>
  );
}
