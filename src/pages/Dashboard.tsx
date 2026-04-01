import { StatCard } from "@/components/StatCard";
import { TrendingUp, ShoppingCart, Package, CreditCard, Factory, Users } from "lucide-react";

const recentOrders = [
  { id: "CMD-2026-041", client: "Maroc Telecom", montant: "145 000 MAD", statut: "En cours", date: "28/03/2026" },
  { id: "CMD-2026-040", client: "OCP Group", montant: "320 000 MAD", statut: "Livrée", date: "25/03/2026" },
  { id: "CMD-2026-039", client: "BMCE Bank", montant: "89 500 MAD", statut: "En attente", date: "24/03/2026" },
  { id: "CMD-2026-038", client: "Royal Air Maroc", montant: "210 000 MAD", statut: "En production", date: "22/03/2026" },
  { id: "CMD-2026-037", client: "Inwi", montant: "75 000 MAD", statut: "Livrée", date: "20/03/2026" },
];

export default function Dashboard() {
  return (
    <div>
      <div className="module-header">
        <div>
          <h1 className="module-title">Tableau de bord</h1>
          <p className="text-muted-foreground text-sm mt-1">Vue d'ensemble de l'activité DYNIC Sarl</p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4 mb-8">
        <StatCard title="CA du mois" value="1.24M MAD" change="+12.5% vs mars" changeType="up" icon={<TrendingUp size={20} />} />
        <StatCard title="Commandes" value="47" change="+8 cette semaine" changeType="up" icon={<ShoppingCart size={20} />} />
        <StatCard title="Production" value="12 ordres" change="3 en retard" changeType="down" icon={<Factory size={20} />} />
        <StatCard title="Stock alerte" value="8 articles" change="Réapprovisionnement" changeType="down" icon={<Package size={20} />} />
        <StatCard title="Factures dues" value="385K MAD" change="15 factures" changeType="neutral" icon={<CreditCard size={20} />} />
        <StatCard title="Clients actifs" value="124" change="+6 ce mois" changeType="up" icon={<Users size={20} />} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent orders */}
        <div className="bg-card rounded-xl border p-5">
          <h2 className="font-semibold text-foreground mb-4">Commandes récentes</h2>
          <table className="data-table">
            <thead>
              <tr>
                <th>Réf.</th>
                <th>Client</th>
                <th>Montant</th>
                <th>Statut</th>
              </tr>
            </thead>
            <tbody>
              {recentOrders.map((o) => (
                <tr key={o.id}>
                  <td className="font-medium text-foreground">{o.id}</td>
                  <td>{o.client}</td>
                  <td className="font-medium">{o.montant}</td>
                  <td>
                    <span className={
                      o.statut === "Livrée" ? "badge-success" :
                      o.statut === "En cours" || o.statut === "En production" ? "badge-info" :
                      "badge-warning"
                    }>{o.statut}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pipeline */}
        <div className="bg-card rounded-xl border p-5">
          <h2 className="font-semibold text-foreground mb-4">Pipeline commercial</h2>
          <div className="space-y-4">
            {[
              { stage: "Prospection", count: 18, value: "450K MAD", pct: 20 },
              { stage: "Qualification", count: 12, value: "680K MAD", pct: 35 },
              { stage: "Proposition", count: 8, value: "920K MAD", pct: 55 },
              { stage: "Négociation", count: 5, value: "1.1M MAD", pct: 75 },
              { stage: "Clôture", count: 3, value: "540K MAD", pct: 95 },
            ].map((s) => (
              <div key={s.stage}>
                <div className="flex justify-between text-sm mb-1">
                  <span className="font-medium text-foreground">{s.stage} ({s.count})</span>
                  <span className="text-muted-foreground">{s.value}</span>
                </div>
                <div className="h-2 bg-muted rounded-full overflow-hidden">
                  <div
                    className="h-full bg-primary rounded-full transition-all"
                    style={{ width: `${s.pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
