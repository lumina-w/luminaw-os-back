import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/cn';

export type MarkerShape = 'diamond' | 'dot' | 'dash';
export type MarkerSize = 'sm' | 'md';
export type MarkerTone = 'accent' | 'muted' | 'success' | 'warning' | 'danger';

export interface MarkerProps {
  shape?: MarkerShape;
  size?: MarkerSize;
  tone?: MarkerTone;
  className?: string;
}

/**
 * Decorative shape, hidden from assistive technology: separator between meta items (diamond),
 * unread or legend dot (dot), list bullet (dash).
 */
export function Marker({ shape = 'diamond', size = 'sm', tone = 'muted', className }: MarkerProps) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'w-marker',
        `w-marker--${shape}`,
        `w-marker--${size}`,
        `w-marker--${tone}`,
        className,
      )}
    />
  );
}

export type ListMarker = 'dash' | 'diamond' | 'check' | 'dot';

export interface ListProps extends HTMLAttributes<HTMLUListElement> {
  /** `li` elements. */
  children: ReactNode;
  marker?: ListMarker;
}

/** Bulleted list with brand blue markers (service features, plan contents). */
export function List({ marker = 'dash', className, children, ...props }: ListProps) {
  return (
    <ul className={cn('w-list', `w-list--${marker}`, className)} {...props}>
      {children}
    </ul>
  );
}
