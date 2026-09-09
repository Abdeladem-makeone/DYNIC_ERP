import { usersService } from '../services/users.service.js';
import { z }           from 'zod';
import { isStrongPassword, PASSWORD_RULE } from '../utils/password.js';

const createSchema = z.object({
  nom:      z.string().min(1, 'Nom requis').max(100),
  prenom:   z.string().max(100).optional(),
  email:    z.string().email('Email invalide'),
  password: z.string().refine(isStrongPassword, `Mot de passe trop faible : ${PASSWORD_RULE}`),
  roleId:   z.string().min(1, 'Rôle requis'),
});

const updateSchema = z.object({
  isActive: z.boolean().optional(),
  roleId:   z.string().optional(),
  nom:      z.string().min(1).max(100).optional(),
  prenom:   z.string().max(100).optional(),
  // Réinitialisation du mot de passe d'un membre par l'admin.
  password: z.string().refine(isStrongPassword, `Mot de passe trop faible : ${PASSWORD_RULE}`).optional(),
}).partial();

export const usersController = {
  async index(_req, res, next) {
    try {
      res.json(await usersService.list());
    } catch (err) { next(err); }
  },

  async create(req, res, next) {
    try {
      const result = createSchema.safeParse(req.body);
      if (!result.success) {
        return res.status(422).json({ error: result.error.issues[0]?.message ?? 'Données invalides' });
      }
      const user = await usersService.create(result.data);
      res.status(201).json(user);
    } catch (err) { next(err); }
  },

  async update(req, res, next) {
    try {
      const result = updateSchema.safeParse(req.body);
      if (!result.success) {
        return res.status(422).json({ error: result.error.issues[0]?.message ?? 'Données invalides' });
      }
      // Prevent disabling yourself
      if (result.data.isActive === false && req.params.id === req.user.id) {
        return res.status(400).json({ error: 'Vous ne pouvez pas désactiver votre propre compte' });
      }
      res.json(await usersService.update(req.params.id, result.data));
    } catch (err) { next(err); }
  },

  async remove(req, res, next) {
    try {
      if (req.params.id === req.user.id) {
        return res.status(400).json({ error: 'Vous ne pouvez pas supprimer votre propre compte' });
      }
      res.json(await usersService.deactivate(req.params.id));
    } catch (err) { next(err); }
  },
};
