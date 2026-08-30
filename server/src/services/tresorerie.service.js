import { prisma } from '../db.js';

export const tresorerieService = {

  /**
   * Cashflow mensuel sur N mois.
   * @param {number} mois  - nombre de mois à afficher
   * @param {string} debut - date ISO optionnelle (borne inférieure)
   * @param {string} fin   - date ISO optionnelle (borne supérieure)
   */
  async cashflow({ mois = 12, debut, fin } = {}) {
    let since, until;

    if (debut) {
      since = new Date(debut);
    } else {
      since = new Date();
      since.setMonth(since.getMonth() - mois + 1);
      since.setDate(1);
      since.setHours(0, 0, 0, 0);
    }

    if (fin) {
      until = new Date(fin + 'T23:59:59');
    }

    const dateFilter = {
      gte: since,
      ...(until && { lte: until }),
    };

    const [paiements, depenses] = await Promise.all([
      prisma.paiement.findMany({
        where: { date: dateFilter },
        select: { montant: true, date: true },
      }),
      prisma.depense.findMany({
        where: { date: dateFilter, statut: { in: ['APPROUVEE', 'REMBOURSEE'] } },
        select: { montant: true, date: true },
      }),
    ]);

    const map = {};
    const label = (d) => {
      const dt = new Date(d);
      return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
    };

    paiements.forEach(p => {
      const k = label(p.date);
      if (!map[k]) map[k] = { mois: k, recettes: 0, depenses: 0 };
      map[k].recettes += Number(p.montant);
    });

    depenses.forEach(d => {
      const k = label(d.date);
      if (!map[k]) map[k] = { mois: k, recettes: 0, depenses: 0 };
      map[k].depenses += Number(d.montant);
    });

    return Object.values(map)
      .sort((a, b) => a.mois.localeCompare(b.mois))
      .map(m => ({
        ...m,
        recettes: +m.recettes.toFixed(2),
        depenses: +m.depenses.toFixed(2),
        net:      +(m.recettes - m.depenses).toFixed(2),
      }));
  },

  /** Solde global (toutes dates) */
  async solde() {
    const [totalPaiements, totalDepenses] = await Promise.all([
      prisma.paiement.aggregate({ _sum: { montant: true } }),
      prisma.depense.aggregate({
        where: { statut: { in: ['APPROUVEE', 'REMBOURSEE'] } },
        _sum:  { montant: true },
      }),
    ]);
    const recettes = Number(totalPaiements._sum.montant ?? 0);
    const charges  = Number(totalDepenses._sum.montant  ?? 0);
    return { recettes, charges, solde: +(recettes - charges).toFixed(2) };
  },

  /**
   * Dernières transactions (paiements entrants + dépenses sortantes fusionnés).
   * @param {number}  limit  - nombre max de transactions
   * @param {string}  type   - 'recette' | 'depense' | undefined (tous)
   * @param {string}  debut  - date ISO
   * @param {string}  fin    - date ISO
   */
  async transactions({ limit = 30, type, debut, fin } = {}) {
    const dateFilter = (debut || fin) ? {
      ...(debut && { gte: new Date(debut) }),
      ...(fin   && { lte: new Date(fin + 'T23:59:59') }),
    } : undefined;

    const fetchPaiements = !type || type === 'recette';
    const fetchDepenses  = !type || type === 'depense';

    const [paiements = [], depenses = []] = await Promise.all([
      fetchPaiements ? prisma.paiement.findMany({
        take:    limit,
        orderBy: { date: 'desc' },
        where:   dateFilter ? { date: dateFilter } : undefined,
        include: { facture: { select: { numero: true, client: { select: { nom: true } } } } },
      }) : [],
      fetchDepenses ? prisma.depense.findMany({
        take:    limit,
        orderBy: { date: 'desc' },
        where:   dateFilter ? { date: dateFilter } : undefined,
        include: { employe: { select: { nom: true, prenom: true } } },
      }) : [],
    ]);

    const txPaiements = paiements.map(p => ({
      id:          p.id,
      type:        'recette',
      montant:     Number(p.montant),
      date:        p.date,
      description: p.facture?.client?.nom ?? 'Client',
      reference:   p.facture?.numero,
      mode:        p.mode,
    }));

    const txDepenses = depenses.map(d => ({
      id:          d.id,
      type:        'depense',
      montant:     -Number(d.montant),
      date:        d.date,
      description: d.description ?? d.fournisseur ?? d.categorie,
      categorie:   d.categorie,
      statut:      d.statut,
    }));

    return [...txPaiements, ...txDepenses]
      .sort((a, b) => new Date(b.date) - new Date(a.date))
      .slice(0, limit);
  },
};
