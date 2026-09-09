import { prisma } from '../db.js';

// Stockage : le contenu est conservé en base64 (data URL) dans `Fichier.url`.
// Évolution prévue : bucket objet + URL signée (voir upload.routes.js).

const MAX_BYTES = 5 * 1024 * 1024; // 5 Mo
const MIME_OK = [
  'application/pdf',
  'image/png', 'image/jpeg', 'image/webp', 'image/gif',
  'text/plain', 'text/csv',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/msword', 'application/vnd.ms-excel',
];

const err = (message, status) => Object.assign(new Error(message), { status });

export const fichiersService = {

  async list({ entityType, entityId }) {
    if (!entityType || !entityId) throw err('entityType et entityId requis', 422);
    return prisma.fichier.findMany({
      where:   { entityType, entityId },
      orderBy: { createdAt: 'desc' },
    });
  },

  async findOne(id) {
    const f = await prisma.fichier.findUnique({ where: { id } });
    if (!f) throw err('Fichier introuvable', 404);
    return f;
  },

  async create({ nom, entityType, entityId, data }, uploadePar) {
    const m = /^data:([^;]+);base64,(.+)$/s.exec(data);
    if (!m) throw err('Format invalide — attendu data:<mime>;base64,<contenu>', 422);

    const [, mimeType, b64] = m;
    if (!MIME_OK.includes(mimeType)) {
      throw err(`Type de fichier non autorisé (${mimeType})`, 422);
    }

    let buf;
    try { buf = Buffer.from(b64, 'base64'); } catch { throw err('Contenu base64 illisible', 422); }
    if (buf.length === 0)         throw err('Fichier vide', 422);
    if (buf.length > MAX_BYTES)   throw err('Fichier trop volumineux (max 5 Mo)', 422);

    return prisma.fichier.create({
      data: {
        nom,
        url: `data:${mimeType};base64,${buf.toString('base64')}`,
        mimeType,
        taille: buf.length,
        entityType,
        entityId,
        uploadePar: uploadePar ?? null,
      },
    });
  },

  async remove(id) {
    const f = await prisma.fichier.findUnique({ where: { id }, select: { id: true } });
    if (!f) throw err('Fichier introuvable', 404);
    await prisma.fichier.delete({ where: { id } });
  },
};
