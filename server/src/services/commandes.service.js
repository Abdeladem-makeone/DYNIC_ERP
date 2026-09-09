import { prisma } from '../db.js';
import { Decimal } from '@prisma/client/runtime/library';
import { nextNumero } from '../utils/reference.js';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function calcTotaux(lignes) {
  let sousTotal = new Decimal(0);
  const lignesCalc = lignes.map((l, i) => {
    const base  = new Decimal(l.prixUnitaire).mul(l.quantite);
    const apres = base.mul(1 - (l.remise || 0) / 100);
    sousTotal   = sousTotal.add(apres);
    return { ...l, ordre: i, total: apres };
  });
  const montantTva = lignes.reduce((acc, l) => {
    const ht = new Decimal(l.prixUnitaire).mul(l.quantite).mul(1 - (l.remise || 0) / 100);
    return acc.add(ht.mul((l.tva ?? 20) / 100));
  }, new Decimal(0));
  const total = sousTotal.add(montantTva);
  return { lignesCalc, sousTotal, montantTva, total };
}


// ─── Service ──────────────────────────────────────────────────────────────────

export const commandesService = {

  async findAll({ statut, clientId, search, page = 1, limit = 20 }) {
    const skip  = (page - 1) * limit;
    const where = {
      ...(statut   && { statut }),
      ...(clientId && { clientId }),
      ...(search && {
        OR: [
          { numero: { contains: search, mode: 'insensitive' } },
          { objet:  { contains: search, mode: 'insensitive' } },
          { client: { nom: { contains: search, mode: 'insensitive' } } },
        ],
      }),
    };
    const [data, total] = await Promise.all([
      prisma.commande.findMany({
        where, skip, take: limit,
        orderBy: { date: 'desc' },
        include: { client: { select: { id: true, nom: true } } },
      }),
      prisma.commande.count({ where }),
    ]);
    return { data, total, page, pages: Math.ceil(total / limit) };
  },

  async findOne(id) {
    const c = await prisma.commande.findUnique({
      where: { id },
      include: {
        client:   true,
        lignes:   { orderBy: { ordre: 'asc' } },
        devis:    { select: { id: true, numero: true } },
        factures: { select: { id: true, numero: true, statut: true, total: true } },
      },
    });
    if (!c) throw Object.assign(new Error('Commande introuvable'), { status: 404 });

    // Suivi de facturation (LOG-9, M4).
    const montantFacture = c.factures
      .filter(f => f.statut !== 'ANNULEE')
      .reduce((s, f) => s.add(f.total), new Decimal(0));
    const totalCmd = new Decimal(c.total);
    const brut     = totalCmd.sub(montantFacture);
    const reste    = brut.lt(0) ? new Decimal(0) : brut;
    return {
      ...c,
      montantFacture:  montantFacture.toFixed(2),
      resteAFacturer:  reste.toFixed(2),
      pourcentageFacture: totalCmd.gt(0) ? Number(montantFacture.div(totalCmd).mul(100).toFixed(1)) : 0,
    };
  },

  async create({ lignes = [], ...data }) {
    if (data.clientId) {
      const c = await prisma.client.findUnique({ where: { id: data.clientId }, select: { id: true } });
      if (!c) throw Object.assign(new Error('Client introuvable. Sélectionnez un client valide.'), { status: 404 });
    }
    return prisma.$transaction(async (tx) => {
      // M5 — conversion des prix saisis vers la devise de base.
      const taux = Number(data.tauxChange) || 1;
      data.devise     = (data.devise || 'MAD').toUpperCase();
      data.tauxChange = taux;
      const lignesConv = taux === 1
        ? lignes
        : lignes.map((l) => ({ ...l, prixUnitaire: Number(l.prixUnitaire) * taux }));

      const { lignesCalc, sousTotal, montantTva, total } = calcTotaux(lignesConv);
      const parseDate    = (d) => d ? new Date(d.length === 10 ? `${d}T00:00:00.000Z` : d) : undefined;
      const numero       = data.numero   || await nextNumero(tx, 'COMMANDE');
      const dateVal      = parseDate(data.date);
      const livraisonVal = parseDate(data.livraison);
      return tx.commande.create({
        data: {
          ...data,
          numero,
          date:      dateVal,
          livraison: livraisonVal,
          sousTotal,
          montantTva,
          total,
          lignes: { create: lignesCalc },
        },
        include: { lignes: true, client: { select: { id: true, nom: true } } },
      });
    });
  },

  async update(id, { lignes, ...data }) {
    const existing = await prisma.commande.findUnique({ where: { id }, select: { id: true } });
    if (!existing) throw Object.assign(new Error('Commande introuvable'), { status: 404 });

    // Convertir dates string → Date (UTC minuit)
    const parseDate = (d) => d ? new Date(d.length === 10 ? `${d}T00:00:00.000Z` : d) : undefined;
    if (data.date)      data.date      = parseDate(data.date);
    if (data.livraison) data.livraison = parseDate(data.livraison);

    if (lignes) {
      return prisma.$transaction(async (tx) => {
        await tx.ligneCommande.deleteMany({ where: { commandeId: id } });
        const { lignesCalc, sousTotal, montantTva, total } = calcTotaux(lignes);
        return tx.commande.update({
          where: { id },
          data: { ...data, sousTotal, montantTva, total, lignes: { create: lignesCalc } },
          include: { lignes: true, client: { select: { id: true, nom: true } } },
        });
      });
    }
    return prisma.commande.update({ where: { id }, data });
  },

  async remove(id) {
    const c = await prisma.commande.findUnique({
      where: { id },
      select: { factures: { select: { id: true } } },
    });
    if (!c) throw Object.assign(new Error('Commande introuvable'), { status: 404 });
    if (c.factures?.length > 0) {
      throw Object.assign(new Error('Impossible de supprimer une commande liée à une facture'), { status: 409 });
    }
    await prisma.commande.delete({ where: { id } });
  },

  /**
   * Facture une commande (LOG-9, M4). Trois modes :
   *  - `solde` (défaut) : facture le reste à facturer (copie intégrale au 1er appel,
   *    sinon une ligne forfaitaire par taux de TVA au prorata du reste).
   *  - `pourcentage` : `valeur` % du total, ventilé par taux de TVA.
   *  - `lignes` : sous-ensemble `[{ ligneId, quantite }]` des lignes de la commande.
   * Refuse tout dépassement du reste à facturer.
   */
  async convertToFacture(id, { mode = 'solde', valeur, lignes: lignesSel } = {}) {
    return prisma.$transaction(async (tx) => {
      const c = await tx.commande.findUnique({
        where: { id },
        include: {
          client:   true,
          lignes:   { orderBy: { ordre: 'asc' } },
          factures: { select: { id: true, numero: true, statut: true, total: true } },
        },
      });
      if (!c) throw Object.assign(new Error('Commande introuvable'), { status: 404 });
      if (c.statut === 'ANNULEE') {
        throw Object.assign(new Error('Impossible de facturer une commande annulée'), { status: 422 });
      }
      if (!c.lignes || c.lignes.length === 0) {
        throw Object.assign(new Error('Impossible de facturer une commande sans lignes'), { status: 422 });
      }

      // Reste à facturer = total commande − Σ factures (hors ANNULEE).
      const totalCmd     = new Decimal(c.total);
      const dejaFacture  = c.factures
        .filter(f => f.statut !== 'ANNULEE')
        .reduce((s, f) => s.add(f.total), new Decimal(0));
      const reste = totalCmd.sub(dejaFacture);
      if (reste.lte(0.001)) {
        throw Object.assign(
          new Error(`Commande déjà entièrement facturée (${c.factures.map(f => f.numero).join(', ')})`),
          { status: 409 },
        );
      }

      // HT net par taux de TVA (sert aux modes pourcentage / solde prorata).
      const htParTaux = () => {
        const m = new Map();
        for (const l of c.lignes) {
          const ht   = new Decimal(l.prixUnitaire).mul(l.quantite).mul(1 - (Number(l.remise) || 0) / 100);
          const taux = Number(l.tva ?? 20);
          m.set(taux, (m.get(taux) ?? new Decimal(0)).add(ht));
        }
        return m;
      };
      const forfaitParTaux = (map, facteur, prefixe) => {
        const multi = map.size > 1;
        return [...map.entries()].map(([taux, ht], i) => {
          const montant = ht.mul(facteur);
          return {
            ordre: i, produitId: undefined,
            designation: `${prefixe} — ${c.numero}${multi ? ` (TVA ${taux} %)` : ''}`,
            description: null, quantite: 1, unite: 'forfait',
            prixUnitaire: montant, remise: 0, tva: taux,
          };
        }).filter(l => new Decimal(l.prixUnitaire).gt(0));
      };

      let rawLignes;
      let objet;

      if (mode === 'lignes') {
        if (!lignesSel || !lignesSel.length) {
          throw Object.assign(new Error('Aucune ligne sélectionnée'), { status: 422 });
        }
        const byId = new Map(c.lignes.map(l => [l.id, l]));
        rawLignes = lignesSel.map((sel, i) => {
          const src = byId.get(sel.ligneId);
          if (!src) throw Object.assign(new Error(`Ligne ${sel.ligneId} absente de la commande`), { status: 422 });
          const q = Number(sel.quantite);
          if (!(q > 0) || q > Number(src.quantite) + 1e-9) {
            throw Object.assign(
              new Error(`Quantité ${q} invalide pour « ${src.designation} » (max ${src.quantite})`),
              { status: 422 },
            );
          }
          return {
            ordre: i, produitId: src.produitId ?? undefined,
            designation: src.designation, description: src.description,
            quantite: q, unite: src.unite, prixUnitaire: src.prixUnitaire,
            remise: src.remise, tva: src.tva,
          };
        });
        objet = `Facturation partielle — ${c.objet ?? c.numero}`;

      } else if (mode === 'pourcentage') {
        const pct = new Decimal(valeur ?? 0);
        if (pct.lte(0) || pct.gt(100)) {
          throw Object.assign(new Error('Pourcentage attendu entre 1 et 100'), { status: 422 });
        }
        rawLignes = forfaitParTaux(htParTaux(), pct.div(100), `Situation ${pct.toFixed(0)} %`);
        objet = `Situation ${pct.toFixed(0)} % — ${c.objet ?? c.numero}`;

      } else { // solde
        if (dejaFacture.lte(0.001)) {
          rawLignes = c.lignes.map((l, i) => ({
            ordre: i, produitId: l.produitId ?? undefined,
            designation: l.designation, description: l.description,
            quantite: l.quantite, unite: l.unite, prixUnitaire: l.prixUnitaire,
            remise: l.remise, tva: l.tva,
          }));
          objet = c.objet;
        } else {
          const ratio = totalCmd.gt(0) ? reste.div(totalCmd) : new Decimal(1);
          rawLignes = forfaitParTaux(htParTaux(), ratio, 'Solde');
          objet = `Solde — ${c.objet ?? c.numero}`;
        }
      }

      const { lignesCalc, sousTotal, montantTva, total } = calcTotaux(rawLignes);

      // Garde-fou : ne pas dépasser le reste à facturer (tolérance 0,5 %).
      if (total.gt(reste.mul(1.005))) {
        throw Object.assign(
          new Error(`Facturation de ${total.toFixed(2)} dépasse le reste à facturer (${reste.toFixed(2)})`),
          { status: 422 },
        );
      }

      const numero  = await nextNumero(tx, 'FACTURE');
      const facture = await tx.facture.create({
        data: {
          numero,
          clientId:   c.clientId,
          commandeId: c.id,
          objet,
          devise:     c.devise,       // M5 — lignes déjà en devise de base
          tauxChange: c.tauxChange,
          sousTotal, montantTva, total,
          lignes: { create: lignesCalc },
        },
        include: {
          client: { select: { id: true, nom: true, email: true, telephone: true } },
          lignes: { orderBy: { ordre: 'asc' } },
        },
      });

      if (c.statut !== 'EN_COURS' && c.statut !== 'LIVREE') {
        await tx.commande.update({ where: { id }, data: { statut: 'EN_COURS' } });
      }

      return facture;
    });
  },
};
