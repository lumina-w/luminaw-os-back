export const SITE_URL = (process.env.NEXTAUTH_URL ?? 'https://blog.luminaw.co').replace(/\/$/, '');

export const SITE = {
  name: 'Blog W',
  brand: 'Lúmina W',
  description:
    'IA, diseño y desarrollo de producto desde adentro de Lúmina W. Lo que construimos, lo que rompemos y lo que descubrimos.',
  location: 'Medellín, Colombia',
  email: 'contact@luminaw.co',
  whatsapp: 'https://wa.me/573108283088',
  mainSite: 'https://luminaw.co',
  products: [
    { name: 'TerraCore', href: 'https://terracoreapp.co' },
    { name: 'OKroot', href: 'https://okroot.co' },
  ],
} as const;

/** Imagen OG por defecto (1200x675): la de public/images/banners, reducida para que WhatsApp la acepte. */
export const DEFAULT_OG_IMAGE = '/images/og-default.jpg';
