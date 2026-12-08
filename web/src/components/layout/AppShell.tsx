import {
  Breadcrumbs,
  ConfirmDialog,
  Logo,
  ModuleSearch,
  type ModuleSearchItem,
  Navbar,
  type NavbarLink,
  Sidebar,
  internalNavigation,
  type SidebarGroup,
  type SidebarItem,
} from '@lumina-w/w-ui';
import brandMark from '@lumina-w/w-ui/brands/lumina-w/icon-192.png';
import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useTheme } from '@/contexts/ThemeContext';
import { useBreakpoint } from '@/hooks/useBreakpoint';
import { apiRequest } from '@/lib/api';
import { moduleByKey, moduleForPath, navigationGroups } from '@/navigation';
import type { HandbookArticle } from '@/types/api';
import { clearOutbox, pendingItems, useSyncState } from '@/lib/outbox';
import { ConnectionNotice } from '@/components/layout/ConnectionNotice';
import { SyncStatus } from '@/components/layout/SyncStatus';
import { LoadingPage } from '@/components/layout/LoadingPage';

export function AppShell() {
  const { auth, logout } = useAuth();
  const { t, locale, toggleLocale } = useLanguage();
  const { theme, toggleTheme } = useTheme();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const sidebarVisible = useBreakpoint('lg');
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

  useEffect(() => {
    if (!slug || section !== 'handbook') return;
    const request = new AbortController();
    apiRequest<HandbookArticle>(`/api/v1/handbook/articles/${slug}/`, { signal: request.signal })
      .then((article) => {
        if (request.signal.aborted) return;
        const name = locale === 'es' ? article.title_es : article.title_en;
        setDetail({ path: pathname, name });
      })
      .catch(() => {});
    return () => request.abort();
  }, [pathname, section, slug, locale]);

  const currentModule = moduleForPath(pathname);
  const isHome = pathname === '/';
  const detailCrumb = slug && ['products', 'services', 'handbook'].includes(section);
  const breadcrumbs = isHome
    ? [{ label: t.nav.home }]
    : [
        { label: t.nav.home, href: '/' },
        ...(currentModule
          ? [
              {
                label: t.shell.modules[currentModule.key].label,
                ...(pathname !== currentModule.path ? { href: currentModule.path } : {}),
              },
            ]
          : section === 'profile'
            ? [{ label: t.nav.profile }]
            : section === 'handbook'
              ? [{ label: t.nav.handbook, ...(slug ? { href: '/handbook' } : {}) }]
              : []),
        ...(detailCrumb
          ? [{ label: detail?.path === pathname ? detail.name : slug.replaceAll('-', ' ') }]
          : []),
      ];

  const groups: SidebarGroup[] = navigationGroups
    .map((group) => ({
      label: t.shell.groups[group.key],
      items: group.modules
        .map(moduleByKey)
        .filter((module) => !module.visible || module.visible(auth.user))
        .map((module): SidebarItem => {
          const item = {
            href: module.path,
            label: t.shell.modules[module.key].label,
            icon: module.icon,
            current: currentModule?.key === module.key,
          };
          return module.plannedPhase
            ? {
                ...item,
                badge: t.shell.plannedBadge,
                disabled: true,
                disabledReason: t.shell.plannedReason.replace(
                  '{phase}',
                  String(module.plannedPhase),
                ),
              }
            : item;
        }),
    }))
    .filter((group) => group.items.length > 0);
  // The handbook is always in the navbar; below `lg` the sidebar is hidden, so the menu also carries its routes.
  const handbookLink: NavbarLink = {
    href: '/handbook',
    label: t.nav.handbook,
    current: section === 'handbook',
  };
  const navbarLinks: NavbarLink[] = sidebarVisible
    ? [handbookLink]
    : [
        ...groups.flatMap((group) =>
          group.items
            .filter((item) => !item.disabled)
            .map(({ href, label, current }) => ({ href, label, current })),
        ),
        handbookLink,
      ];

  const search = t.shell.search;
  const searchItems: ModuleSearchItem[] = [
    ...navigationGroups
      .flatMap((group) => group.modules.map(moduleByKey))
      .filter((module) => !module.plannedPhase && (!module.visible || module.visible(auth.user)))
      .flatMap((module) => {
        const copy = t.shell.modules[module.key];
        return [
          {
            id: module.key,
            label: copy.label,
            category: search.module,
            icon: module.icon,
            href: module.path,
            primary: true,
          },
          ...(module.tabs ?? [])
            .filter((tab) => !tab.visible || tab.visible(auth.user))
            .map((tab) => ({
              id: `${module.key}-${tab.value}`,
              label: `${copy.label} > ${copy.tabs?.[tab.value]?.label ?? tab.value}`,
              category: search.section,
              icon: tab.icon,
              href: tab.path,
              keywords: copy.tabs?.[tab.value]?.description,
            })),
        ];
      }),
    {
      id: 'handbook',
      label: t.nav.handbook,
      category: search.module,
      icon: 'article',
      href: '/handbook',
      primary: true,
    },
    {
      id: 'profile',
      label: t.nav.profile,
      category: search.account,
      icon: 'user',
      href: '/profile',
    },
  ];

  function handleNavClick(event: MouseEvent) {
    const destination = internalNavigation(event);
    if (destination) {
      event.preventDefault();
      navigate(destination.pathname + destination.search + destination.hash);
    }
  }

  const { pending } = useSyncState();
  const [confirmingSignOut, setConfirmingSignOut] = useState(false);

  // Signing out deletes what is still on the device, so changes not synced yet are confirmed.
  function requestSignOut() {
    if (pendingItems().length > 0) setConfirmingSignOut(true);
    else void signOut();
  }

  async function signOut() {
    setConfirmingSignOut(false);
    try {
      await logout();
      navigate('/login', { replace: true });
    } catch {
      // The profile page explains the failure and offers sign out again.
      navigate('/profile', { state: { signOutFailed: true } });
    }
  }

  const user = auth.user;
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
            links={navbarLinks}
            label={t.topbar.navigation}
            openLabel={t.topbar.openMenu}
            closeLabel={t.topbar.closeMenu}
            account={{
              label: t.topbar.accountMenu,
              ...(user && {
                identity: {
                  name: user.full_name || user.username,
                  detail: t.profile.roles[user.role ?? 'user'],
                  src: user.photo_url ?? undefined,
                },
              }),
              items: [
                { label: t.nav.profile, href: '/profile' },
                { label: t.nav.signOut, danger: true, onSelect: requestSignOut },
              ],
            }}
            status={<SyncStatus />}
            search={
              <ModuleSearch
                items={searchItems}
                label={search.label}
                placeholder={search.placeholder}
                resultsLabel={search.results}
                emptyTitle={(query) => search.empty.replace('{query}', query)}
                emptyDescription={search.emptyHint}
              />
            }
            language={{ ...t.topbar.targetLanguage, onClick: () => changePreference(toggleLocale) }}
            theme={{
              value: theme,
              label: t.topbar.toggleTheme,
              onChange: () => changePreference(toggleTheme),
            }}
          />
        </div>

        <main className="mx-auto w-full max-w-(--w-layout-container) flex-1 px-(--w-space-4) py-(--w-space-6) md:px-(--w-space-8)">
          <div className="mb-(--w-space-4) empty:hidden">
            <ConnectionNotice />
          </div>
          <div className="mb-(--w-space-4)" onClick={handleNavClick}>
            <Breadcrumbs items={breadcrumbs} label={t.nav.breadcrumbs} />
          </div>
          <h1 className="w-sr-only">{breadcrumbs[breadcrumbs.length - 1].label}</h1>
          <Outlet />
        </main>
        <ConfirmDialog
          className="m-auto"
          open={confirmingSignOut}
          title={t.offline.status.signOutTitle}
          tone="danger"
          confirmIcon="sign-out"
          confirmLabel={t.offline.status.signOutConfirm}
          cancelLabel={t.offline.status.signOutCancel}
          onConfirm={() => {
            clearOutbox();
            void signOut();
          }}
          onClose={() => setConfirmingSignOut(false)}
        >
          {t.offline.status.signOutBody.replace('{count}', String(pending.length))}
        </ConfirmDialog>
      </div>
    </div>
  );
}
