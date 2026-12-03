/**
 * Brands with their own mark. Blog W and Lúmina W OS use the lumina-w set.
 * Files are published as package subpaths, not bundled into JavaScript:
 * `@lumina-w/w-ui/brands/<brand>/<file>`.
 */
export const brands = ['wavival', 'lumina-w'] as const;
export type BrandName = (typeof brands)[number];

export const brandFiles = [
  'logo.webp',
  'favicon.ico',
  'apple-touch-icon.png',
  'icon-192.png',
  'icon-512.png',
  'icon-maskable-512.png',
] as const;
export type BrandFile = (typeof brandFiles)[number];
