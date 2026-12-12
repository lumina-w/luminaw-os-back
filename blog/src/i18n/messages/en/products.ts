import type { products as es } from '@/i18n/messages/es/products';

export const products: typeof es = {
  meta: {
    title: 'Products',
    description: 'TerraCore and OKroot, the two Lúmina W products: what they do, who they are for and where to learn more.',
  },
  kicker: 'Products',
  heading: 'What we build at',
  headingEm: 'Lúmina W',
  sub: 'Two products: TerraCore for agriculture and OKroot for personalized nutrition. Here you can see what each one does and visit its site.',
  imageAlt: 'Screenshot of {name}',
  chipsAria: '{name} highlights',
  newTab: '(opens in a new tab)',
  moreBefore: 'Want to know how we build them? Read what we write about',
  moreLink: 'product',
  moreAfter: '.',
  items: {
    terracore: {
      // Banner del producto. Por ahora el mismo en los dos idiomas; el de inglés se reemplaza por /images/products/terracore-en.webp.
      image: '/images/products/terracore.webp',
      tagline: 'Control production, costs and livestock in one place.',
      description:
        'Stop depending on Excel and start making decisions with real data. Built for mid-sized companies in agriculture and agribusiness.',
      featsHead: 'Modules',
      feats: [
        'Livestock control',
        'Real-time production',
        'Input control',
        'Clear, centralized dashboard',
        'Animal health',
        'Basic cost control',
      ],
      chips: ['Works offline · automatic sync', 'Multi-user and multi-role', 'In Spanish, built for the field', 'Active alerts'],
      cta: 'Explore TerraCore',
    },
    okroot: {
      // Banner del producto. Por ahora el mismo en los dos idiomas; el de inglés se reemplaza por /images/products/okroot-en.webp.
      image: '/images/products/okroot.webp',
      tagline: 'Personalized nutrition for specific conditions.',
      description:
        'An app that scans labels and gives an instant verdict based on your profile: celiac disease, diabetes, lactose intolerance. Works offline, no sign-up required.',
      featsHead: 'Features',
      feats: [
        'Label scanning with an instant verdict',
        'Food diary that works offline',
        'Recipes you can actually eat',
        'Weekly tracking and insights',
      ],
      chips: ['Works offline', 'No sign-up required', 'For celiac disease, diabetes, lactose'],
      cta: 'Explore OKroot',
    },
  },
};
