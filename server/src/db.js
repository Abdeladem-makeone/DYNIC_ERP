import { PrismaClient } from '@prisma/client';

// Singleton Prisma — évite les connexions multiples en dev (HMR)
const globalForPrisma = globalThis;

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['query', 'error'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;

// Reconnexion automatique après connection reset (Supabase idle timeout)
prisma.$on('error', async (e) => {
  if (e.message?.includes('ConnectionReset') || e.message?.includes('10054')) {
    try {
      await prisma.$disconnect();
      await prisma.$connect();
    } catch {
      // La prochaine requête tentera une reconnexion automatique
    }
  }
});
