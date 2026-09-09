import { prisma } from '../db.js';

export const dashboardService = {

  // ── KPIs complets pour la période donnée ─────────────────────────────────
  async getKpis(months = 6) {
    const now   = new Date();
    const start = new Date(now.getFullYear(), now.getMonth() - months + 1, 1);
    const prev  = new Date(now.getFullYear(), now.getMonth() - months * 2 + 1, 1);
    const mid   = new Date(now.getFullYear(), now.getMonth() - months + 1, 1); // start of prev period

    const [
      caSlice, caPrev,
      depSlice, depPrev,
      clientsActifs, devisSlice, devisAcceptes,
      interventionsList,
      ticketsOuverts,
      projets,
      employesActifs, employesTotal,
      tempsSlice,
      mouvementsRecents,
      facturesEnRetard,
    ] = await Promise.all([
      // Finance — CA
      prisma.facture.aggregate({
        where: { statut: { in: ['ENVOYEE', 'PARTIELLEMENT_PAYEE', 'PAYEE', 'EN_RETARD'] }, date: { gte: start } },
        _sum: { total: true },
      }),
      prisma.facture.aggregate({
        where: { statut: { in: ['ENVOYEE', 'PARTIELLEMENT_PAYEE', 'PAYEE', 'EN_RETARD'] }, date: { gte: prev, lt: mid } },
        _sum: { total: true },
      }),
      // Finance — Dépenses
      prisma.depense.aggregate({
        where: { statut: { in: ['APPROUVEE', 'REMBOURSEE'] }, date: { gte: start } },
        _sum: { montant: true },
      }),
      prisma.depense.aggregate({
        where: { statut: { in: ['APPROUVEE', 'REMBOURSEE'] }, date: { gte: prev, lt: mid } },
        _sum: { montant: true },
      }),
      // CRM
      prisma.client.count({ where: { statut: 'CLIENT' } }),
      prisma.devis.count({ where: { date: { gte: start }, statut: { not: 'BROUILLON' } } }),
      prisma.devis.count({ where: { date: { gte: start }, statut: 'ACCEPTE' } }),
      // Services
      prisma.intervention.findMany({
        where: { createdAt: { gte: start } },
        select: { statut: true, duree: true },
      }),
      prisma.supportTicket.count({ where: { statut: { in: ['OUVERT', 'EN_COURS'] } } }),
      // Projets
      prisma.projet.findMany({
        select: { statut: true, progression: true, budget: true, coutReel: true },
      }),
      // Équipe
      prisma.employe.count({ where: { actif: true } }),
      prisma.employe.count(),
      prisma.temps.aggregate({
        where: { date: { gte: start } },
        _sum: { heures: true },
      }),
      // Stock — mouvements récents
      prisma.mouvementStock.count({ where: { date: { gte: new Date(Date.now() - 7 * 86400000) } } }),
      // Finance — factures en retard
      prisma.facture.count({ where: { statut: 'EN_RETARD' } }),
    ]);

    // Stock alertes
    const produits = await prisma.produit.findMany({
      where: { actif: true, stockMin: { gt: 0 } },
      include: { stocks: { select: { quantite: true } } },
    });
    const stockAlertes = produits.filter(p =>
      p.stocks.reduce((sum, s) => sum + Number(s.quantite), 0) < Number(p.stockMin)
    ).length;

    // Calculs
    const caVal   = Number(caSlice._sum.total  || 0);
    const caPV    = Number(caPrev._sum.total   || 0);
    const depVal  = Number(depSlice._sum.montant || 0);
    const depPV   = Number(depPrev._sum.montant || 0);
    const margVal = caVal - depVal;
    const margPV  = caPV  - depPV;
    const pct     = (a, b) => b > 0 ? Math.round(((a - b) / b) * 100) : 0;

    const intTerminees   = interventionsList.filter(i => i.statut === 'TERMINEE');
    const tauxResolution = interventionsList.length > 0
      ? Math.round((intTerminees.length / interventionsList.length) * 100) : 0;
    const dureeMoyenne   = intTerminees.length > 0
      ? Number((intTerminees.reduce((s, i) => s + Number(i.duree || 0), 0) / intTerminees.length).toFixed(1)) : 0;

    const projActifs   = projets.filter(p => ['EN_ATTENTE', 'EN_COURS'].includes(p.statut));
    const projEnRetard = projets.filter(p => p.statut === 'EN_RETARD');
    const projTermines = projets.filter(p => p.statut === 'TERMINE');
    const avancMoy     = projActifs.length > 0
      ? Math.round(projActifs.reduce((s, p) => s + p.progression, 0) / projActifs.length) : 0;
    const budgetTotal  = projActifs.reduce((s, p) => s + Number(p.budget), 0);
    const rentabilite  = projTermines.length > 0
      ? Math.round(projTermines.reduce((s, p) => {
          const b = Number(p.budget); const c = Number(p.coutReel);
          return s + (b > 0 ? ((b - c) / b) * 100 : 0);
        }, 0) / projTermines.length) : 0;

    const heuresSaisies = Number(tempsSlice._sum.heures || 0);

    return {
      finance: {
        ca:      { valeur: caVal,   precedent: caPV,  evolution: pct(caVal,  caPV)  },
        depenses:{ valeur: depVal,  precedent: depPV, evolution: pct(depVal, depPV) },
        marge:   { valeur: margVal, precedent: margPV,evolution: pct(margVal,margPV),
          pct: caVal > 0 ? Math.round((margVal / caVal) * 100) : 0 },
      },
      crm: {
        clientsActifs,
        devisEnvoyes: devisSlice,
        devisAcceptes,
        tauxConversion: devisSlice > 0 ? Math.round((devisAcceptes / devisSlice) * 100) : 0,
      },
      services: {
        interventionsTotal: interventionsList.length,
        dureeMoyenne,
        tauxResolution,
        ticketsOuverts,
      },
      projets: {
        actifs:           projActifs.length,
        enRetard:         projEnRetard.length,
        avancementMoyen:  avancMoy,
        budgetTotal,
        rentabilite,
      },
      stock: {
        articles:          produits.length,
        alertes:           stockAlertes,
        mouvementsRecents: mouvementsRecents,
      },
      equipe: {
        actifs:  employesActifs,
        total:   employesTotal,
        heures:  heuresSaisies,
      },
      finances: {
        facturesEnRetard,
      },
    };
  },

  // ── Données graphique CA vs Dépenses ─────────────────────────────────────
  async getChartData(months = 6) {
    const now  = new Date();
    const data = [];

    for (let i = months - 1; i >= 0; i--) {
      const d     = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const start = new Date(d.getFullYear(), d.getMonth(), 1);
      const end   = new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59);

      const [ca, dep] = await Promise.all([
        prisma.facture.aggregate({
          where: { statut: { in: ['ENVOYEE', 'PARTIELLEMENT_PAYEE', 'PAYEE', 'EN_RETARD'] }, date: { gte: start, lte: end } },
          _sum: { total: true },
        }),
        prisma.depense.aggregate({
          where: { statut: { in: ['APPROUVEE', 'REMBOURSEE'] }, date: { gte: start, lte: end } },
          _sum: { montant: true },
        }),
      ]);

      const caVal  = Number(ca._sum.total   || 0);
      const depVal = Number(dep._sum.montant || 0);
      data.push({
        mois:     d.toLocaleDateString('fr-FR', { month: 'short', year: '2-digit' }),
        ca:       caVal,
        depenses: depVal,
        marge:    caVal - depVal,
      });
    }

    return data;
  },

  // ── Activité récente ──────────────────────────────────────────────────────
  async getActivity() {
    const [factures, clients, intParType] = await Promise.all([
      prisma.facture.findMany({
        take: 5,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true, numero: true, total: true, statut: true,
          echeance: true, date: true,
          client: { select: { nom: true } },
        },
      }),
      prisma.client.findMany({
        take: 5,
        orderBy: { createdAt: 'desc' },
        select: { id: true, nom: true, email: true, type: true, statut: true, ville: true, createdAt: true },
      }),
      prisma.intervention.groupBy({
        by: ['type'],
        _count: { id: true },
      }),
    ]);

    return {
      recentFactures: factures,
      recentClients:  clients,
      intParType:     intParType.map(r => ({ type: r.type, count: r._count.id })),
    };
  },
};
