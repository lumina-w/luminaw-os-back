export type ImageType = 'jpeg' | 'png' | 'webp' | 'gif';

/** Para qué se sube la imagen: define la carpeta y el tamaño máximo. */
export const IMAGE_KINDS = ['cover', 'avatar', 'inline'] as const;
export type ImageKind = (typeof IMAGE_KINDS)[number];

// Vercel rechaza cuerpos de request de más de 4,5 MB, así que las portadas y
// las imágenes del cuerpo se topan en 4 MB para que el error lo dé el blog y
// no la plataforma.
export const MAX_IMAGE_BYTES: Record<ImageKind, number> = {
  cover: 4 * 1024 * 1024,
  inline: 4 * 1024 * 1024,
  avatar: 2 * 1024 * 1024,
};

export const IMAGE_MIME: Record<ImageType, string> = {
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
};

export const IMAGE_EXTENSION: Record<ImageType, string> = { jpeg: 'jpg', png: 'png', webp: 'webp', gif: 'gif' };

export function parseImageKind(value: unknown): ImageKind | null {
  return IMAGE_KINDS.find((k) => k === value) ?? null;
}

function startsWith(bytes: Uint8Array, signature: number[], offset = 0): boolean {
  return signature.every((byte, i) => bytes[offset + i] === byte);
}

/**
 * Tipo real de la imagen según sus primeros bytes. No se confía en el
 * `Content-Type` ni en la extensión que manda el navegador: un SVG (que puede
 * llevar scripts) o cualquier otro archivo devuelve null.
 */
export function detectImageType(bytes: Uint8Array): ImageType | null {
  if (bytes.length < 12) return null;
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return 'jpeg';
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'png';
  if (
    startsWith(bytes, [0x47, 0x49, 0x46, 0x38, 0x37, 0x61]) ||
    startsWith(bytes, [0x47, 0x49, 0x46, 0x38, 0x39, 0x61])
  ) {
    return 'gif';
  }
  // RIFF....WEBP
  if (startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) && startsWith(bytes, [0x57, 0x45, 0x42, 0x50], 8)) return 'webp';
  return null;
}
