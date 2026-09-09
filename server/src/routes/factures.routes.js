import { Router } from 'express';
import { facturesController } from '../controllers/factures.controller.js';
import { avoirsController }   from '../controllers/avoirs.controller.js';
import { pdfController }      from '../controllers/pdf.controller.js';
import { verifyJWT }           from '../middleware/verifyJWT.js';
import { checkRole }           from '../middleware/checkRole.js';
import { validate }            from '../middleware/validate.js';
import { factureCreateSchema, factureUpdateSchema, paiementSchema, avoirFromFactureSchema } from '../schemas.js';

const router = Router();

router.use(verifyJWT);

router.get('/',      checkRole('finance', 'read'),  facturesController.index);
router.get('/stats', checkRole('finance', 'read'),  facturesController.stats);
router.get('/:id',   checkRole('finance', 'read'),  facturesController.show);
router.post('/',   checkRole('finance', 'write'), validate(factureCreateSchema),  facturesController.create);
router.put('/:id', checkRole('finance', 'write'), validate(factureUpdateSchema),  facturesController.update);

// POST /api/factures/:id/paiements — enregistrer un paiement
router.post('/:id/paiements', checkRole('finance', 'write'), validate(paiementSchema), facturesController.addPaiement);

// DELETE /api/factures/:id/paiements/:paiementId — supprimer un paiement
router.delete('/:id/paiements/:paiementId', checkRole('finance', 'write'), facturesController.deletePaiement);

// POST /api/factures/:id/avoir — émettre un avoir depuis la facture (M2, LOG-4)
router.post('/:id/avoir', checkRole('finance', 'write'), validate(avoirFromFactureSchema), avoirsController.createFromFacture);

// POST /api/factures/relancer — passe en revue les factures échues (M13)
router.post('/relancer', checkRole('finance', 'write'), facturesController.relancer);

// POST /api/factures/:id/envoyer — email au client (PDF joint), BROUILLON → ENVOYEE
router.post('/:id/envoyer', checkRole('finance', 'write'), facturesController.envoyer);

// WhatsApp — envoi du PDF via l'API Cloud, ou lien wa.me pré-rempli (sans config)
router.post('/:id/whatsapp',      checkRole('finance', 'write'), facturesController.envoyerWhatsApp);
router.get('/:id/whatsapp-lien',  checkRole('finance', 'read'),  facturesController.lienWhatsApp);

// DELETE /api/factures/:id — supprimer une facture (sans paiements)
router.delete('/:id', checkRole('finance', 'write'), facturesController.remove);

// GET /api/factures/:id/pdf — télécharger la facture en PDF
router.get('/:id/pdf', checkRole('finance', 'read'), pdfController.facture);

export default router;
