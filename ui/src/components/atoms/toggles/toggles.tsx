import type { AnchorHTMLAttributes, ButtonHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';
import { Icon } from '@/components/atoms/icon/icon';

type LanguageToggleBase = {
  /** Visible language code of the other version ("EN"). */
  code: string;
  /** Full name of that language in itself ("English"), read before the code. */
  language: string;
  /** BCP 47 tag of the other version ("en"). */
  lang: string;
  className?: string;
};

export type LanguageToggleProps = LanguageToggleBase &
  (
    | (Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'children' | 'className' | 'lang'> & {
        href: string;
      })
    | (Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children' | 'className' | 'lang'> & {
        href?: undefined;
      })
  );

/**
 * Switch to the other language version. Shows the code of the language it leads to, so the
 * accessible name ("English, EN") still contains the visible text.
 */
export function LanguageToggle(props: LanguageToggleProps) {
  const { code, language, lang, className, ...rest } = props;
  const content = (
    <>
      <span className="w-sr-only" lang={lang}>
        {language},
      </span>{' '}
      <span lang={lang}>{code}</span>
    </>
  );
  const classes = cn('w-language-toggle', className);
  if (rest.href !== undefined) {
    return (
      <a className={classes} hrefLang={lang} {...rest}>
        {content}
      </a>
    );
  }
  const { type = 'button', ...button } = rest;
  return (
    <button className={classes} type={type} {...button}>
      {content}
    </button>
  );
}

export type Theme = 'light' | 'dark';

export interface ThemeToggleProps extends Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  'children' | 'onChange'
> {
  theme: Theme;
  onThemeChange: (theme: Theme) => void;
  /** Accessible name, a state: pressed means the dark theme is on. */
  label: string;
}

/** Sun and moon cross-fade; pressed (`aria-pressed`) while the dark theme is on. */
export function ThemeToggle({
  theme,
  onThemeChange,
  label,
  className,
  type = 'button',
  ...props
}: ThemeToggleProps) {
  const dark = theme === 'dark';
  return (
    <button
      aria-pressed={dark}
      className={cn('w-icon-button', 'w-icon-button--md', 'w-theme-toggle', className)}
      onClick={() => onThemeChange(dark ? 'light' : 'dark')}
      type={type}
      {...props}
    >
      <Icon className="w-theme-toggle__icon w-theme-toggle__icon--moon" name="moon" />
      <Icon className="w-theme-toggle__icon w-theme-toggle__icon--sun" name="sun" />
      <span className="w-sr-only">{label}</span>
    </button>
  );
}
