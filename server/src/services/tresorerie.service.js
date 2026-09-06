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
   * Trésorerie prévisionnelle (M14) sur `jours` (défaut 90).
   * Part du solde canonique, y ajoute les encaissements attendus (soldes de
   * factures non réglées à leur échéance) et retranche les décaissements
   * attendus (dépenses en attente + achats non réglés). Les échéances passées
   * sont regroupées en « immédiat » (semaine 0).
   */
  async previsionnel({ jours = 90 } = {}) {
    const j = Math.min(Math.max(Number(jours) || 90, 7), 365);
    const now = new Date(); now.setHours(0, 0, 0, 0);
    const horizon = new Date(now); horizon.setDate(horizon.getDate() + j);

    const { solde: soldeActuel } = await this.solde();

    const [factures, depenses, achats, facturesFrn] = await Promise.all([
      prisma.facture.findMany({
        where:  { statut: { notIn: ['PAYEE', 'ANNULEE'] } },
        select: { numero: true, total: true, montantPaye: true, echeance: true, date: true,
                  client: { select: { nom: true } } },
      }),
      prisma.depense.findMany({
        where:  { statut: 'EN_ATTENTE' },
        select: { montant: true, date: true, categorie: true, fournisseur: true },
      }),
      prisma.achat.findMany({
        where:  { statut: { in: ['COMMANDE', 'PARTIELLEMENT_RECU', 'RECU'] } },
        select: { id: true, numero: true, total: true, date: true, livraison: true, fournisseur: true,
                  facturesFournisseurs: { select: { id: true } } },
      }),
      prisma.factureFournisseur.findMany({
        where:  { statut: { in: ['A_PAYER', 'PARTIELLEMENT_PAYEE', 'LITIGE'] } },
        select: { numero: true, total: true, montantPaye: true, echeance: true, date: true, fournisseur: true },
      }),
    ]);

    const flux = [];
    const push = (dateSrc, sens, montant, libelle, reference) => {
      const m = Number(montant);
      if (!(m > 0)) return;
      let d = dateSrc ? new Date(dateSrc) : new Date(now);
      if (isNaN(+d)) d = new Date(now);
      d.setHours(0, 0, 0, 0);
      const echu = d < now;
      flux.push({
        date:      (echu ? now : d).toISOString().slice(0, 10),
        echu,
        sens,                                   // 'in' | 'out'
        montant:   +m.toFixed(2),
        libelle,
        reference: reference ?? null,
      });
    };

    for (const f of factures) {
      const reste = Number(f.total) - Number(f.montantPaye);
      push(f.echeance ?? f.date, 'in', reste, `Facture ${f.numero} — ${f.client?.nom ?? ''}`.trim(), f.numero);
    }
    for (const d of depenses) {
      push(d.date, 'out', d.montant, `Dépense ${d.categorie}${d.fournisseur ? ` — ${d.fournisseur}` : ''}`);
    }
    // Dette fournisseur : la facture fournisseur fait foi ; le BC n'est retenu
    // que s'il n'a encore donné lieu à aucune facture fournisseur.
    for (const ff of facturesFrn) {
      const reste = Number(ff.total) - Number(ff.montantPaye);
      push(ff.echeance ?? ff.date, 'out', reste, `Facture frn ${ff.numero} — ${ff.fournisseur}`, ff.numero);
    }
    for (const a of achats) {
      if (a.facturesFournisseurs.length) continue;
      push(a.livraison ?? a.date, 'out', a.total, `Achat ${a.numero} — ${a.fournisseur}`, a.numero);
    }

    // Série hebdomadaire (lundi) de maintenant à l'horizon.
    const lundi = (dt) => {
      const x = new Date(dt); x.setHours(0, 0, 0, 0);
      x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
      return x;
    };
    const semaines = [];
    for (let s = lundi(now); s <= horizon; s.setDate(s.getDate() + 7)) {
      semaines.push({ semaine: new Date(s).toISOString().slice(0, 10), encaissements: 0, decaissements: 0 });
    }
    const idxSemaine = (isoDate) => {
      const cible = lundi(new Date(isoDate)).getTime();
      let i = semaines.findIndex((w) => new Date(w.semaine).getTime() === cible);
      if (i < 0) i = new Date(isoDate) < now ? 0 : semaines.length - 1;
      return i;
    };

    for (const x of flux) {
      const i = idxSemaine(x.date);
      if (x.sens === 'in') semaines[i].encaissements += x.montant;
      else                 semaines[i].decaissements += x.montant;
    }

    let cumul = soldeActuel;
    let pointBas = { date: now.toISOString().slice(0, 10), solde: soldeActuel };
    const serie = semaines.map((w) => {
      cumul += w.encaissements - w.decaissements;
      const solde = +cumul.toFixed(2);
      if (solde < pointBas.solde) pointBas = { date: w.semaine, solde };
      return {
        semaine:        w.semaine,
        encaissements:  +w.encaissements.toFixed(2),
        decaissements:  +w.decaissements.toFixed(2),
        soldeProjete:   solde,
      };
    });

    const horizonAt = (n) => {
      const lim = new Date(now); lim.setDate(lim.getDate() + n);
      const inRange = flux.filter((x) => new Date(x.date) <= lim);
      const enc = inRange.filter((x) => x.sens === 'in').reduce((s, x) => s + x.montant, 0);
      const dec = inRange.filter((x) => x.sens === 'out').reduce((s, x) => s + x.montant, 0);
      return { jours: n, encaissements: +enc.toFixed(2), decaissements: +dec.toFixed(2), soldeProjete: +(soldeActuel + enc - dec).toFixed(2) };
    };

    return {
      genereLe:    new Date().toISOString(),
      jours:       j,
      soldeActuel: +soldeActuel.toFixed(2),
      horizons:    [horizonAt(30), horizonAt(60), horizonAt(90)].filter((h) => h.jours <= j || h.jours === 30),
      pointBas,
      alerte:      pointBas.solde < 0,
      serie,
      flux:        flux.sort((a, b) => a.date.localeCompare(b.date)).slice(0, 200),
    };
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
