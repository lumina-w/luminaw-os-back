'use client';

import Image from 'next/image';
import { signOut } from 'next-auth/react';
import { useEffect, useRef, useState } from 'react';

import {
  IconBell,
  IconClose,
  IconMenu,
  IconPen,
} from '@/components/icons';
import { LanguageSwitch } from '@/components/LanguageSwitch';
import { NavSearch } from '@/components/NavSearch';
import { useMenu } from '@/components/useMenu';
import Link, { useInternalPathname, useLocalizePath, useT } from '@/i18n/client';
import { fmt } from '@/i18n/format';
import { CATEGORIES } from '@/lib/categories';
import { withUtm } from '@/lib/analytics';
import { SITE } from '@/lib/site';

export type NavUser = {
  name: string;
  username: string;
  avatar: string | null;
  initials: string;
  isAdmin: boolean;
};

export function Nav({ user, unread }: { user: NavUser | null; unread: number }) {
  const pathname = useInternalPathname();
  const t = useT();
  const tn = t.nav;
  const localize = useLocalizePath();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const menu = useMenu();
  const { close: closeMenu } = menu;
  const toggleRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);

  // Cierra menús al navegar.
  useEffect(() => {
    closeMenu();
    setMobileOpen(false);
  }, [pathname, closeMenu]);

  // Menú móvil: Escape lo cierra y devuelve el foco al botón que lo abrió.
  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setMobileOpen(false);
      toggleRef.current?.focus();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [mobileOpen]);

  const logout = () => signOut({ callbackUrl: localize('/') });
  const isCategory = (slug: string) => pathname === `/category/${slug}`;

  return (
    <>
      <header className={`nav ${scrolled ? 'scrolled' : ''}`}>
        <div className="container nav__inner">
          <div className="nav__brand">
            <a
              className="nav__brand-link"
              href={withUtm(SITE.mainSite, { campaign: 'blog_nav', content: 'logo' })}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={tn.brandAria}
            >
              <Image src="/brand/logo-mark.png" alt="" width={41} height={26} loading="eager" />
              <span className="nav__wordmark">{tn.brandName}</span>
            </a>
            <span className="nav__sep" />
            <Link className="nav__blogmark" href="/" target="_self" aria-label={tn.blogAria}>
              {tn.blog}
            </Link>
          </div>
          <nav className="nav__links" aria-label={tn.categoriesAria}>
            <Link className={`nav__link ${pathname === '/' ? 'active' : ''}`} href="/">
              {tn.home}
            </Link>
            {CATEGORIES.map((c) => (
              <Link key={c.id} className={`nav__link ${isCategory(c.slug) ? 'active' : ''}`} href={`/category/${c.slug}`}>
                {t.categories[c.id].name}
              </Link>
            ))}
            <Link className={`nav__link ${pathname === '/products' ? 'active' : ''}`} href="/products">
              {tn.products}
            </Link>
          </nav>
          <div className="nav__cta">
            <NavSearch />

            {user ? (
              <>
                <Link className="nav__btn nav__cta-desktop" href="/write">
                  <IconPen size={13} stroke={2} /> {tn.write}
                </Link>
                <Link
                  className="nav__icon-btn nav__cta-desktop"
                  href="/notifications"
                  aria-label={unread > 0 ? fmt(tn.notificationsUnread, { n: unread }) : tn.notifications}
                >
                  <IconBell size={15} />
                  {unread > 0 && <span className="nav__badge">{unread > 99 ? '99+' : unread}</span>}
                </Link>
                <div className="nav__user nav__cta-desktop" ref={menu.rootRef} onKeyDown={menu.onKeyDown}>
                  <button
                    ref={menu.triggerRef}
                    className="nav__avatar-btn"
                    onClick={() => menu.setOpen((o) => !o)}
                    aria-haspopup="menu"
                    aria-expanded={menu.open}
                    aria-controls="nav-account-menu"
                    aria-label={tn.accountMenu}
                  >
                    {user.avatar ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={user.avatar} alt="" width={32} height={32} decoding="async" referrerPolicy="no-referrer" />
                    ) : (
                      user.initials
                    )}
                  </button>
                  {menu.open && (
                    <div className="nav__menu" id="nav-account-menu" role="menu" aria-label={tn.accountMenu}>
                      <div className="nav__menu-head">
                        <div className="nav__menu-name">{user.name}</div>
                        <div className="nav__menu-user">@{user.username}</div>
                      </div>
                      <Link href={`/profile/${user.username}`} role="menuitem">
                        {tn.myProfile}
                      </Link>
                      <Link href="/me" role="menuitem">
                        {tn.myAccount}
                      </Link>
                      <Link href="/write" role="menuitem">
                        {tn.writePost}
                      </Link>
                      {user.isAdmin && (
                        <Link href="/admin" role="menuitem">
                          {tn.adminPanel}
                        </Link>
                      )}
                      <button type="button" onClick={logout} role="menuitem">
                        {tn.signOut}
                      </button>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <>
                <Link className="nav__auth-link nav__cta-desktop" href="/auth/signin">
                  {tn.signIn}
                </Link>
                <Link className="nav__btn nav__cta-desktop" href="/auth/register">
                  {tn.register}
                </Link>
              </>
            )}

            <LanguageSwitch className="nav__cta-desktop" />

            <button
              ref={toggleRef}
              className="nav__icon-btn nav__toggle"
              onClick={() => setMobileOpen((o) => !o)}
              aria-expanded={mobileOpen}
              aria-controls="nav-mobile"
              aria-label={mobileOpen ? tn.closeMenu : tn.openMenu}
            >
              {mobileOpen ? <IconClose size={16} /> : <IconMenu size={16} />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="nav__mobile" id="nav-mobile">
            <div className="container">
              <nav className="nav__mobile-links" aria-label={tn.menuAria}>
                <Link href="/" className={pathname === '/' ? 'active' : ''}>
                  {tn.home}
                </Link>
                {CATEGORIES.map((c) => (
                  <Link key={c.id} href={`/category/${c.slug}`} className={isCategory(c.slug) ? 'active' : ''}>
                    {t.categories[c.id].name}
                  </Link>
                ))}
                <Link href="/products" className={pathname === '/products' ? 'active' : ''}>
                  {tn.products}
                </Link>
                {user && (
                  <>
                    <Link href="/write">{tn.writePost}</Link>
                    <Link href="/notifications">
                      {tn.notifications}
                      {unread > 0 ? ` (${unread})` : ''}
                    </Link>
                    <Link href={`/profile/${user.username}`}>{tn.myProfile}</Link>
                    <Link href="/me">{tn.myAccount}</Link>
                    {user.isAdmin && <Link href="/admin">{tn.adminPanel}</Link>}
                    <button type="button" onClick={logout}>
                      {tn.signOut}
                    </button>
                  </>
                )}
              </nav>
              {!user && (
                <div className="nav__mobile-auth">
                  <Link className="btn-primary btn-sm" href="/auth/register">
                    {tn.register}
                  </Link>
                  <Link className="btn-secondary btn-sm" href="/auth/signin">
                    {tn.signIn}
                  </Link>
                </div>
              )}
              <div className="nav__mobile-auth">
                <LanguageSwitch />
              </div>
            </div>
          </div>
        )}
      </header>
    </>
  );
}
