/**
 * Backfill des compteurs de numérotation (Phase 3 — LOG-7 / M7).
 * À exécuter UNE FOIS après `prisma db push` du modèle DocumentCounter.
 *
 * Pour chaque type de document, lit le plus grand numéro de séquence existant
 * et positionne DocumentCounter(scope, année courante) juste au-dessus, afin
 * que la numérotation continue sans collision ni redémarrage à 1.
 *
 * Idempotent : ne fait que remonter la valeur (jamais la baisser).
 */
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const YEAR = new Date().getFullYear();

const lastSeq = (s = '') => {
  const m = String(s).match(/(\d+)\s*$/);
  return m ? parseInt(m[1], 10) : 0;
};
const maxSeq = (rows, field) => rows.reduce((mx, r) => Math.max(mx, lastSeq(r[field])), 0);

async function setCounter(scope, valeur) {
  if (valeur <= 0) { console.log(`  · ${scope} : rien à reporter`); return; }
  const existing = await prisma.documentCounter.findUnique({ where: { scope_annee: { scope, annee: YEAR } } });
  const target = Math.max(valeur, existing?.valeur ?? 0);
  await prisma.documentCounter.upsert({
    where:  { scope_annee: { scope, annee: YEAR } },
    create: { scope, annee: YEAR, valeur: target },
    update: { valeur: target },
  });
  console.log(`  ✔ ${scope} (${YEAR}) → ${target}`);
}

async function main() {
  console.log(`🔢 Backfill compteurs — année ${YEAR}\n`);

  const [devis, commandes, factures, achats, ecritures] = await Promise.all([
    prisma.devis.findMany({ select: { numero: true } }),
    prisma.commande.findMany({ select: { numero: true } }),
    prisma.facture.findMany({ select: { numero: true } }),
    prisma.achat.findMany({ select: { numero: true } }),
    prisma.ecritureComptable.findMany({ select: { ref: true, journal: true } }),
  ]);

  await setCounter('DEVIS',    maxSeq(devis, 'numero'));
  await setCounter('COMMANDE', maxSeq(commandes, 'numero'));
  await setCounter('FACTURE',  maxSeq(factures, 'numero'));
  await setCounter('ACHAT',    maxSeq(achats, 'numero'));

  const parJournal = {};
  for (const e of ecritures) {
    const j = e.journal || 'OD';
    parJournal[j] = Math.max(parJournal[j] ?? 0, lastSeq(e.ref));
  }
  for (const [j, v] of Object.entries(parJournal)) await setCounter(`ECRITURE:${j}`, v);

  console.log('\n✅ Backfill terminé.');
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
