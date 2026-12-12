import type { AnchorHTMLAttributes } from 'react';
import type { IconName } from '@/icons/icon-data';
import { cn } from '@/lib/cn';
import { externalRel } from '@/lib/link';
import { Icon } from '@/components/atoms/icon/icon';

export type FloatingButtonVariant = 'primary' | 'secondary';

export interface FloatingButtonProps extends Omit<
  AnchorHTMLAttributes<HTMLAnchorElement>,
  'children' | 'target'
> {
  href: string;
  icon: IconName;
  /** Accessible name. */
  label: string;
  /** Choose the destination context at each use (`_self` or `_blank`, for example). */
  target: string;
  variant?: FloatingButtonVariant;
}

/**
 * Persistent link to a destination. The parent stack (`FloatingActions`) positions it, so it
 * carries no `position` of its own.
 */
export function FloatingButton({
  icon,
  label,
  target,
  rel,
  className,
  variant = 'primary',
  ...props
}: FloatingButtonProps) {
  return (
    <a
      aria-label={label}
      className={cn('w-floating-button', `w-floating-button--${variant}`, className)}
      rel={externalRel(target, rel)}
      target={target}
      {...props}
    >
      <Icon name={icon} size="lg" />
    </a>
  );
}
