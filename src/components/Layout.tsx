import { useState, useRef, useEffect, ReactNode } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { LegalInfoBanner } from "./LegalInfoBanner";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { apiGet } from "@/lib/api";
import { AppSidebar } from "./AppSidebar";
import {
  Search, Plus, Zap, Bell, ChevronDown,
  Users, FileText, Receipt, ShoppingCart, FolderKanban,
  Banknote, Phone, Send, Package,
  AlertCircle, Clock, CheckSquare,
  User, Settings, LogOut, X,
} from "lucide-react";

// ─── Recherche intelligente ───────────────────────────────────────────────────

const SEARCH_INDEX = [
  // Clients
  { label: "Maroc Telecom", category: "Client", path: "/vente/crm", icon: Users },
  { label: "OCP Group", category: "Client", path: "/vente/crm", icon: Users },
  { label: "Inwi", category: "Client", path: "/vente/crm", icon: Users },
  { label: "BMCE Bank", category: "Client", path: "/vente/crm", icon: Users },
  { label: "Royal Air Maroc", category: "Client", path: "/vente/crm", icon: Users },
  // Modules
  { label: "Factures", category: "Module", path: "/finance/facturation", icon: Receipt },
  { label: "Devis", category: "Module", path: "/vente/devis", icon: FileText },
  { label: "Commandes", category: "Module", path: "/vente/commandes", icon: ShoppingCart },
  { label: "Clients", category: "Module", path: "/vente/crm", icon: Users },
  { label: "Produits", category: "Module", path: "/stock/produits", icon: Package },
  { label: "Projets", category: "Module", path: "/projets", icon: FolderKanban },
  { label: "Paiements", category: "Module", path: "/finance/paiements", icon: Banknote },
  { label: "Stock", category: "Module", path: "/stock/mouvements", icon: Package },
  { label: "Achats", category: "Module", path: "/achats", icon: ShoppingCart },
];

const CATEGORY_COLORS: Record<string, string> = {
  Client: "text-blue-500 bg-blue-500/10",
  Module: "text-purple-500 bg-purple-500/10",
};

function SmartSearch() {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  const results = query.length > 0
    ? SEARCH_INDEX.filter(item =>
      item.label.toLowerCase().includes(query.toLowerCase()) ||
      item.category.toLowerCase().includes(query.toLowerCase())
    ).slice(0, 6)
    : [];

  // Ctrl+K shortcut
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      }
      if (e.key === "Escape") { setOpen(false); setQuery(""); }
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, []);

  const go = (path: string) => {
    navigate(path);
    setOpen(false);
    setQuery("");
  };

  return (
    <div className="relative">
      <div className={`flex items-center gap-2 h-9 px-3 rounded-lg border bg-muted/50 transition-all w-64 ${open ? "ring-2 ring-primary/30 border-primary/50 bg-background" : "hover:border-border/80"}`}>
        <Search size={14} className="text-muted-foreground shrink-0" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={e => { setQuery(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => { setOpen(false); }, 150)}
          placeholder="Rechercher… (Ctrl+K)"
          className="bg-transparent text-sm outline-none w-full placeholder:text-muted-foreground/60"
        />
        {query && (
          <button onClick={() => { setQuery(""); setOpen(false); }} className="text-muted-foreground hover:text-foreground">
            <X size={13} />
          </button>
        )}
        {!query && (
          <kbd className="hidden sm:flex items-center gap-0.5 text-[10px] text-muted-foreground/50 border rounded px-1">
            ⌘K
          </kbd>
        )}
      </div>

      {open && results.length > 0 && (
        <div className="absolute top-full left-0 mt-1.5 w-72 bg-card border rounded-xl shadow-xl py-2 z-50 animate-in slide-in-from-top-1 duration-100">
          {results.map((item, i) => (
            <button
              key={i}
              onMouseDown={() => go(item.path)}
              className="flex items-center gap-3 w-full px-3 py-2 hover:bg-muted text-left transition-colors"
            >
              <div className={`w-6 h-6 rounded-md flex items-center justify-center shrink-0 ${CATEGORY_COLORS[item.category]}`}>
                <item.icon size={12} />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-medium text-foreground truncate">{item.label}</p>
                <p className="text-[10px] text-muted-foreground">{item.category}</p>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Dropdown générique ───────────────────────────────────────────────────────

function Dropdown({ trigger, children }: { trigger: ReactNode; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <div onClick={() => setOpen(o => !o)}>{trigger}</div>
      {open && (
        <div className="absolute right-0 top-full mt-1.5 z-50 animate-in slide-in-from-top-1 duration-100">
          <div onClick={() => setOpen(false)}>{children}</div>
        </div>
      )}
    </div>
  );
}

// ─── + Nouveau ────────────────────────────────────────────────────────────────

function NouveauDropdown() {
  const navigate = useNavigate();
  const items = [
    { label: "Client", icon: Users, path: "/vente/crm?new=1" },
    { label: "Devis", icon: FileText, path: "/vente/devis?new=1" },
    { label: "Facture", icon: Receipt, path: "/finance/facturation?new=1" },
    { label: "Commande", icon: ShoppingCart, path: "/vente/commandes?new=1" },
    { label: "Projet", icon: FolderKanban, path: "/projets?new=1" },
  ];

  return (
    <Dropdown
      trigger={
        <button className="flex items-center gap-1.5 h-9 px-3.5 bg-primary text-primary-foreground text-sm font-medium rounded-lg hover:opacity-90 transition-opacity">
          <Plus size={14} />
          <span className="hidden sm:inline">Nouveau</span>
          <ChevronDown size={13} />
        </button>
      }
    >
      <div className="w-48 bg-card border rounded-xl shadow-xl py-1.5">
        <p className="px-3 py-1 text-[10px] font-semibold uppercase text-muted-foreground tracking-wider">Créer</p>
        {items.map(item => (
          <button
            key={item.path}
            onClick={() => navigate(item.path)}
            className="flex items-center gap-2.5 w-full px-3 py-2 text-sm hover:bg-muted transition-colors text-left"
          >
            <item.icon size={14} className="text-muted-foreground" />
            <span>{item.label}</span>
          </button>
        ))}
      </div>
    </Dropdown>
  );
}

// ─── ⚡ Actions rapides ───────────────────────────────────────────────────────

function ActionsDropdown() {
  const navigate = useNavigate();
  const items = [
    { label: "Enregistrer paiement", icon: Banknote, action: () => navigate("/finance/paiements?new=1") },
    { label: "Appeler client", icon: Phone, action: () => navigate("/vente/crm") },
    { label: "Envoyer devis", icon: Send, action: () => navigate("/vente/devis?filtre=envoyer") },
    { label: "Ajouter produit", icon: Package, action: () => navigate("/stock/produits/new") },
  ];

  return (
    <Dropdown
      trigger={
        <button className="flex items-center gap-1.5 h-9 px-3 border rounded-lg text-sm font-medium text-foreground hover:bg-muted transition-colors">
          <Zap size={14} className="text-amber-500" />
          <span className="hidden sm:inline">Actions</span>
        </button>
      }
    >
      <div className="w-52 bg-card border rounded-xl shadow-xl py-1.5">
        <p className="px-3 py-1 text-[10px] font-semibold uppercase text-muted-foreground tracking-wider">Actions rapides</p>
        {items.map((item, i) => (
          <button
            key={i}
            onClick={item.action}
            className="flex items-center gap-2.5 w-full px-3 py-2 text-sm hover:bg-muted transition-colors text-left"
          >
            <item.icon size={14} className="text-muted-foreground" />
            {item.label}
          </button>
        ))}
      </div>
    </Dropdown>
  );
}

// ─── 🔔 Notifications ─────────────────────────────────────────────────────────

const NOTIF_COLORS: Record<string, string> = {
  error:   "text-red-500 bg-red-50",
  warning: "text-amber-500 bg-amber-50",
  info:    "text-blue-500 bg-blue-50",
  success: "text-emerald-500 bg-emerald-50",
};

const NOTIF_ICONS: Record<string, React.ElementType> = {
  error:   AlertCircle,
  warning: Clock,
  info:    CheckSquare,
  success: CheckSquare,
};

interface NotifItem {
  id: string;
  type: string;
  titre: string;
  message: string;
  lien?: string;
  lu: boolean;
  createdAt: string;
}

function NotificationsDropdown() {
  const navigate = useNavigate();

  const { data, refetch } = useQuery<{ items: NotifItem[]; unread: number }>({
    queryKey:  ["notifications"],
    queryFn:   () => apiGet("/api/notifications"),
    refetchInterval: 30_000,
  });

  const items  = data?.items  ?? [];
  const unread = data?.unread ?? 0;

  const markAllRead = async () => {
    await fetch("/api/notifications/tout-lu", {
      method:  "PUT",
      headers: { Authorization: `Bearer ${sessionStorage.getItem("accessToken")}` },
      credentials: "include",
    });
    refetch();
  };

  const markRead = async (id: string) => {
    await fetch(`/api/notifications/${id}/lu`, {
      method:  "PUT",
      headers: { Authorization: `Bearer ${sessionStorage.getItem("accessToken")}` },
      credentials: "include",
    });
    refetch();
  };

  return (
    <Dropdown
      trigger={
        <button className="relative p-2 rounded-lg hover:bg-muted transition-colors">
          <Bell size={17} className="text-muted-foreground" />
          {unread > 0 && (
            <span className="absolute top-1 right-1 min-w-[16px] h-4 flex items-center justify-center rounded-full bg-red-500 text-white text-[9px] font-bold px-1 ring-2 ring-background">
              {unread > 9 ? "9+" : unread}
            </span>
          )}
        </button>
      }
    >
      <div className="w-80 bg-card border rounded-xl shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b">
          <p className="text-sm font-semibold">Notifications</p>
          <div className="flex items-center gap-2">
            {unread > 0 && <span className="text-xs bg-red-100 text-red-600 font-semibold px-1.5 py-0.5 rounded-full">{unread}</span>}
            {unread > 0 && <button onClick={markAllRead} className="text-[10px] text-primary hover:underline">Tout lire</button>}
          </div>
        </div>
        <div className="py-1 max-h-80 overflow-y-auto">
          {items.length === 0 ? (
            <p className="px-4 py-6 text-sm text-muted-foreground text-center">Aucune notification</p>
          ) : items.map((n) => {
            const Icon = NOTIF_ICONS[n.type] ?? CheckSquare;
            return (
              <button
                key={n.id}
                onMouseDown={() => {
                  markRead(n.id);
                  if (n.lien) navigate(n.lien);
                }}
                className={`flex items-start gap-3 w-full px-4 py-3 hover:bg-muted transition-colors text-left ${n.lu ? "opacity-60" : ""}`}
              >
                <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${NOTIF_COLORS[n.type] ?? NOTIF_COLORS.info}`}>
                  <Icon size={13} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1">
                    <p className="text-sm font-medium text-foreground truncate">{n.titre}</p>
                    {!n.lu && <span className="w-1.5 h-1.5 rounded-full bg-primary shrink-0" />}
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{n.message}</p>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </Dropdown>
  );
}

// ─── 👤 Profil ────────────────────────────────────────────────────────────────

function ProfileDropdown() {
  const navigate  = useNavigate();
  const { user, logout } = useAuth();
  const isAdmin = (user?.role?.nom ?? "").toLowerCase() === "admin";
  const initials  = user ? `${user.nom?.[0] ?? ""}${user.prenom?.[0] ?? ""}`.toUpperCase() || "U" : "U";
  const displayName = user ? [user.prenom, user.nom].filter(Boolean).join(" ") || user.email : "Utilisateur";

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  return (
    <Dropdown
      trigger={
        <button className="flex items-center gap-2 pl-1 pr-2 h-9 rounded-lg hover:bg-muted transition-colors">
          <div className="w-7 h-7 rounded-full bg-primary flex items-center justify-center text-[11px] font-bold text-primary-foreground overflow-hidden">
            {user?.avatar
              ? <img src={user.avatar} alt="" className="w-full h-full object-cover" />
              : initials}
          </div>
          <span className="text-sm font-medium hidden sm:block">{user?.nom ?? "Profil"}</span>
          <ChevronDown size={13} className="text-muted-foreground hidden sm:block" />
        </button>
      }
    >
      <div className="w-48 bg-card border rounded-xl shadow-xl py-1.5">
        <div className="px-3 py-2 border-b mb-1">
          <p className="text-sm font-semibold truncate">{displayName}</p>
          <p className="text-xs text-muted-foreground truncate">{user?.email ?? ""}</p>
        </div>
        <button onClick={() => navigate("/profil")} className="flex items-center gap-2 w-full px-3 py-2 text-sm hover:bg-muted transition-colors">
          <User size={13} className="text-muted-foreground" /> Mon profil
        </button>
        {isAdmin && (
          <button onClick={() => navigate("/parametres")} className="flex items-center gap-2 w-full px-3 py-2 text-sm hover:bg-muted transition-colors">
            <Settings size={13} className="text-muted-foreground" /> Paramètres
          </button>
        )}
        <div className="border-t mt-1 pt-1">
          <button onClick={handleLogout} className="flex items-center gap-2 w-full px-3 py-2 text-sm text-red-500 hover:bg-red-50 transition-colors">
            <LogOut size={13} /> Déconnexion
          </button>
        </div>
      </div>
    </Dropdown>
  );
}

// ─── Theme loader — applique le thème depuis les préférences utilisateur ───────

function ThemeLoader() {
  const { data: prefs } = useQuery<{ theme: string }>({
    queryKey: ["preferences"],
    queryFn:  () => apiGet("/api/preferences"),
    staleTime: Infinity,
  });

  useEffect(() => {
    if (prefs?.theme) {
      document.documentElement.classList.toggle("dark", prefs.theme === "dark");
    }
  }, [prefs?.theme]);

  return null;
}

// ─── Layout principal ─────────────────────────────────────────────────────────

const ROUTES_MENTIONS_LEGALES = ["/vente/devis", "/vente/commandes", "/finance/facturation", "/achats"];

export function Layout({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const montrerBanniereLegale = ROUTES_MENTIONS_LEGALES.some((r) => pathname.startsWith(r));

  return (
    <div className="flex min-h-screen w-full bg-background">
      <a
        href="#contenu-principal"
        className="sr-only focus:not-sr-only focus:fixed focus:z-50 focus:top-3 focus:left-3 focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-foreground"
      >
        Aller au contenu
      </a>
      <ThemeLoader />
      <AppSidebar />
      <div className="flex-1 flex flex-col min-w-0">
        {/* ── Topbar ── */}
        <header className="h-16 flex items-center gap-3 px-4 border-b bg-card shrink-0">
          {/* Search */}
          <SmartSearch />

          <div className="flex items-center gap-2 ml-auto">
            {/* Nouveau */}
            <NouveauDropdown />

            {/* ⚡ Actions */}
            <ActionsDropdown />

            {/* Divider */}
            <div className="w-px h-6 bg-border" />

            {/* 🔔 Notifications */}
            <NotificationsDropdown />

            {/* 👤 Profil */}
            <ProfileDropdown />
          </div>
        </header>

        {/* ── Page content ── */}
        <main id="contenu-principal" className="flex-1 overflow-y-auto p-6">
          {montrerBanniereLegale && <LegalInfoBanner />}
          {children}
        </main>
      </div>
    </div>
  );
}
