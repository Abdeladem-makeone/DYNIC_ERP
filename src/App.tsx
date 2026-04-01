import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Layout } from "@/components/Layout";
import Dashboard from "./pages/Dashboard";
import CRMPage from "./pages/vente/CRMPage";
import DevisPage from "./pages/vente/DevisPage";
import CommandesPage from "./pages/vente/CommandesPage";
import ComptabilitePage from "./pages/finance/ComptabilitePage";
import FacturationPage from "./pages/finance/FacturationPage";
import FraisPage from "./pages/finance/FraisPage";
import DocumentsPage from "./pages/finance/DocumentsPage";
import FabricationPage from "./pages/production/FabricationPage";
import InventairePage from "./pages/production/InventairePage";
import AchatsPage from "./pages/production/AchatsPage";
import CataloguePage from "./pages/production/CataloguePage";
import ProjetsPage from "./pages/services/ProjetsPage";
import FeuilleTempsPage from "./pages/services/FeuilleTempsPage";
import RendezVousPage from "./pages/services/RendezVousPage";
import DiscussionPage from "./pages/productivite/DiscussionPage";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <Routes>
          <Route element={<Layout><Dashboard /></Layout>} path="/" />
          <Route element={<Layout><CRMPage /></Layout>} path="/vente/crm" />
          <Route element={<Layout><DevisPage /></Layout>} path="/vente/devis" />
          <Route element={<Layout><CommandesPage /></Layout>} path="/vente/commandes" />
          <Route element={<Layout><ComptabilitePage /></Layout>} path="/finance/comptabilite" />
          <Route element={<Layout><FacturationPage /></Layout>} path="/finance/facturation" />
          <Route element={<Layout><FraisPage /></Layout>} path="/finance/frais" />
          <Route element={<Layout><DocumentsPage /></Layout>} path="/finance/documents" />
          <Route element={<Layout><CataloguePage /></Layout>} path="/catalogue" />
          <Route element={<Layout><FabricationPage /></Layout>} path="/fabrication" />
          <Route element={<Layout><InventairePage /></Layout>} path="/inventaire" />
          <Route element={<Layout><AchatsPage /></Layout>} path="/achats" />
          <Route element={<Layout><ProjetsPage /></Layout>} path="/projets" />
          <Route element={<Layout><FeuilleTempsPage /></Layout>} path="/temps" />
          <Route element={<Layout><RendezVousPage /></Layout>} path="/rendezvous" />
          <Route element={<Layout><DiscussionPage /></Layout>} path="/discussion" />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
