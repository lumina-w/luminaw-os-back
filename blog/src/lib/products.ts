import type { Messages } from '@/i18n/messages';
import { SITE } from '@/lib/site';

export type Product = {
  id: string;
  name: string;
  tagline: string;
  description: string;
  image: string;
  featsHead: string;
  feats: string[];
  chips: string[];
  href: string;
  cta: string;
};

const hrefOf = (name: string) => SITE.products.find((p) => p.name === name)?.href ?? SITE.mainSite;

/** Los dos productos de Lúmina W, a nivel de producto: qué hacen y a dónde ir. Los textos salen del namespace `products`. */
export function getProducts(t: Messages['products']): Product[] {
  return [
    {
      id: 'terracore',
      name: 'TerraCore',
      ...t.items.terracore,
      href: hrefOf('TerraCore'),
    },
    {
      id: 'okroot',
      name: 'OKroot',
      ...t.items.okroot,
      href: hrefOf('OKroot'),
    },
  ];
}
