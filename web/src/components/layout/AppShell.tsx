import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Activity,
  BookOpen,
  Briefcase,
  Globe,
  Home,
  Layers,
  LogOut,
  Menu,
  Moon,
  Package,
  Sun,
  TrendingUp,
  User,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { useTheme } from '../../contexts/ThemeContext';

interface NavItem {
  to: string;
  label: string;
  icon: typeof Home;
  end?: boolean;
  adminOnly?: boolean;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

export function AppShell() {
  const { auth, logout } = useAuth();
  const { locale, t, toggleLocale } = useLanguage();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setProfileMenuOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setProfileMenuOpen(false);
        setMobileOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const canViewIntegrations = Boolean(auth.user?.permissions.can_view_integrations);

  const navGroups: NavGroup[] = [
    {
      title: t.nav.overview,
      items: [{ to: '/', label: t.nav.home, icon: Home, end: true }],
    },
    {
      title: t.nav.portfolio,
      items: [
        { to: '/products', label: t.nav.products, icon: Package },
        { to: '/services', label: t.nav.services, icon: Briefcase },
        { to: '/public-catalog', label: t.nav.publicCatalog, icon: Layers },
      ],
    },
    {
      title: t.nav.commercial,
      items: [
        { to: '/clients', label: t.nav.clients, icon: Users },
        { to: '/opportunities', label: t.nav.sales, icon: TrendingUp },
      ],
    },
    {
      title: t.nav.operations,
      items: [
        { to: '/integrations', label: t.nav.integrations, icon: Activity, adminOnly: true },
        { to: '/processes', label: t.nav.processes, icon: BookOpen },
        { to: '/tools', label: t.nav.tools, icon: Wrench },
      ],
    },
  ];

  async function handleSignOut() {
    setProfileMenuOpen(false);
    await logout();
    navigate('/login', { replace: true });
  }

  const sidebarContent = (
    <div className="flex h-full flex-col overflow-hidden bg-surface border-r border-border">
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-border px-4">
        <Link
          to="/"
          className="flex items-center gap-2.5 font-display text-base font-bold tracking-tight text-fg"
        >
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-action text-xs font-extrabold text-on-action">
            W
          </span>
          <span>{t.brand}</span>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="rounded-md p-1.5 text-fg-muted hover:bg-subtle hover:text-fg md:hidden"
          aria-label={t.common.close}
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav className="flex flex-1 flex-col gap-3.5 overflow-hidden px-3 py-3" aria-label="Sidebar">
        {navGroups.map((group) => {
          const visibleItems = group.items.filter((item) => !item.adminOnly || canViewIntegrations);
          if (visibleItems.length === 0) return null;
          return (
            <div key={group.title} className="space-y-0.5">
              <p className="px-2.5 pb-0.5 text-[11px] font-semibold uppercase tracking-wider text-fg-muted">
                {group.title}
              </p>
              {visibleItems.map((item) => {
                const IconComp = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-sm font-medium transition-colors ${
                        isActive
                          ? 'bg-accent-subtle text-accent-text'
                          : 'text-fg-muted hover:bg-subtle hover:text-fg'
                      }`
                    }
                  >
                    <IconComp className="h-4 w-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </NavLink>
                );
              })}
            </div>
          );
        })}
      </nav>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-canvas text-fg">
      {/* Desktop fixed non-scrolling sidebar */}
      <aside className="hidden w-60 shrink-0 md:sticky md:top-0 md:block md:h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-scrim"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-64">{sidebarContent}</aside>
        </div>
      )}

      {/* Main area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-header px-4 backdrop-blur-sm md:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-md p-1.5 text-fg-muted hover:bg-subtle hover:text-fg md:hidden"
              aria-label={t.topbar.openMenu}
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="text-sm font-medium text-fg-muted md:hidden">{t.brand}</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              title={t.topbar.toggleTheme}
              aria-label={t.topbar.toggleTheme}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface text-fg-muted transition-colors hover:bg-subtle hover:text-fg"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={toggleLocale}
              title={t.topbar.switchLanguage}
              aria-label={t.topbar.switchLanguage}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 text-xs font-semibold uppercase text-fg-muted transition-colors hover:bg-subtle hover:text-fg"
            >
              <Globe className="h-3.5 w-3.5" />
              <span>{locale.toUpperCase()}</span>
            </button>

            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setProfileMenuOpen((open) => !open)}
                aria-label={t.topbar.accountMenu}
                aria-expanded={profileMenuOpen}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-action text-xs font-bold text-on-action transition-opacity hover:opacity-90"
              >
                {auth.user?.initials || 'OS'}
              </button>

              {profileMenuOpen && (
                <div className="absolute right-0 mt-2 w-56 rounded-xl border border-border bg-surface p-1.5 shadow-lg">
                  <div className="border-b border-border px-3 py-2">
                    <p className="truncate text-sm font-semibold text-fg">{auth.user?.full_name}</p>
                    <p className="truncate text-xs text-fg-muted">
                      {auth.user?.email || auth.user?.username}
                    </p>
                  </div>
                  <Link
                    to="/profile"
                    onClick={() => setProfileMenuOpen(false)}
                    className="mt-1 flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-fg transition-colors hover:bg-subtle"
                  >
                    <User className="h-4 w-4 text-fg-muted" />
                    <span>{t.nav.profile}</span>
                  </Link>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-danger transition-colors hover:bg-subtle"
                  >
                    <LogOut className="h-4 w-4" />
                    <span>{t.nav.signOut}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 md:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
