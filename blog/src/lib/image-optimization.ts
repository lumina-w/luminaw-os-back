import sharp from 'sharp';

import type { ImageKind, ImageType } from '@/lib/image-type';

const MAX_DIMENSION: Record<ImageKind, number> = {
  cover: 1920,
  inline: 1600,
  avatar: 512,
};

type OptimizedImage = { bytes: Uint8Array; type: ImageType };

/**
 * Normaliza las imágenes estáticas que suben las personas: aplica la
 * orientación EXIF, limita sus dimensiones y las guarda como WebP. Los GIF
 * se preservan porque convertirlos puede eliminar su animación.
 */
export async function optimizeImage(bytes: Uint8Array, type: ImageType, kind: ImageKind): Promise<OptimizedImage> {
  if (type === 'gif') return { bytes, type };

  const output = await sharp(bytes, { limitInputPixels: 40_000_000 })
    .rotate()
    .resize({
      width: MAX_DIMENSION[kind],
      height: MAX_DIMENSION[kind],
      fit: 'inside',
      withoutEnlargement: true,
    })
    .webp({ quality: 82, effort: 4 })
    .toBuffer();

  return { bytes: output, type: 'webp' };
}
