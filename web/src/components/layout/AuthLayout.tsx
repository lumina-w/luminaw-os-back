import type { ReactNode } from 'react';
import { Breadcrumbs, Card, LanguageToggle, Logo, Text, ThemeToggle } from '@lumina-w/w-ui';
import brandMark from '@lumina-w/w-ui/brands/lumina-w/icon-192.png';
import { useLanguage } from '../../contexts/LanguageContext';
import { useTheme } from '../../contexts/ThemeContext';

interface AuthLayoutProps {
  title: ReactNode;
  description: string;
  children: ReactNode;
}

export function AuthLayout({ title, description, children }: AuthLayoutProps) {
  const { t, toggleLocale } = useLanguage();
  const { theme, toggleTheme } = useTheme();

  return (
    <main className="grid min-h-dvh place-items-center bg-canvas px-(--w-space-4) py-(--w-space-8)">
      <Card
        as="section"
        className="grid w-full min-w-0 max-w-(--w-breakpoint-sm) gap-(--w-space-6)"
      >
        <header className="flex flex-wrap items-center justify-between gap-(--w-space-3)">
          <Logo brand="lumina-w" src={brandMark} product={t.productName} size="sm" />
          <div className="flex items-center gap-(--w-space-2)">
            <LanguageToggle {...t.topbar.targetLanguage} onClick={toggleLocale} />
            <ThemeToggle theme={theme} label={t.topbar.toggleTheme} onThemeChange={toggleTheme} />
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
