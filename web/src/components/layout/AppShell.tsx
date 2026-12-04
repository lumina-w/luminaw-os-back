import {
  Avatar,
  DropdownMenu,
  Logo,
  Navbar,
  Sidebar,
  internalNavigation,
  type SidebarGroup,
  type SidebarItem,
} from '@lumina-w/w-ui';
import brandMark from '@lumina-w/w-ui/brands/lumina-w/icon-192.png';
import type { MouseEvent } from 'react';
import { matchPath, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { useTheme } from '../../contexts/ThemeContext';

export function AppShell() {
  const { auth, logout } = useAuth();
  const { t, toggleLocale } = useLanguage();
  const { theme, toggleTheme } = useTheme();
  const { pathname } = useLocation();
  const navigate = useNavigate();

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

  async function handleSignOut() {
    await logout();
    navigate('/login', { replace: true });
  }

  const user = auth.user;
  const brand = (
    <Logo brand="lumina-w" src={brandMark} product={t.productName} href="/" size="sm" />
  );

  return (
    <div className="flex min-h-screen bg-canvas text-fg">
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
            brand={
              <div className="flex items-center gap-(--w-space-2)">
                <div className="lg:hidden">{brand}</div>
                {user && <Avatar name={user.full_name || user.username} size="sm" />}
                <DropdownMenu
                  label={t.topbar.accountMenu}
                  size="compact"
                  variant="ghost"
                  align="end"
                  items={[{ label: t.nav.signOut, icon: 'sign-out', onSelect: handleSignOut }]}
                />
              </div>
            }
            links={[home, ...groups.slice(1)]}
            label={t.topbar.navigation}
            openLabel={t.topbar.openMenu}
            closeLabel={t.topbar.closeMenu}
            cta={{ href: '/profile', label: t.nav.profile, icon: 'user' }}
            language={{ ...t.topbar.targetLanguage, onClick: toggleLocale }}
            theme={{ value: theme, label: t.topbar.toggleTheme, onChange: toggleTheme }}
          />
        </div>

        <main className="mx-auto w-full max-w-(--w-layout-container) flex-1 px-(--w-space-4) py-(--w-space-6) md:px-(--w-space-8)">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
