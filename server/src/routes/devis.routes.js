import { Router } from 'express';
import { devisController } from '../controllers/devis.controller.js';
import { pdfController }   from '../controllers/pdf.controller.js';
import { verifyJWT }        from '../middleware/verifyJWT.js';
import { checkRole }        from '../middleware/checkRole.js';
import { validate }         from '../middleware/validate.js';
import { devisCreateSchema, devisUpdateSchema } from '../schemas.js';

const router = Router();

router.use(verifyJWT);

router.get('/',    checkRole('crm', 'read'),  devisController.index);
router.get('/:id', checkRole('crm', 'read'),  devisController.show);
router.post('/',   checkRole('crm', 'write'), validate(devisCreateSchema),  devisController.create);
router.put('/:id', checkRole('crm', 'write'), validate(devisUpdateSchema),  devisController.update);
router.delete('/:id', checkRole('crm', 'write'), devisController.remove);

// POST /api/devis/:id/convertir → crée une commande
router.post('/:id/convertir', checkRole('crm', 'write'), devisController.convertToCommande);

// POST /api/devis/:id/envoyer → email au client (PDF joint), statut → ENVOYE
router.post('/:id/envoyer', checkRole('crm', 'write'), devisController.envoyer);

// WhatsApp — envoi du PDF via l'API Cloud, ou lien wa.me pré-rempli (sans config)
router.post('/:id/whatsapp',      checkRole('crm', 'write'), devisController.envoyerWhatsApp);
router.get('/:id/whatsapp-lien',  checkRole('crm', 'read'),  devisController.lienWhatsApp);

// GET /api/devis/:id/pdf — télécharger le devis en PDF
router.get('/:id/pdf', checkRole('crm', 'read'), pdfController.devis);

export default router;
