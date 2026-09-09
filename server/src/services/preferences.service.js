import { prisma } from '../db.js';

const DEFAULTS = {
  theme:                  'light',
  language:               'fr',
  notificationsEmail:     true,
  notificationsPush:      false,
  notificationsFactures:  true,
  notificationsCommandes: true,
  notificationsMessages:  true,
};

export const preferencesService = {
  async get(userId) {
    const prefs = await prisma.userPreferences.findUnique({ where: { userId } });
    return prefs ?? { userId, ...DEFAULTS };
  },

  async upsert(userId, data) {
    const allowed = [
      'theme', 'language',
      'notificationsEmail', 'notificationsPush',
      'notificationsFactures', 'notificationsCommandes', 'notificationsMessages',
    ];
    const clean = Object.fromEntries(
      Object.entries(data).filter(([k]) => allowed.includes(k))
    );

    return prisma.userPreferences.upsert({
      where:  { userId },
      update: clean,
      create: { userId, ...DEFAULTS, ...clean },
    });
  },
};
