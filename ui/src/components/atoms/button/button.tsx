'use client';

import {
  useId,
  type AnchorHTMLAttributes,
  type ButtonHTMLAttributes,
  type MouseEvent,
  type ReactNode,
} from 'react';
import type { IconName } from '@/icons/icon-data';
import { cn } from '@/lib/cn';
import { describedBy, type DisabledState } from '@/lib/disabled';
import { externalRel } from '@/lib/link';
import { Icon } from '@/components/atoms/icon/icon';
import { Spinner } from '@/components/atoms/spinner/spinner';
import { DisabledReason } from '@/components/atoms/tooltip/tooltip';

/**
 * Button tiers (see docs/components.md for when to use each):
 * - primary: the one main action of a view or section (quote, contact, publish).
 * - secondary: an alternative next to a primary, or the main action where a filled button
 *   would compete with the content (read the case, see the plans).
 * - ghost: low-emphasis actions inside toolbars, cards and menus (filter, edit, cancel).
 * - tertiary: underlined blue text that closes a block or a list (view all, read more).
 * Every tier carries an icon before the label except tertiary, which never has one.
 */
export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'tertiary';
/**
 * Button tones, orthogonal to the tier:
 * - default: brand blue (primary) or neutral text (secondary, ghost).
 * - danger: a destructive action (delete, revoke, remove access). Primary fills red, secondary
 *   and ghost turn their text and border red. Pair it with the `trash` icon for deletes and
 *   confirm it in a `ConfirmDialog` with `tone="danger"`. Tertiary has no danger tone.
 */
export type ButtonTone = 'default' | 'danger';
export type ButtonSize = 'compact' | 'md' | 'lg';

type NativeButton = Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  'children' | 'className' | 'disabled'
> & {
  href?: undefined;
};
type NativeLink = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'children' | 'className'> & {
  /** Renders an `<a>`; external links (`target="_blank"`) get `rel="noopener noreferrer"`. */
  href: string;
};
/**
 * Disabled and loading controls use `aria-disabled` instead of the native attribute: they stay
 * focusable, so keyboard users reach the tooltip with `disabledReason`, and clicks are blocked.
 */
type Element = (NativeButton | NativeLink) & DisabledState;

const blockClick = (event: MouseEvent) => event.preventDefault();

/** Shared wiring of a disabled or loading button or link. */
function useInert(disabled: boolean | undefined, loading: boolean, reason: string | undefined) {
  const id = useId();
  const inert = Boolean(disabled || loading);
  /** Tooltip id, only while disabled with a reason. */
  const hint = disabled && reason ? id : undefined;
  const aria = (own: string | undefined) => ({
    'aria-busy': loading || undefined,
    'aria-disabled': inert || undefined,
    'aria-describedby': describedBy(own, hint),
  });
  return { inert, hint, aria };
}

/** The icon always sits before the label. */
type WithIcon = {
  variant?: 'primary' | 'secondary' | 'ghost';
  icon: IconName;
  /** `danger` marks a destructive action; see ButtonTone. */
  tone?: ButtonTone;
};
type TextOnly = { variant: 'tertiary'; icon?: never; tone?: never };
export type ButtonProps = (WithIcon | TextOnly) &
  Element & {
    size?: ButtonSize;
    /** Sets aria-busy and blocks interaction; tertiary animates its underline instead of an icon. */
    loading?: boolean;
    /** Label while loading, naming the state in progress ("Sending"), not the action. */
    loadingLabel?: ReactNode;
    className?: string;
    children: ReactNode;
  };

export function buttonClassName({
  variant = 'primary',
  size = 'lg',
  tone = 'default',
  className,
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  tone?: ButtonTone;
  className?: string;
} = {}): string {
  return cn(
    'w-button',
    `w-button--${variant}`,
    `w-button--${size}`,
    tone === 'danger' && variant !== 'tertiary' && 'w-button--danger',
    className,
  );
}

export function Button(props: ButtonProps) {
  const {
    variant = 'primary',
    size = 'lg',
    loading = false,
    loadingLabel,
    icon,
    tone,
    className,
    children,
    disabled,
    disabledReason,
    ...rest
  } = props;
  const { inert, hint, aria } = useInert(disabled, loading, disabledReason);

  const glyph =
    variant === 'tertiary' ? null : loading ? (
      <Spinner className="w-button__icon" size="sm" />
    ) : icon ? (
      <Icon className="w-button__icon" name={icon} />
    ) : null;
  const content = (
    <>
      {glyph}
      <span className="w-button__label">{loading && loadingLabel ? loadingLabel : children}</span>
    </>
  );
  const classes = buttonClassName({ variant, size, tone, className });

  if (rest.href !== undefined) {
    const { href, target, rel, onClick, ...anchor } = rest;
    return (
      <DisabledReason id={hint} reason={disabledReason}>
        <a
          className={classes}
          href={inert ? undefined : href}
          rel={inert ? undefined : externalRel(target, rel)}
          role={inert ? 'link' : undefined}
          tabIndex={inert ? 0 : undefined}
          target={inert ? undefined : target}
          {...anchor}
          {...aria(anchor['aria-describedby'])}
          onClick={inert ? blockClick : onClick}
        >
          {content}
        </a>
      </DisabledReason>
    );
  }

  const { type = 'button', onClick, ...button } = rest;
  return (
    <DisabledReason id={hint} reason={disabledReason}>
      <button
        className={classes}
        type={type}
        {...button}
        {...aria(button['aria-describedby'])}
        onClick={inert ? blockClick : onClick}
      >
        {content}
      </button>
    </DisabledReason>
  );
}

export type IconButtonSize = 'md' | 'lg';

type IconButtonContentProps = {
  /** Accessible name, rendered as visually hidden text. */
  label: string;
  icon: IconName;
  size?: IconButtonSize;
  /** Visible counter next to the icon (likes, comments); read after the label. */
  count?: number;
  loading?: boolean;
  className?: string;
};

type IconButtonToggleProps =
  | {
      /** Toggle state (`aria-pressed`): theme switch, like, save. */
      pressed?: boolean;
      pressedLabel?: never;
    }
  | {
      /** Toggle state; required when the accessible name changes in the pressed state. */
      pressed: boolean;
      /**
       * Name while pressed, stating the state ("Saved" for "Save"). When set, the name carries
       * the state and `aria-pressed` is left out, so screen readers do not announce it twice.
       */
      pressedLabel: string;
    };

type IconButtonControlProps =
  | (NativeButton & DisabledState & IconButtonToggleProps)
  | (NativeLink & DisabledState & { pressed?: never; pressedLabel?: never });

export type IconButtonProps = IconButtonContentProps & IconButtonControlProps;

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
    disabled,
    disabledReason,
    ...rest
  } = props;
  const { inert, hint, aria } = useInert(disabled, loading, disabledReason);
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
    const { href, target, rel, onClick, ...anchor } = rest;
    return (
      <DisabledReason id={hint} reason={disabledReason}>
        <a
          className={classes}
          href={inert ? undefined : href}
          rel={inert ? undefined : externalRel(target, rel)}
          role={inert ? 'link' : undefined}
          tabIndex={inert ? 0 : undefined}
          target={inert ? undefined : target}
          {...anchor}
          {...aria(anchor['aria-describedby'])}
          onClick={inert ? blockClick : onClick}
        >
          {content}
        </a>
      </DisabledReason>
    );
  }

  const { type = 'button', onClick, ...button } = rest;
  return (
    <DisabledReason id={hint} reason={disabledReason}>
      <button
        aria-pressed={ariaPressed}
        className={classes}
        type={type}
        {...button}
        {...aria(button['aria-describedby'])}
        onClick={inert ? blockClick : onClick}
      >
        {content}
      </button>
    </DisabledReason>
  );
}
