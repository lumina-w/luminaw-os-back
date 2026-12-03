import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from 'react';
import type { IconName } from '../../icons/icon-data';
import { cn } from '../../lib/cn';
import { Icon } from './icon';
import { Spinner } from './spinner';

/**
 * Tiers from wavival.dev: primary (filled), secondary (outlined), ghost (no frame) and
 * tertiary (underlined blue text). Every tier carries an icon except tertiary, whose color
 * already marks it as an action.
 */
export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'tertiary';
export type ButtonSize = 'compact' | 'md' | 'lg';
export type IconPosition = 'start' | 'end';

type NativeButton = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children' | 'className'> & {
  href?: undefined;
};
type NativeLink = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'children' | 'className'> & {
  /** Renders an `<a>`; external links (`target="_blank"`) get `rel="noopener noreferrer"`. */
  href: string;
  disabled?: boolean;
};
type Element = NativeButton | NativeLink;

type WithIcon = {
  variant?: 'primary' | 'secondary' | 'ghost';
  icon: IconName;
  iconPosition?: IconPosition;
};
type TextOnly = { variant: 'tertiary'; icon?: never; iconPosition?: never };

export type ButtonProps = (WithIcon | TextOnly) &
  Element & {
    size?: ButtonSize;
    /** Swaps the icon for a spinner, sets aria-busy and blocks interaction. */
    loading?: boolean;
    /** Label while loading, naming the state in progress ("Sending"), not the action. */
    loadingLabel?: ReactNode;
    className?: string;
    children: ReactNode;
  };

export function buttonClassName({
  variant = 'primary',
  size = 'lg',
  className,
}: { variant?: ButtonVariant; size?: ButtonSize; className?: string } = {}): string {
  return cn('w-button', `w-button--${variant}`, `w-button--${size}`, className);
}

function externalRel(target?: string, rel?: string): string | undefined {
  if (target !== '_blank') return rel;
  return [...new Set([...(rel ?? '').split(' ').filter(Boolean), 'noopener', 'noreferrer'])].join(
    ' ',
  );
}

export function Button(props: ButtonProps) {
  const {
    variant = 'primary',
    size = 'lg',
    loading = false,
    loadingLabel,
    icon,
    iconPosition = 'start',
    className,
    children,
    ...rest
  } = props;

  const glyph = loading ? (
    <Spinner className="w-button__icon" size="sm" />
  ) : icon ? (
    <Icon className="w-button__icon" name={icon} />
  ) : null;
  const content = (
    <>
      {iconPosition === 'start' && glyph}
      <span className="w-button__label">{loading && loadingLabel ? loadingLabel : children}</span>
      {iconPosition === 'end' && glyph}
    </>
  );
  const classes = buttonClassName({ variant, size, className });

  if (rest.href !== undefined) {
    const { href, disabled, target, rel, ...anchor } = rest;
    const inert = disabled || loading;
    return (
      <a
        aria-busy={loading || undefined}
        aria-disabled={inert || undefined}
        className={classes}
        href={inert ? undefined : href}
        rel={externalRel(target, rel)}
        target={target}
        {...anchor}
      >
        {content}
      </a>
    );
  }

  const { disabled, type = 'button', ...button } = rest;
  return (
    <button
      aria-busy={loading || undefined}
      className={classes}
      disabled={disabled || loading}
      type={type}
      {...button}
    >
      {content}
    </button>
  );
}

export type IconButtonSize = 'md' | 'lg';

export type IconButtonProps = Element & {
  /** Accessible name, rendered as visually hidden text. */
  label: string;
  icon: IconName;
  size?: IconButtonSize;
  /** Toggle state (`aria-pressed`): theme switch, like, save. */
  pressed?: boolean;
  /**
   * Name while pressed, stating the state ("Saved" for "Save"). When set, the name carries the
   * state and `aria-pressed` is left out, so screen readers do not announce it twice.
   */
  pressedLabel?: string;
  /** Visible counter next to the icon (likes, comments); read after the label. */
  count?: number;
  loading?: boolean;
  className?: string;
};

export function IconButton(props: IconButtonProps) {
  const {
    label,
    pressedLabel,
    icon,
    size = 'md',
    pressed,
    count,
    loading = false,
    className,
    ...rest
  } = props;
  const name = pressed && pressedLabel ? pressedLabel : label;
  const ariaPressed = pressedLabel ? undefined : pressed;
  const classes = cn(
    'w-icon-button',
    `w-icon-button--${size}`,
    pressed && 'w-icon-button--pressed',
    count !== undefined && 'w-icon-button--count',
    className,
  );
  const content = (
    <>
      {loading ? <Spinner size={size} /> : <Icon name={icon} size={size} />}
      <span className="w-sr-only">{name}</span>
      {count !== undefined && (
        <>
          {' '}
          <span className="w-icon-button__count">{count}</span>
        </>
      )}
    </>
  );

  if (rest.href !== undefined) {
    const { href, disabled, target, rel, ...anchor } = rest;
    const inert = disabled || loading;
    return (
      <a
        aria-busy={loading || undefined}
        aria-disabled={inert || undefined}
        className={classes}
        href={inert ? undefined : href}
        rel={externalRel(target, rel)}
        target={target}
        {...anchor}
      >
        {content}
      </a>
    );
  }

  const { disabled, type = 'button', ...button } = rest;
  return (
    <button
      aria-busy={loading || undefined}
      aria-pressed={ariaPressed}
      className={classes}
      disabled={disabled || loading}
      type={type}
      {...button}
    >
      {content}
    </button>
  );
}
