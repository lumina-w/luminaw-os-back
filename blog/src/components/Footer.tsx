import Image from 'next/image';

import { CookiePreferences } from '@/components/CookiePreferences';
import { LanguageSwitch } from '@/components/LanguageSwitch';
import { TrackedLink } from '@/components/TrackedLink';
import Link from '@/i18n/client';
import { toPublicPath } from '@/i18n/paths';
import { getT } from '@/i18n/server';
import { withUtm } from '@/lib/analytics';
import { CATEGORIES } from '@/lib/categories';
import type { AuthorSummary } from '@/lib/posts';
import { SITE } from '@/lib/site';

export async function Footer({ authors }: { authors: AuthorSummary[] }) {
  const { t, locale } = await getT();
  const tf = t.nav.footer;
  return (
    <footer className="footer surface-dark">
      <div className="container">
        <div className="footer__grid">
          <div className="footer__brand">
            <Link className="footer__mark" href="/">
              <Image src="/brand/logo-mark.png" alt="" width={41} height={26} />
              <span>{tf.brand}</span>
            </Link>
            <p className="footer__copy">{tf.copy}</p>
          </div>
          <div className="footer__col">
            <h4 aria-level={2}>{tf.categories}</h4>
            <ul>
              {CATEGORIES.map((c) => (
                <li key={c.id}>
                  <Link href={`/category/${c.slug}`}>{t.categories[c.id].name}</Link>
                </li>
              ))}
            </ul>
          </div>
          <div className="footer__col">
            <h4 aria-level={2}>{tf.authors}</h4>
            <ul>
              {authors.map((a) => (
                <li key={a.id}>
                  <Link href={`/profile/${a.username}`}>{a.name}</Link>
                </li>
              ))}
            </ul>
          </div>
          <div className="footer__col">
            <h4 aria-level={2}>{SITE.brand}</h4>
            <ul>
              <li>
                <TrackedLink
                  href={withUtm(SITE.mainSite, { campaign: 'blog_footer', content: 'main_site' })}
                  target="_blank"
                  rel="noopener noreferrer"
                  event="product_link_click"
                  params={{ product: 'luminaw', location: 'footer', content_language: locale }}
                >
                  {tf.mainSite}
                  <span className="sr-only"> ({t.common.newTab})</span>
                </TrackedLink>
              </li>
              <li>
                <Link href="/products">{tf.products}</Link>
              </li>
              {SITE.products.map((p) => (
                <li key={p.name}>
                  <TrackedLink
                    href={withUtm(p.href, { campaign: 'blog_footer', content: p.name.toLowerCase() })}
                    target="_blank"
                    rel="noopener noreferrer"
                    event="product_link_click"
                    params={{ product: p.name.toLowerCase(), location: 'footer', content_language: locale }}
                  >
                    {p.name} <span aria-hidden="true">↗</span>
                    <span className="sr-only"> ({t.common.newTab})</span>
                  </TrackedLink>
                </li>
              ))}
              <li>
                <a href={SITE.whatsapp} target="_blank" rel="noopener noreferrer">
                  {tf.contact}
                  <span className="sr-only"> ({t.common.newTab})</span>
                </a>
              </li>
              <li>
                <a href={toPublicPath('/feed.xml', locale)}>{tf.rss}</a>
              </li>
              <li>
                <Link href="/privacy">{tf.privacy}</Link>
              </li>
              <li>
                <Link href="/terms">{tf.terms}</Link>
              </li>
            </ul>
          </div>
        </div>
        <div className="footer__bottom">
          <span>
            © {SITE.brand} {new Date().getFullYear()} · {SITE.location}
          </span>
          <LanguageSwitch />
          {process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID?.trim() && <CookiePreferences label={tf.cookies} />}
          <a href={`mailto:${SITE.email}`} style={{ color: 'inherit' }}>
            {SITE.email}
          </a>
        </div>
      </div>
    </footer>
  );
}
