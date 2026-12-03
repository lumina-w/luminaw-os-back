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
import { describedBy } from '../../lib/disabled';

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
  /**
   * Bubble id. Pass it when the described control is nested inside `children` (a checkbox
   * inside its label): that control then sets `aria-describedby` itself.
   */
  id?: string;
  /**
   * `fixed` positions the bubble against the viewport, so a scrolling container (a tab list)
   * does not clip it.
   */
  strategy?: 'absolute' | 'fixed';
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
  id,
  strategy = 'absolute',
  className,
}: TooltipProps) {
  const autoId = useId();
  const bubbleId = id ?? autoId;
  const [dismissed, setDismissed] = useState(false);
  const describes = kind === 'description';

  const root = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const node = root.current!;
    const dismiss = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setDismissed(true);
    };
    const reset = () => setDismissed(false);
    const place = () => {
      const rect = node.getBoundingClientRect();
      node.style.setProperty('--_tooltip-x', `${rect.left + rect.width / 2}px`);
      node.style.setProperty('--_tooltip-y', `${placement === 'top' ? rect.top : rect.bottom}px`);
    };
    document.addEventListener('keydown', dismiss);
    node.addEventListener('mouseleave', reset);
    node.addEventListener('focusout', reset);
    if (strategy === 'fixed') {
      node.addEventListener('pointerenter', place);
      node.addEventListener('focusin', place);
      window.addEventListener('scroll', place, { capture: true, passive: true });
    }
    return () => {
      document.removeEventListener('keydown', dismiss);
      node.removeEventListener('mouseleave', reset);
      node.removeEventListener('focusout', reset);
      node.removeEventListener('pointerenter', place);
      node.removeEventListener('focusin', place);
      window.removeEventListener('scroll', place, { capture: true });
    };
  }, [placement, strategy]);

  const trigger =
    describes && id === undefined
      ? cloneElement(children, {
          'aria-describedby': describedBy(children.props['aria-describedby'], bubbleId),
        })
      : children;

  return (
    <span
      className={cn('w-tooltip', strategy === 'fixed' && 'w-tooltip--fixed', className)}
      data-dismissed={dismissed || undefined}
      data-tooltip-kind={kind}
      ref={root}
    >
      {trigger}
      <span
        aria-hidden={describes ? undefined : true}
        className={cn('w-tooltip__bubble', `w-tooltip__bubble--${placement}`)}
        id={bubbleId}
        role={describes ? 'tooltip' : undefined}
      >
        {content}
      </span>
    </span>
  );
}

export interface DisabledReasonProps {
  /** Bubble id, set only while the control is disabled with a reason. */
  id: string | undefined;
  reason: string | undefined;
  /** Full-width wrapper for fields (inputs, selects, sliders). */
  block?: boolean;
  strategy?: TooltipProps['strategy'];
  children: TooltipProps['children'];
}

/** Wraps a disabled control in a tooltip that says why it is disabled. */
export function DisabledReason({ id, reason, block, strategy, children }: DisabledReasonProps) {
  if (!id || !reason) return children;
  return (
    <Tooltip
      className={cn(block && 'w-tooltip--block')}
      content={reason}
      id={id}
      strategy={strategy}
    >
      {children}
    </Tooltip>
  );
}
