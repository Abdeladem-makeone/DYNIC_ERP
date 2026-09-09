import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes, Navigate, Outlet } from "react-router-dom";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { applyHtmlDir } from "@/i18n";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Layout } from "@/components/Layout";
import { AuthProvider } from "@/contexts/AuthContext";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { ConfirmProvider } from "@/components/ConfirmDialog";
import { SessionExpiredDialog } from "@/components/SessionExpiredDialog";
import { apiGet } from "@/lib/api";
import SetupPage from "./pages/SetupPage";

// Pages existantes
import LoginPage    from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import ResetPasswordPage from "./pages/ResetPasswordPage";
import Dashboard from "./pages/Dashboard";
import CRMPage from "./pages/vente/CRMPage";
import PipelinePage from "./pages/vente/PipelinePage";
import DevisPage from "./pages/vente/DevisPage";
import CommandesPage from "./pages/vente/CommandesPage";
import ComptabilitePage from "./pages/finance/ComptabilitePage";
import FacturationPage from "./pages/finance/FacturationPage";
import AvoirsPage from "./pages/finance/AvoirsPage";
import EtatsReglementairesPage from "./pages/finance/EtatsReglementairesPage";
import DettesFournisseursPage from "./pages/finance/DettesFournisseursPage";
import FraisPage from "./pages/finance/FraisPage";
import DocumentsPage from "./pages/finance/DocumentsPage";
import FabricationPage from "./pages/production/FabricationPage";
import MachinesPage from "./pages/machines/MachinesPage";
import MachineFichePage from "./pages/machines/MachineFichePage";
import InterventionsPage from "./pages/production/InterventionsPage";
import AchatsPage from "./pages/production/AchatsPage";
import CataloguePage from "./pages/production/CataloguePage";
import ProduitFormPage from "./pages/production/ProduitFormPage";
import MatiereFichePage from "./pages/production/MatiereFichePage";
import ComposeFichePage from "./pages/production/ComposeFichePage";
import MouvementsStockPage from "./pages/production/MouvementsStockPage";
import InventaireReapproPage from "./pages/production/InventaireReapproPage";
import StockConfigPage from "./pages/production/StockConfigPage";
import FournisseursPage from "./pages/production/FournisseursPage";
import FournisseurDetailPage from "./pages/production/FournisseurDetailPage";
import ClientDetailPage from "./pages/vente/ClientDetailPage";
import PlanningPage from "./pages/services/PlanningPage";
import SupportSAVPage from "./pages/services/SupportSAVPage";
import ProjetsPage from "./pages/services/ProjetsPage";
import TachesPage from "./pages/services/TachesPage";
import FeuilleTempsPage from "./pages/services/FeuilleTempsPage";
import DiscussionPage from "./pages/productivite/DiscussionPage";
import EmployesPage from "./pages/equipe/EmployesPage";
import PresencePage from "./pages/equipe/PresencePage";
import RHPage from "./pages/equipe/RHPage";
import RolesPage from "./pages/equipe/RolesPage";
import KPIPage from "./pages/analyse/KPIPage";
import RapportsPage from "./pages/analyse/RapportsPage";
import PrevisionsPage from "./pages/analyse/PrevisionsPage";
import PaiementsPage from "./pages/finance/PaiementsPage";
import TresoreriePage from "./pages/finance/TresoreriePage";
import MonProfilPage from "./pages/MonProfilPage";
import ParametresPage from "./pages/ParametresPage";
import NotFound from "./pages/NotFound";

// Stubs pour nouveaux modules
import PlaceholderPage from "./pages/PlaceholderPage";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: (failureCount, error) => {
        // Ne pas retenter sur les erreurs 4xx (auth, not found, etc.)
        const status = (error as { status?: number })?.status;
        if (status && status >= 400 && status < 500) return false;
        return failureCount < 2;
      },
      staleTime: 30_000, // 30s avant refetch automatique
    },
  },
});

// Route protégée + layout
const Wrap = ({ children }: { children: React.ReactNode }) => (
  <ProtectedRoute>
    <Layout>{children}</Layout>
  </ProtectedRoute>
);

// Route réservée aux admins (module "parametres")
const AdminWrap = ({ children }: { children: React.ReactNode }) => (
  <ProtectedRoute module="parametres">
    <Layout>{children}</Layout>
  </ProtectedRoute>
);

const Stub = (props: { title: string; icon?: string; description?: string }) => (
  <Wrap><PlaceholderPage {...props} /></Wrap>
);

// ── RTL watcher — applique dir+lang sur <html> à chaque changement de langue ──
function I18nSync() {
  const { i18n } = useTranslation();
  useEffect(() => {
    applyHtmlDir(i18n.language);
  }, [i18n.language]);
  return null;
}

// ── Setup guard (layout route) ────────────────────────────────────────────────
function SetupGuard() {
  const { data, isLoading } = useQuery({
    queryKey: ["setup-status"],
    queryFn: () => apiGet<{ done: boolean }>("/api/setup/status"),
    staleTime: Infinity,
    retry: false,
  });

  if (isLoading) return null; // blank while checking
  if (data && !data.done) return <Navigate to="/setup" replace />;
  return <Outlet />;
}

const App = () => (
  <ErrorBoundary>
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <I18nSync />
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
        <ConfirmProvider>
        <SessionExpiredDialog />
        <Routes>
          {/* ── First Setup (pas de guard) ── */}
          <Route path="/setup" element={<SetupPage />} />

          {/* ── Toutes les autres routes : setup requis ── */}
          <Route element={<SetupGuard />}>
          {/* ── Auth ── */}
          <Route path="/login"    element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />

          {/* ── Dashboard ── */}
          <Route path="/" element={<Wrap><Dashboard /></Wrap>} />

          {/* ── CRM & Ventes ── */}
          <Route path="/pipeline"        element={<Wrap><PipelinePage /></Wrap>} />
          <Route path="/vente/crm"       element={<Wrap><CRMPage /></Wrap>} />
          <Route path="/clients/:clientId" element={<Wrap><ClientDetailPage /></Wrap>} />
          <Route path="/vente/devis"     element={<Wrap><DevisPage /></Wrap>} />
          <Route path="/vente/commandes" element={<Wrap><CommandesPage /></Wrap>} />

          {/* ── Finance ── */}
          <Route path="/finance/facturation"  element={<Wrap><FacturationPage /></Wrap>} />
          <Route path="/finance/avoirs"       element={<Wrap><AvoirsPage /></Wrap>} />
          <Route path="/finance/paiements"    element={<Wrap><PaiementsPage /></Wrap>} />
          <Route path="/finance/frais"        element={<Wrap><FraisPage /></Wrap>} />
          <Route path="/finance/tresorerie"   element={<Wrap><TresoreriePage /></Wrap>} />
          <Route path="/finance/comptabilite" element={<Wrap><ComptabilitePage /></Wrap>} />
          <Route path="/finance/etats"        element={<Wrap><EtatsReglementairesPage /></Wrap>} />
          <Route path="/finance/dettes-fournisseurs" element={<Wrap><DettesFournisseursPage /></Wrap>} />
          <Route path="/finance/documents"    element={<Wrap><DocumentsPage /></Wrap>} />

          {/* ── Stock & Produits ── */}
          <Route path="/stock/catalogue"                element={<Wrap><CataloguePage /></Wrap>} />
          <Route path="/stock/produits/new"             element={<Wrap><ProduitFormPage /></Wrap>} />
          <Route path="/stock/produits/:produitId/edit" element={<Wrap><ProduitFormPage /></Wrap>} />
          <Route path="/stock/matieres/:id"             element={<Wrap><MatiereFichePage /></Wrap>} />
          <Route path="/stock/composes/:id"             element={<Wrap><ComposeFichePage /></Wrap>} />
          <Route path="/stock/mouvements"               element={<Wrap><MouvementsStockPage /></Wrap>} />
          <Route path="/stock/inventaire"               element={<Wrap><InventaireReapproPage /></Wrap>} />

          {/* Redirects stock legacy */}
          <Route path="/stock/produits"  element={<Navigate to="/stock/catalogue" replace />} />
          <Route path="/stock/matieres"  element={<Navigate to="/stock/catalogue?tab=matieres" replace />} />
          <Route path="/stock/composes"  element={<Navigate to="/stock/catalogue?tab=composes" replace />} />
          <Route path="/achats/reappro"  element={<Navigate to="/stock/inventaire?tab=reappro" replace />} />

          {/* ── Achats ── */}
          <Route path="/achats"                         element={<Wrap><AchatsPage /></Wrap>} />
          <Route path="/fournisseurs"                   element={<Wrap><FournisseursPage /></Wrap>} />
          <Route path="/fournisseurs/:fournisseurId"    element={<Wrap><FournisseurDetailPage /></Wrap>} />

          {/* ── Production ── */}
          <Route path="/production/of"                  element={<Wrap><FabricationPage /></Wrap>} />
          <Route path="/production/machines"            element={<Wrap><MachinesPage /></Wrap>} />
          <Route path="/machines/:id"                   element={<Wrap><MachineFichePage /></Wrap>} />

          {/* ── Paramètres stock ── */}
          <Route path="/parametres/stock"               element={<AdminWrap><StockConfigPage /></AdminWrap>} />

          {/* Legacy redirects */}
          <Route path="/catalogue"                 element={<Navigate to="/stock/catalogue" replace />} />
          <Route path="/matieres"                  element={<Navigate to="/stock/catalogue?tab=matieres" replace />} />
          <Route path="/inventaire"                element={<Navigate to="/stock/catalogue" replace />} />
          <Route path="/fabrication"               element={<Navigate to="/production/of" replace />} />
          <Route path="/stock/configuration"       element={<Navigate to="/parametres/stock" replace />} />
          <Route path="/stock/inventaire-physique" element={<Navigate to="/stock/inventaire" replace />} />

          {/* ── Services & Support ── */}
          <Route path="/interventions" element={<Wrap><InterventionsPage /></Wrap>} />
          <Route path="/planning"      element={<Wrap><PlanningPage /></Wrap>} />
          <Route path="/sav"           element={<Wrap><SupportSAVPage /></Wrap>} />

          {/* ── Projets ── */}
          <Route path="/projets" element={<Wrap><ProjetsPage /></Wrap>} />
          <Route path="/taches"  element={<Wrap><TachesPage /></Wrap>} />
          <Route path="/temps"   element={<Wrap><FeuilleTempsPage /></Wrap>} />

          {/* ── Analyse & Rapports ── */}
          <Route path="/rapports"   element={<Wrap><RapportsPage /></Wrap>} />
          <Route path="/kpi"        element={<Wrap><KPIPage /></Wrap>} />
          <Route path="/previsions" element={<Wrap><PrevisionsPage /></Wrap>} />

          {/* ── Équipe ── */}
          <Route path="/equipe/employes" element={<Wrap><EmployesPage /></Wrap>} />
          <Route path="/equipe/presence" element={<Wrap><PresencePage /></Wrap>} />
          <Route path="/equipe/rh"       element={<Wrap><RHPage /></Wrap>} />
          <Route path="/equipe/roles"    element={<Wrap><RolesPage /></Wrap>} />

          {/* ── Profil & Paramètres ── */}
          <Route path="/profil"      element={<Wrap><MonProfilPage /></Wrap>} />
          <Route path="/parametres"  element={<AdminWrap><ParametresPage /></AdminWrap>} />
          {/* Paramètres sub-routes */}
          <Route path="/parametres/entreprise"   element={<AdminWrap><ParametresPage /></AdminWrap>} />
          <Route path="/parametres/tva"          element={<AdminWrap><ParametresPage /></AdminWrap>} />
          <Route path="/parametres/utilisateurs" element={<AdminWrap><ParametresPage /></AdminWrap>} />
          <Route path="/parametres/integrations" element={<AdminWrap><ParametresPage /></AdminWrap>} />
          <Route path="/parametres/documents"    element={<AdminWrap><ParametresPage /></AdminWrap>} />

          {/* ── Legacy / Discussion ── */}
          <Route path="/discussion" element={<Wrap><DiscussionPage /></Wrap>} />

          <Route path="*" element={<NotFound />} />
          </Route>{/* /SetupGuard */}
        </Routes>
        </ConfirmProvider>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
  </ErrorBoundary>
);

export default App;
