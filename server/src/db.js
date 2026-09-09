import { PrismaClient } from '@prisma/client';
import { getContext } from './utils/requestContext.js';

// Singleton Prisma — évite les connexions multiples en dev (HMR)
const globalForPrisma = globalThis;

const base =
  globalForPrisma.prismaBase ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['query', 'error'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') globalForPrisma.prismaBase = base;

// Reconnexion automatique après connection reset (Supabase idle timeout)
base.$on('error', async (e) => {
  if (e.message?.includes('ConnectionReset') || e.message?.includes('10054')) {
    try {
      await base.$disconnect();
      await base.$connect();
    } catch {
      // La prochaine requête tentera une reconnexion automatique
    }
  }
});

// ─── Audit trail automatique (Phase 9, M11) ──────────────────────────────────
// Écrit une ligne `AuditLog` pour chaque create/update/delete sur un modèle
// sensible. L'écriture est *fire-and-forget* et ne peut jamais casser la
// mutation métier (pool à 1 connexion : pas de lecture « avant » supplémentaire,
// on se contente de la valeur retournée par l'opération).

const AUDITED = new Set([
  'Facture', 'Paiement', 'Devis', 'Commande', 'Avoir', 'Depense',
  'Client', 'Produit', 'User', 'Role', 'Company',
]);
const ACTION = { create: 'CREATE', update: 'UPDATE', delete: 'DELETE' };
const SENSIBLE = ['password', 'motDePasse', 'passwordHash', 'hash', 'smtpPass', 'refreshToken', 'token'];

function sanitize(rec) {
  if (!rec || typeof rec !== 'object') return undefined;
  let plain;
  try { plain = JSON.parse(JSON.stringify(rec)); } catch { return undefined; }
  for (const k of SENSIBLE) if (k in plain) plain[k] = '***';
  return plain;
}

export const prisma = base.$extends({
  query: {
    $allModels: {
      async $allOperations({ model, operation, args, query }) {
        const result = await query(args);

        if (AUDITED.has(model) && ACTION[operation]) {
          const rec  = result && typeof result === 'object' ? result : null;
          const ctx  = getContext();
          const data = {
            userId:     ctx.userId ?? null,
            action:     ACTION[operation],
            entityType: model,
            entityId:   rec?.id ?? args?.where?.id ?? null,
            avant:      operation === 'delete' ? sanitize(rec) : undefined,
            apres:      operation === 'delete' ? undefined : sanitize(rec),
            ip:         ctx.ip ?? null,
            userAgent:  ctx.userAgent ?? null,
          };
          base.auditLog.create({ data }).catch(() => {});
        }

        return result;
      },
    },
  },
});
