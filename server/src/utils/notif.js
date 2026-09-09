import { prisma } from '../db.js';

/**
 * Créer une notification pour un ou plusieurs utilisateurs.
 * @param {string|string[]} userIds
 * @param {{ type?: string, titre: string, message: string, lien?: string }} data
 */
export async function createNotif(userIds, { type = 'info', titre, message, lien } = {}) {
  const ids = Array.isArray(userIds) ? userIds : [userIds];
  if (!ids.length) return;
  await prisma.notification.createMany({
    data: ids.map(userId => ({ userId, type, titre, message, lien })),
  });
}

/**
 * Retourner tous les userIds admin pour notifier les admins.
 */
export async function getAdminUserIds() {
  const admins = await prisma.user.findMany({
    where: {
      isActive: true,
      role: { nom: { in: ['admin', 'Admin', 'ADMIN'] } },
    },
    select: { id: true },
  });
  return admins.map(u => u.id);
}
