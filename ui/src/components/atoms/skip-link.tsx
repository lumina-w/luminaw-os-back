import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';

export interface SkipLinkProps {
  /** Id of the main landmark, without `#`. */
  target?: string;
  children: ReactNode;
  className?: string;
}

/** First focusable element of every page; visible only while focused. */
export function SkipLink({ target = 'main-content', children, className }: SkipLinkProps) {
  return (
    <a className={cn('w-skip-link', className)} href={`#${target}`}>
      {children}
    </a>
  );
}

export function VisuallyHidden({ children }: { children: ReactNode }) {
  return <span className="w-sr-only">{children}</span>;
}
