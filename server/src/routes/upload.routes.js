/**
 * Upload route — accepte un data URL base64 et renvoie une URL stockable.
 *
 * Implémentation actuelle : valide le data URL (format, type MIME réel via
 * magic-number, taille) et le renvoie tel quel. L'URL est stockée dans
 * Company.logoUrl (champ Text).
 *
 * Évolution vers un stockage objet :
 *   1. Ajouter SUPABASE_URL / SUPABASE_SERVICE_KEY à .env
 *   2. npm install @supabase/supabase-js
 *   3. Remplacer le passthrough par un upload bucket + URL signée.
 */
import { Router }   from 'express';
import { verifyJWT} from '../middleware/verifyJWT.js';
import { checkRole } from '../middleware/checkRole.js';

const router = Router();
router.use(verifyJWT);

// Les images sont redimensionnées côté client (src/lib/image.ts) avant l'envoi ;
// 1 Mo est une marge de sécurité confortable pour un logo ou une photo de profil.
const MAX_SIZE_BYTES = 1024 * 1024;
// SVG volontairement exclu : un SVG peut embarquer <script> (XSS si rendu inline).
const ALLOWED_TYPES  = ['image/png', 'image/jpeg', 'image/webp'];

/** Vérifie que les octets correspondent réellement au type déclaré. */
const MAGIC = {
  'image/png': (b) =>
    b.length > 8 &&
    b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  'image/jpeg': (b) =>
    b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[b.length - 2] === 0xff && b[b.length - 1] === 0xd9,
  'image/webp': (b) =>
    b.length > 12 &&
    b.subarray(0, 4).toString('ascii') === 'RIFF' &&
    b.subarray(8, 12).toString('ascii') === 'WEBP',
};

// `/logo` (paramètres entreprise) et `/image` (photo de profil, catalogue…)
// partagent la même validation. `/image` ne demande pas la permission
// « parametres » — tout utilisateur authentifié peut changer sa propre photo.
const handleUpload = (req, res) => {
  const { data } = req.body;

  if (!data || typeof data !== 'string') {
    return res.status(422).json({ error: 'Champ "data" requis (data URL base64).' });
  }

  const match = data.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) {
    return res.status(422).json({ error: 'Format invalide — attendu : data:<mime>;base64,<data>.' });
  }

  const [, mimeType, b64] = match;
  if (!ALLOWED_TYPES.includes(mimeType)) {
    return res.status(422).json({
      error: `Type non autorisé. Acceptés : PNG, JPEG, WebP.`,
    });
  }

  let buf;
  try {
    buf = Buffer.from(b64, 'base64');
  } catch {
    return res.status(422).json({ error: 'Contenu base64 illisible.' });
  }

  if (buf.length === 0 || buf.length > MAX_SIZE_BYTES) {
    return res.status(422).json({ error: 'Image trop volumineuse (max 512 Ko).' });
  }

  if (!MAGIC[mimeType]?.(buf)) {
    return res.status(422).json({
      error: 'Le contenu du fichier ne correspond pas à une image PNG/JPEG/WebP valide.',
    });
  }

  // Renvoie le data URL (stocké tel quel pour l'instant).
  res.json({ url: `data:${mimeType};base64,${buf.toString('base64')}` });
};

router.post('/logo',  checkRole('parametres', 'write'), handleUpload);
router.post('/image', handleUpload);

export default router;
