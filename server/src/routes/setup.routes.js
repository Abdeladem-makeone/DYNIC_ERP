/**
 * /api/setup — Installation initiale (aucune auth requise)
 * Accessible SEULEMENT si aucun utilisateur n'existe encore.
 */
import { Router } from 'express';
import { prisma }  from '../db.js';
import { hashPassword } from '../utils/hash.js';

const router = Router();

// ── GET /api/setup/status ─────────────────────────────────────────────────────
router.get('/status', async (_req, res, next) => {
  try {
    const count = await prisma.user.count();
    res.json({ done: count > 0 });
  } catch (e) { next(e); }
});

// ── POST /api/setup/complete ──────────────────────────────────────────────────
router.post('/complete', async (req, res, next) => {
  try {
    // Bloquer si déjà configuré
    const count = await prisma.user.count();
    if (count > 0) return res.status(409).json({ error: 'Installation déjà effectuée.' });

    const {
      // Étape 1 — config
      pays             = 'MA',
      langue           = 'fr',
      fuseau           = 'Africa/Casablanca',
      fuseauAjust      = 0,
      devise           = 'MAD',
      planComptable    = false,
      planComptableNom = null,
      planComptableEntries = [],  // tableau de { code, nom, type, classe }
      // Étape 2 — société
      nomSociete = 'Mon Entreprise',
      adresse, telephone, email: emailSociete,
      ice, rc, if_fiscal,
      // Étape 3 — admin
      adminEmail, adminPassword, adminNom,
      // Étape 4 — modules
      modules = {},
    } = req.body;

    if (!adminEmail || !adminPassword || !adminNom) {
      return res.status(400).json({ error: 'Email, mot de passe et nom admin sont requis.' });
    }
    if (adminPassword.length < 8) {
      return res.status(400).json({ error: 'Mot de passe trop court (min 8 caractères).' });
    }

    // Modules par défaut
    const modulesConfig = {
      clients:      true,
      produits:     true,
      facturation:  true,
      comptabilite: modules.comptabilite ?? false,
      sav:          modules.sav          ?? false,
      fabrication:  modules.fabrication  ?? false,
      rh:           modules.rh           ?? false,
    };

    // Locale de formatage selon la devise
    const localeMap = {
      MAD: 'fr-MA', EUR: 'fr-FR', USD: 'en-US',
      GBP: 'en-GB', DZD: 'ar-DZ', TND: 'ar-TN',
      SAR: 'ar-SA', AED: 'ar-AE', CAD: 'fr-CA',
      CHF: 'fr-CH',
    };
    const formatMontant = localeMap[devise] ?? 'fr-MA';

    // ── Créer le rôle Admin ───────────────────────────────────────────────────
    const role = await prisma.role.create({
      data: {
        nom:         'Admin',
        description: 'Administrateur système — accès complet',
        permissions: {
          crm:        'full',
          finance:    'full',
          stock:      'full',
          services:   'full',
          projets:    'full',
          equipe:     'full',
          analyse:    'full',
          parametres: 'full',
        },
      },
    });

    // ── Créer l'utilisateur admin ─────────────────────────────────────────────
    const hashedPwd = await hashPassword(adminPassword);
    await prisma.user.create({
      data: {
        email:    adminEmail,
        password: hashedPwd,
        nom:      adminNom,
        roleId:   role.id,
        isActive: true,
      },
    });

    // ── Créer/mettre à jour la société ────────────────────────────────────────
    const companyData = {
      nom: nomSociete, adresse, telephone,
      email: emailSociete, ice, rc, if_fiscal,
      pays, langue, fuseau,
      fuseauAjust: parseInt(fuseauAjust, 10) || 0,
      devise,
      formatMontant,
      modules: modulesConfig,
      planComptable,
      planComptableNom: planComptableNom ?? null,
      setupDone: true,
    };

    await prisma.company.upsert({
      where:  { id: 'setup' },
      update: companyData,
      create: { id: 'setup', ...companyData },
    });

    // ── Taux de TVA si plan comptable activé ──────────────────────────────────
    if (planComptable) {
      const tauxParPays = {
        MA: [
          { taux: 20, compte: '4455' },
          { taux: 14, compte: '4455' },
          { taux: 10, compte: '4455' },
          { taux: 7,  compte: '4455' },
          { taux: 0,  compte: '4456' },
        ],
        FR: [
          { taux: 20,   compte: '44571' },
          { taux: 10,   compte: '44571' },
          { taux: 5.5,  compte: '44571' },
          { taux: 2.1,  compte: '44571' },
          { taux: 0,    compte: '44570' },
        ],
        ES: [
          { taux: 21,  compte: '477' },
          { taux: 10,  compte: '477' },
          { taux: 4,   compte: '477' },
          { taux: 0,   compte: '477' },
        ],
        default: [
          { taux: 20, compte: '4455' },
          { taux: 0,  compte: '4456' },
        ],
      };

      await prisma.company.update({
        where: { id: 'setup' },
        data: { tauxTva: tauxParPays[pays] ?? tauxParPays['default'] },
      });
    }

    // ── Seeder le plan comptable ──────────────────────────────────────────────
    if (planComptable && Array.isArray(planComptableEntries) && planComptableEntries.length > 0) {
      // Supprimer les entrées existantes pour ce pays (idempotent)
      await prisma.planComptable.deleteMany({ where: { pays } });

      // Insérer en batch
      await prisma.planComptable.createMany({
        data: planComptableEntries.map(e => ({
          code:     String(e.code),
          nom:      String(e.nom),
          type:     String(e.type),
          classe:   String(e.classe),
          pays:     String(pays),
          isSystem: true,
        })),
        skipDuplicates: true,
      });
    }

    res.json({ ok: true, message: 'Installation terminée. Vous pouvez vous connecter.' });
  } catch (e) { next(e); }
});

export default router;
