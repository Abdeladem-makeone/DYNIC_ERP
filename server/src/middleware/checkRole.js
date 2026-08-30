import { prisma } from '../db.js';

/**
 * Vérifie qu'un utilisateur a un niveau de permission suffisant sur un module.
 *
 * @param {string} module     - ex: "crm", "finance", "stock"
 * @param {string} minLevel   - "read" | "write" | "full"
 *
 * Niveaux : none < read < write < full
 */
const LEVELS = { none: 0, read: 1, write: 2, full: 3 };

export const checkRole = (module, minLevel = 'read') =>
  async (req, res, next) => {
    try {
      const role = await prisma.role.findUnique({
        where: { id: req.user.roleId },
        select: { permissions: true },
      });

      if (!role) return res.status(403).json({ error: 'Rôle introuvable' });

      const perms = role.permissions || {};
      const userLevel = LEVELS[perms[module] ?? 'none'] ?? 0;
      const required  = LEVELS[minLevel] ?? 1;

      if (userLevel < required) {
        return res.status(403).json({ error: `Permission insuffisante sur le module "${module}"` });
      }
      next();
    } catch {
      res.status(500).json({ error: 'Erreur vérification permission' });
    }
  };
