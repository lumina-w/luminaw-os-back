import type { AnchorHTMLAttributes } from 'react';
import type { IconName } from '../../icons/icon-data';
import { cn } from '../../lib/cn';
import { externalRel } from '../../lib/link';
import { Icon } from './icon';

export interface FloatingButtonProps extends Omit<
  AnchorHTMLAttributes<HTMLAnchorElement>,
  'children'
> {
  href: string;
  icon: IconName;
  /** Accessible name. */
  label: string;
}

/**
 * Floating action link (WhatsApp, chat). Uses the action color in every product; the parent
 * stack positions it (`FloatingActions`), so it carries no `position`.
 */
export function FloatingButton({
  icon,
  label,
  target = '_blank',
  rel,
  className,
  ...props
}: FloatingButtonProps) {
  return (
    <a
      aria-label={label}
      className={cn('w-floating-button', className)}
      rel={externalRel(target, rel)}
      target={target}
      {...props}
    >
      <Icon name={icon} size="lg" />
    </a>
  );
}
