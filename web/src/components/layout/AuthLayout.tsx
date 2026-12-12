import type { ReactNode } from 'react';
import {
  Breadcrumbs,
  Card,
  LanguageToggle,
  Logo,
  Text,
  ThemeToggle,
  pageLoaderTiming,
} from '@lumina-w/w-ui';
import brandMark from '@lumina-w/w-ui/brands/lumina-w/icon-192.png';
import { useEffect, useRef, useState } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import { useTheme } from '@/contexts/ThemeContext';
import { LoadingPage } from '@/components/layout/LoadingPage';

interface AuthLayoutProps {
  title: ReactNode;
  description: string;
  children: ReactNode;
  /** `compact` gives the password reset form a fixed width; `regular` hugs the sign-in form. */
  width?: 'regular' | 'compact';
}

export function AuthLayout({ title, description, children, width = 'regular' }: AuthLayoutProps) {
  const { t, toggleLocale } = useLanguage();
  const { theme, toggleTheme } = useTheme();
  const [changingPreference, setChangingPreference] = useState(false);
  const preferenceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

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
    preferenceTimer.current = setTimeout(
      () => setChangingPreference(false),
      pageLoaderTiming.minimum,
    );
  }

  return (
    <main className="grid min-h-dvh place-items-center bg-canvas px-(--w-space-4) py-(--w-space-8)">
      <LoadingPage active={changingPreference} />
      <Card
        as="section"
        padding="spacious"
        className={`grid ${
          width === 'compact'
            ? 'w-[min(calc(var(--w-layout-panel-narrow)*1.375),100%)]'
            : 'w-fit min-w-[min(var(--w-layout-panel-narrow),100%)] max-w-full'
        } gap-(--w-space-6)`}
      >
        <header className="flex flex-wrap items-center justify-between gap-(--w-space-3)">
          <Logo brand="lumina-w" src={brandMark} product={t.productName} size="sm" />
          <div className="flex items-center gap-(--w-space-2)">
            <LanguageToggle
              {...t.topbar.targetLanguage}
              onClick={() => changePreference(toggleLocale)}
            />
            <ThemeToggle
              theme={theme}
              label={t.topbar.toggleTheme}
              onThemeChange={() => changePreference(toggleTheme)}
            />
          </div>
        </header>
        <div className="grid gap-(--w-space-2)">
          <Breadcrumbs
            items={[{ label: typeof title === 'string' ? title : t.auth.signIn }]}
            label={t.nav.breadcrumbs}
          />
          <h1 className="w-sr-only">{title}</h1>
          <Text tone="secondary">{description}</Text>
        </div>
        {children}
      </Card>
    </main>
  );
}
