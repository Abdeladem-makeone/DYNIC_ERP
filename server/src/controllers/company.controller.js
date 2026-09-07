import { companyService } from '../services/company.service.js';
import { z }             from 'zod';

const companySchema = z.object({
  nom:            z.string().min(1, 'Raison sociale requise').max(200).optional(),
  ice:            z.string().max(20).optional().or(z.literal('')),
  if_fiscal:      z.string().max(20).optional().or(z.literal('')),
  rc:             z.string().max(20).optional().or(z.literal('')),
  patente:        z.string().max(20).optional().or(z.literal('')),
  cnss:           z.string().max(20).optional().or(z.literal('')),
  adresse:        z.string().max(500).optional().or(z.literal('')),
  telephone:      z.string().max(30).optional().or(z.literal('')),
  email:          z.string().email('Email invalide').optional().or(z.literal('')),
  site:           z.string().max(200).optional().or(z.literal('')),
  logoUrl:        z.string().optional(),        // data URL or https URL
  devise:         z.enum(['MAD', 'EUR', 'USD']).optional(),
  formatMontant:  z.enum(['fr-MA', 'en-US']).optional(),
  tauxTva:        z.array(z.object({
    label: z.string(),
    value: z.string(),
    actif: z.boolean(),
  })).optional(),
  mentionsDevis:    z.string().max(2000).optional(),
  mentionsFacture:  z.string().max(2000).optional(),
  modalitesPaiement: z.string().max(2000).optional().or(z.literal('')),
  tauxDevises:     z.array(z.object({
    code: z.string().min(3).max(3),
    taux: z.union([z.number().positive(), z.string()]),
  })).optional(),
  smtpHost:  z.string().max(200).optional().or(z.literal('')),
  smtpPort:  z.string().max(10).optional(),
  smtpUser:  z.string().max(200).optional().or(z.literal('')),
  smtpPass:  z.string().max(200).optional().or(z.literal('')),
  smtpActif: z.boolean().optional(),
  whatsappActif:   z.boolean().optional(),
  whatsappPhoneId: z.string().max(60).optional().or(z.literal('')),
  whatsappToken:   z.string().max(500).optional().or(z.literal('')),
}).partial();

export const companyController = {
  async get(_req, res, next) {
    try {
      const data = await companyService.get();
      // Never expose SMTP password in full
      if (data.smtpPass) data.smtpPass = '••••••••';
      res.json(data);
    } catch (err) { next(err); }
  },

  async update(req, res, next) {
    try {
      const result = companySchema.safeParse(req.body);
      if (!result.success) {
        const msg = result.error.issues[0]?.message ?? 'Données invalides';
        return res.status(422).json({ error: msg });
      }
      const data = await companyService.upsert(result.data);
      if (data.smtpPass) data.smtpPass = '••••••••';
      res.json(data);
    } catch (err) { next(err); }
  },
};
