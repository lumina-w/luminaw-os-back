import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

/** Every text style in tokens.json (`font.style`); tests keep the two lists equal. */
export const textStyles = [
  'display-2xl',
  'display-xl',
  'display-lg',
  'display-md',
  'display-sm',
  'heading-xl',
  'heading-lg',
  'heading-md',
  'heading-sm',
  'heading-xs',
  'lead',
  'body-lg',
  'body-md',
  'body-sm',
  'caption',
  'caption-sm',
  'label-md',
  'label-sm',
  'index',
  'chip',
  'status',
  'button',
  'button-sm',
  'code',
  'quote-lg',
  'quote-md',
  'quote-sm',
  'stat-lg',
  'stat-md',
  'stat-sm',
  'numeral',
  'nav',
  'meta',
  'code-entry',
] as const;
export type TextStyle = (typeof textStyles)[number];

/**
 * Text colors, each passing 4.5:1 on canvas and surface in both themes, except `inverse`
 * (only on `bg-inverse`) and `on-action` (only on the action color).
 * - primary: default copy and headings.
 * - secondary: supporting copy, metadata, captions.
 * - link: blue for interactive text and highlighted words.
 * - accent: blue for emphasis that is not interactive (indexes, highlighted figures).
 * - success, warning, danger, info: state messages.
 */
export const textTones = [
  'primary',
  'secondary',
  'link',
  'accent',
  'success',
  'warning',
  'danger',
  'info',
  'inverse',
  'on-action',
] as const;
export type TextTone = (typeof textTones)[number];

type TextElement = 'p' | 'span' | 'div' | 'strong' | 'em' | 'small' | 'label' | 'code' | 'li';

export interface TextProps extends HTMLAttributes<HTMLElement> {
  as?: TextElement;
  variant?: TextStyle;
  tone?: TextTone;
}

export function Text({
  as: Tag = 'p',
  variant = 'body-md',
  tone = 'primary',
  className,
  ...props
}: TextProps) {
  return <Tag className={cn(`w-text--${variant}`, `w-tone--${tone}`, className)} {...props} />;
}

export type HeadingLevel = 1 | 2 | 3 | 4 | 5 | 6;

const headingStyle: Record<HeadingLevel, TextStyle> = {
  1: 'display-sm',
  2: 'heading-xl',
  3: 'heading-md',
  4: 'heading-sm',
  5: 'heading-xs',
  6: 'heading-xs',
};

export interface HeadingProps extends HTMLAttributes<HTMLHeadingElement> {
  /** Document outline level; the look comes from `variant`, so both stay independent. */
  level: HeadingLevel;
  variant?: TextStyle;
  tone?: TextTone;
}

export function Heading({ level, variant, tone = 'primary', className, ...props }: HeadingProps) {
  const Tag = `h${level}` as const;
  return (
    <Tag
      className={cn(`w-text--${variant ?? headingStyle[level]}`, `w-tone--${tone}`, className)}
      {...props}
    />
  );
}
