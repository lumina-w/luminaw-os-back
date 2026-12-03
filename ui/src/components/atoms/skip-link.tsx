import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';
import { Icon } from './icon';

export interface SkipLinkProps {
  /** Id of the main landmark, without `#`. */
  target?: string;
  children: ReactNode;
  /** Always shown, in place; only for documentation and previews of the focused look. */
  preview?: boolean;
  className?: string;
}

/** First focusable element of every page; visible only while focused. */
export function SkipLink({
  target = 'main-content',
  preview = false,
  children,
  className,
}: SkipLinkProps) {
  return (
    <a
      className={cn('w-skip-link', preview && 'w-skip-link--preview', className)}
      href={`#${target}`}
    >
      <Icon name="arrow-down" size="sm" />
      {children}
    </a>
  );
}

export function VisuallyHidden({ children }: { children: ReactNode }) {
  return <span className="w-sr-only">{children}</span>;
}
