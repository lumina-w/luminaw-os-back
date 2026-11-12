import type { Metadata } from 'next';
import Image from 'next/image';

import { TrackedLink } from '@/components/TrackedLink';
import Link from '@/i18n/client';
import { fmt } from '@/i18n/format';
import { localizedMetadata } from '@/i18n/seo';
import { getT } from '@/i18n/server';
import { withUtm } from '@/lib/analytics';
import { getProducts } from '@/lib/products';

export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getT();
  return {
    title: t.products.meta.title,
    description: t.products.meta.description,
    ...localizedMetadata(locale, '/products'),
  };
}

export default async function ProductsPage() {
  const { t, locale } = await getT();
  const p18n = t.products;
  const products = getProducts(p18n);

  return (
    <>
      <section className="section-hero">
        <div className="container">
          <div className="section-hero__kicker">{p18n.kicker}</div>
          <h1 className="section-hero__h">
            {p18n.heading} <em>{p18n.headingEm}</em>.
          </h1>
          <p className="section-hero__sub">{p18n.sub}</p>
        </div>
      </section>

      <section className="page-section">
        <div className="container">
          <div className="product-list">
            {products.map((p) => (
              <article key={p.id} className="product" id={p.id}>
                <figure className="product__media">
                  <Image
                    src={p.image}
                    alt={fmt(p18n.imageAlt, { name: p.name })}
                    width={1200}
                    height={630}
                    sizes="(min-width: 1000px) 50vw, 100vw"
                  />
                </figure>
                <div className="product__body">
                  <h2 className="product__name">{p.name}</h2>
                  <p className="product__tagline">{p.tagline}</p>
                  <p className="product__desc">{p.description}</p>

                  <h3 className="product__feats-head">{p.featsHead}</h3>
                  <ul className="product__feats">
                    {p.feats.map((f) => (
                      <li key={f}>{f}</li>
                    ))}
                  </ul>

                  <ul className="product__chips" aria-label={fmt(p18n.chipsAria, { name: p.name })}>
                    {p.chips.map((c) => (
                      <li key={c}>{c}</li>
                    ))}
                  </ul>

                  <div className="product__actions">
                    <TrackedLink
                      className="btn-primary"
                      href={withUtm(p.href, { campaign: 'blog_products', content: p.id })}
                      target="_blank"
                      rel="noopener noreferrer"
                      event="product_cta_click"
                      params={{ product: p.id, location: 'products_page', content_language: locale }}
                    >
                      {p.cta} <span aria-hidden="true">↗</span>
                      <span className="sr-only"> {p18n.newTab}</span>
                    </TrackedLink>
                  </div>
                </div>
              </article>
            ))}
          </div>

          <p className="product-list__more">
            {p18n.moreBefore} <Link href="/category/product">{p18n.moreLink}</Link>
            {p18n.moreAfter}
          </p>
        </div>
      </section>
    </>
  );
}
