/**
 * Upload route — accepts a base64 data URL and returns a storable URL.
 *
 * Current implementation: validates the data URL and returns it as-is.
 * The URL is stored in Company.logoUrl (Text field).
 *
 * To upgrade to Supabase Storage:
 *   1. Add SUPABASE_URL and SUPABASE_SERVICE_KEY to .env
 *   2. npm install @supabase/supabase-js
 *   3. Replace the passthrough logic below with an actual bucket upload.
 */
import { Router }   from 'express';
import { verifyJWT} from '../middleware/verifyJWT.js';

const router = Router();
router.use(verifyJWT);

const MAX_SIZE_BYTES = 2 * 1024 * 1024; // 2 MB
const ALLOWED_TYPES  = ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'];

router.post('/logo', (req, res) => {
  const { data } = req.body;

  if (!data || typeof data !== 'string') {
    return res.status(422).json({ error: 'Champ "data" requis (data URL base64)' });
  }

  // Validate data URL format: data:<mime>;base64,<data>
  const match = data.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) {
    return res.status(422).json({ error: 'Format invalide — attendu : data:<mime>;base64,<data>' });
  }

  const [, mimeType, b64] = match;
  if (!ALLOWED_TYPES.includes(mimeType)) {
    return res.status(422).json({ error: `Type de fichier non autorisé. Types acceptés : ${ALLOWED_TYPES.join(', ')}` });
  }

  // Rough size check: base64 is ~4/3 of binary size
  const estimatedBytes = Math.ceil((b64.length * 3) / 4);
  if (estimatedBytes > MAX_SIZE_BYTES) {
    return res.status(422).json({ error: 'Fichier trop volumineux (max 2 Mo)' });
  }

  // Return the URL — currently the data URL itself
  res.json({ url: data });
});

export default router;
