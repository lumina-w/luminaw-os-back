import { Analytics } from '@vercel/analytics/next';
import type { Metadata, Viewport } from 'next';

import { Footer } from '@/components/Footer';
import { Nav } from '@/components/Nav';
import { CookieConsent } from '@/components/CookieConsent';
import { JsonLd } from '@/components/JsonLd';
import { NavigationTransitions } from '@/components/NavigationTransitions';
import { ViewerProvider } from '@/components/ViewerProvider';
import { LocaleProvider } from '@/i18n/client';
import { OG_LOCALE } from '@/i18n/config';
import { clientMessages, messages } from '@/i18n/messages';
import { DEFAULT_OG_IMAGES } from '@/i18n/seo';
import { absoluteUrl, getLocale, getT } from '@/i18n/server';
import { db } from '@/lib/db';
import { initials } from '@/lib/format';
import { getPublishedAuthors, getViewerState } from '@/lib/posts';
import { IN_LANGUAGE, organizationJsonLd, websiteJsonLd } from '@/lib/seo';
import { getCurrentUser } from '@/lib/session';
import { SITE, SITE_URL } from '@/lib/site';

import '@/styles/globals.css';

// Nav (sesión, notificaciones) y footer (autores) salen de la base en cada
// request. Además evita que `next build` intente prerenderizar páginas contra
// una base que en CI no existe.
export const dynamic = 'force-dynamic';

// Google Analytics 4: solo si hay id y la persona acepta las cookies (ver src/lib/analytics.ts).
const GA_ID = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID?.trim() ?? '';

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const description = messages[locale].seo.siteDescription;
  return {
    title: {
      default: `${SITE.name} · ${SITE.brand}`,
      template: `%s · ${SITE.name}`,
    },
    description,
    metadataBase: new URL(SITE_URL),
    icons: { icon: '/brand/logo.ico' },
    alternates: {
      types: { 'application/rss+xml': [{ url: absoluteUrl('/feed.xml', locale), title: `${SITE.name} · ${SITE.brand} (RSS)` }] },
    },
    openGraph: {
      siteName: `${SITE.name} · ${SITE.brand}`,
      locale: OG_LOCALE[locale],
      type: 'website',
      images: DEFAULT_OG_IMAGES,
    },
    twitter: { card: 'summary_large_image', images: DEFAULT_OG_IMAGES.map((image) => image.url) },
  };
}

// Barra del navegador en móvil: el azul-negro del nav, que es lo que queda bajo ella.
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#1b1f28',
};

// Cabinet Grotesk + Switzer desde Fontshare, como indica el design system
// (licencia ITF Free Font: uso web permitido vía su CDN).
const FONTS_URL =
  'https://api.fontshare.com/v2/css?f[]=cabinet-grotesk@700,800&f[]=switzer@400,500,600&display=swap';

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { t, locale } = await getT();
  const user = await getCurrentUser();
  const [authors, viewer, unread] = await Promise.all([
    getPublishedAuthors(locale),
    getViewerState(user?.id),
    user ? db.notification.count({ where: { userId: user.id, read: false } }) : Promise.resolve(0),
  ]);

  return (
    <html lang={locale}>
      <head>
        <link rel="preconnect" href="https://api.fontshare.com" />
        <link rel="preconnect" href="https://cdn.fontshare.com" crossOrigin="anonymous" />
        <link rel="stylesheet" href={FONTS_URL} />
      </head>
      {/* Valores por defecto del panel de tweaks del prototipo: feed
          editorial, acento estándar, covers geométricos. */}
      <body className="density-editorial accent-standard cover-image">
        <a className="skip-link" href="#main-content">
          {t.common.skipLink}
        </a>
        <JsonLd
          data={organizationJsonLd({
            siteUrl: SITE_URL,
            mainSite: SITE.mainSite,
            name: SITE.brand,
            description: t.seo.siteDescription,
            logoUrl: `${SITE_URL}/brand/logo.webp`,
            email: SITE.email,
          })}
        />
        <JsonLd
          data={websiteJsonLd({
            siteUrl: SITE_URL,
            mainSite: SITE.mainSite,
            name: `${SITE.name} · ${SITE.brand}`,
            description: t.seo.siteDescription,
            url: absoluteUrl('/', locale),
            inLanguage: IN_LANGUAGE[locale],
            searchTemplate: `${absoluteUrl('/search', locale)}?q={search_term_string}`,
          })}
        />
        <LocaleProvider locale={locale} messages={clientMessages(locale)}>
          <ViewerProvider
            userId={user?.id ?? null}
            isAdmin={user?.isAdmin ?? false}
            bookmarks={viewer.bookmarks}
            likes={viewer.likes}
          >
            <NavigationTransitions />
            <Nav
              user={
                user
                  ? {
                      name: user.name,
                      username: user.username,
                      avatar: user.avatar,
                      initials: initials(user.name),
                      isAdmin: user.isAdmin,
                    }
                  : null
              }
              unread={unread}
            />
            <main id="main-content" className="with-nav" tabIndex={-1}>
              {children}
            </main>
            <Footer authors={authors} />
            {GA_ID && <CookieConsent gaId={GA_ID} />}
          </ViewerProvider>
        </LocaleProvider>
        {process.env.NEXT_PUBLIC_VERCEL_ANALYTICS === 'true' && <Analytics />}
      </body>
    </html>
  );
}
