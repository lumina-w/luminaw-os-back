import {
  cloneElement,
  useId,
  useState,
  type KeyboardEvent,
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

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === 'Escape') setDismissed(true);
  }

  return (
    <span
      className={cn('w-tooltip', className)}
      data-dismissed={dismissed || undefined}
      onBlur={() => setDismissed(false)}
      onKeyDown={onKeyDown}
      onMouseLeave={() => setDismissed(false)}
    >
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
