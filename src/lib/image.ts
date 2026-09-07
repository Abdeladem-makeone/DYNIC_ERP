/**
 * Compression / redimensionnement d'image côté client.
 *
 * Les logos et photos de profil sont stockés en data URL dans la base
 * (Company.logoUrl / User.avatar). On réduit donc systématiquement l'image
 * avant l'upload : dimension max bornée + ré-encodage WebP/JPEG. Une photo de
 * téléphone de 4 Mo ressort à ~20-60 Ko, bien en dessous de la limite serveur.
 */

interface CompressOptions {
  /** Plus grande dimension (largeur ou hauteur) en pixels. */
  maxDim?: number;
  /** Qualité de ré-encodage (0-1) pour les formats avec perte. */
  quality?: number;
  /** Type MIME de sortie souhaité. */
  mime?: "image/webp" | "image/jpeg" | "image/png";
}

const readAsDataURL = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = () => reject(new Error("Lecture du fichier impossible."));
    r.readAsDataURL(file);
  });

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Fichier image illisible ou corrompu."));
    img.src = src;
  });

export async function compressImage(
  file: File,
  { maxDim = 512, quality = 0.85, mime = "image/webp" }: CompressOptions = {},
): Promise<string> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Le fichier sélectionné n'est pas une image.");
  }

  const original = await readAsDataURL(file);
  const img = await loadImage(original);

  const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Traitement d'image non supporté par ce navigateur.");
  ctx.drawImage(img, 0, 0, w, h);

  const out = canvas.toDataURL(mime, quality);
  // Certains navigateurs ne savent pas encoder en WebP → repli PNG.
  return out.startsWith(`data:${mime}`) ? out : canvas.toDataURL("image/png");
}
