import {
  Breadcrumbs,
  Logo,
  Navbar,
  Sidebar,
  internalNavigation,
  type SidebarGroup,
  type SidebarItem,
} from '@lumina-w/w-ui';
import brandMark from '@lumina-w/w-ui/brands/lumina-w/icon-192.png';
import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { matchPath, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { useTheme } from '../../contexts/ThemeContext';
import { apiRequest } from '../../lib/api';
import { LoadingPage } from './LoadingPage';

export function AppShell() {
  const { auth } = useAuth();
  const { t, toggleLocale } = useLanguage();
  const { theme, toggleTheme } = useTheme();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [changingPreference, setChangingPreference] = useState(false);
  const preferenceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [detail, setDetail] = useState<{ path: string; name: string } | null>(null);
  const segments = pathname.split('/').filter(Boolean);
  const section = segments[0];
  const slug = segments[1];

  useEffect(
    () => () => {
      if (preferenceTimer.current) clearTimeout(preferenceTimer.current);
    },
    [],
  );

  function changePreference(change: () => void) {
    if (preferenceTimer.current) clearTimeout(preferenceTimer.current);
    setChangingPreference(true);
    change();
    preferenceTimer.current = setTimeout(() => setChangingPreference(false), 500);
  }

  useEffect(() => {
    if (!slug || (section !== 'products' && section !== 'services')) return;
    const request = new AbortController();
    apiRequest<{ slug: string; name: string }[]>(`/api/v1/${section}/`, { signal: request.signal })
      .then((items) => {
        const item = items.find((entry) => entry.slug === slug);
        if (item && !request.signal.aborted) setDetail({ path: pathname, name: item.name });
      })
      .catch(() => {});
    return () => request.abort();
  }, [pathname, section, slug]);

  const labels: Record<string, string> = {
    products: t.nav.products,
    services: t.nav.services,
    'public-catalog': t.nav.publicCatalog,
    clients: t.nav.clients,
    opportunities: t.nav.sales,
    integrations: t.nav.integrations,
    processes: t.nav.processes,
    tools: t.nav.tools,
    profile: t.nav.profile,
  };
  const breadcrumbs = section
    ? [
        { label: t.nav.home, href: '/' },
        { label: labels[section] ?? section, ...(slug ? { href: `/${section}` } : {}) },
        ...(slug
          ? [{ label: detail?.path === pathname ? detail.name : slug.replaceAll('-', ' ') }]
          : []),
      ]
    : [{ label: t.nav.home }];

  function navItem(href: string, label: string, icon: SidebarItem['icon']): SidebarItem {
    return {
      href,
      label,
      icon,
      current: Boolean(matchPath({ path: href, end: href === '/' }, pathname)),
    };
  }

  const operations = [
    navItem('/processes', t.nav.processes, 'file-text'),
    navItem('/tools', t.nav.tools, 'calculator'),
  ];
  if (auth.user?.permissions.can_view_integrations) {
    operations.unshift(navItem('/integrations', t.nav.integrations, 'share-network'));
  }

  const home = navItem('/', t.nav.home, 'squares-four');
  const groups: SidebarGroup[] = [
    { label: t.nav.overview, items: [home] },
    {
      label: t.nav.portfolio,
      items: [
        navItem('/products', t.nav.products, 'stack'),
        navItem('/services', t.nav.services, 'briefcase'),
        navItem('/public-catalog', t.nav.publicCatalog, 'list-bullets'),
      ],
    },
    {
      label: t.nav.commercial,
      items: [
        navItem('/clients', t.nav.clients, 'users'),
        navItem('/opportunities', t.nav.sales, 'chart-line-up'),
      ],
    },
    { label: t.nav.operations, items: operations },
  ];

  function handleNavClick(event: MouseEvent) {
    const destination = internalNavigation(event);
    if (destination) {
      event.preventDefault();
      navigate(destination.pathname + destination.search + destination.hash);
    }
  }

  const brand = (
    <Logo brand="lumina-w" src={brandMark} product={t.productName} href="/" size="sm" />
  );

  return (
    <div className="flex min-h-screen bg-canvas text-fg">
      <LoadingPage active={changingPreference} />
      <div
        className="hidden shrink-0 lg:sticky lg:top-0 lg:block lg:max-h-dvh lg:overflow-y-auto"
        onClick={handleNavClick}
      >
        <Sidebar
          label={t.nav.sidebar}
          groups={groups}
          brand={brand}
          collapseLabel={t.nav.collapseSidebar}
          expandLabel={t.nav.expandSidebar}
        />
      </div>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="sticky top-0 z-(--w-z-index-header)" onClick={handleNavClick}>
          <Navbar
            brand={<div className="lg:hidden">{brand}</div>}
            links={[]}
            label={t.topbar.navigation}
            openLabel={t.topbar.openMenu}
            closeLabel={t.topbar.closeMenu}
            cta={{ href: '/profile', label: t.nav.profile, icon: 'user' }}
            language={{ ...t.topbar.targetLanguage, onClick: () => changePreference(toggleLocale) }}
            theme={{
              value: theme,
              label: t.topbar.toggleTheme,
              onChange: () => changePreference(toggleTheme),
            }}
          />
        </div>

        <main className="mx-auto w-full max-w-(--w-layout-container) flex-1 px-(--w-space-4) py-(--w-space-6) md:px-(--w-space-8)">
          <div className="mb-(--w-space-4)" onClick={handleNavClick}>
            <Breadcrumbs items={breadcrumbs} label={t.nav.breadcrumbs} />
          </div>
          <h1 className="w-sr-only">{breadcrumbs[breadcrumbs.length - 1].label}</h1>
          <Outlet />
        </main>
      </div>
    </div>
  );
}
