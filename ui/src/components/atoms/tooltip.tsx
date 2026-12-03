import {
  cloneElement,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from 'react';
import { cn } from '../../lib/cn';

export type TooltipPlacement = 'top' | 'bottom';

export interface TooltipProps {
  /** Short text, one line. Never put links or actions inside. */
  content: ReactNode;
  /** One focusable element: an IconButton, a button, a link. */
  children: ReactElement<{ 'aria-describedby'?: string }>;
  /**
   * `description` (default) links the text with `aria-describedby`. `label` is for an
   * icon-only control whose name already says the same: the bubble is then hidden from
   * screen readers so the name is not read twice.
   */
  kind?: 'description' | 'label';
  placement?: TooltipPlacement;
  className?: string;
}

/**
 * Bubble shown on hover and keyboard focus. It stays while the pointer is over it and closes
 * with Escape (WCAG 1.4.13), fading in and out.
 */
export function Tooltip({
  content,
  children,
  kind = 'description',
  placement = 'top',
  className,
}: TooltipProps) {
  const id = useId();
  const [dismissed, setDismissed] = useState(false);
  const describes = kind === 'description';

  const root = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const node = root.current!;
    const dismiss = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setDismissed(true);
    };
    const reset = () => setDismissed(false);
    document.addEventListener('keydown', dismiss);
    node.addEventListener('mouseleave', reset);
    node.addEventListener('focusout', reset);
    return () => {
      document.removeEventListener('keydown', dismiss);
      node.removeEventListener('mouseleave', reset);
      node.removeEventListener('focusout', reset);
    };
  }, []);

  return (
    <span className={cn('w-tooltip', className)} data-dismissed={dismissed || undefined} ref={root}>
      {describes ? cloneElement(children, { 'aria-describedby': id }) : children}
      <span
        aria-hidden={describes ? undefined : true}
        className={cn('w-tooltip__bubble', `w-tooltip__bubble--${placement}`)}
        id={id}
        role={describes ? 'tooltip' : undefined}
      >
        {content}
      </span>
    </span>
  );
}
