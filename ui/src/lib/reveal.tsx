import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

/**
 * Opens and closes a block of a form by easing its height and opacity, so the form never
 * jumps. A closed block is inert: nobody can tab into it.
 */
export function Reveal({ open, children }: { open: boolean; children: ReactNode }) {
  return (
    <div className={cn('w-reveal', open && 'w-reveal--open')} aria-hidden={!open} inert={!open}>
      <div className="w-reveal__inner">{children}</div>
    </div>
  );
}
