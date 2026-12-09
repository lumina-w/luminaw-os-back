'use client';

/* eslint-disable jsx-a11y/no-static-element-interactions, jsx-a11y/no-noninteractive-tabindex -- Tooltip hover and disabled-control focus wrappers. */
import {
  cloneElement,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/lib/cn';
import { describedBy } from '@/lib/disabled';

/** `right` suits a narrow rail (a collapsed sidebar), where a centered bubble would be cut off. */
export type TooltipPlacement = 'top' | 'bottom' | 'right';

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
  visible?: boolean;
}

/** Space kept between an absolute bubble and the viewport edge, in pixels. */
const EDGE = 8;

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
  visible = false,
}: TooltipProps) {
  const autoId = useId();
  const bubbleId = id ?? autoId;
  const [dismissed, setDismissed] = useState(false);
  const [active, setActive] = useState(false);
  const [position, setPosition] = useState({ x: 0, y: 0, placement });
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
      if (placement === 'right') {
        node.style.setProperty('--_tooltip-x', `${rect.right}px`);
        node.style.setProperty('--_tooltip-y', `${rect.top + rect.height / 2}px`);
        setPosition({ x: rect.right, y: rect.top + rect.height / 2, placement });
        return;
      }
      const nextPlacement = placement === 'top' && rect.top < 60 ? 'bottom' : placement;
      node.style.setProperty('--_tooltip-x', `${rect.left + rect.width / 2}px`);
      node.style.setProperty('--_tooltip-y', `${placement === 'top' ? rect.top : rect.bottom}px`);
      setPosition({
        x: Math.max(136, Math.min(window.innerWidth - 136, rect.left + rect.width / 2)),
        y: nextPlacement === 'top' ? rect.top : rect.bottom,
        placement: nextPlacement,
      });
    };
    // An absolute bubble is centred on its trigger; near a viewport edge it slides inward, so it
    // is never cut off and, even while hidden, never widens the page.
    const fit = () => {
      const bubble = node.querySelector<HTMLElement>(':scope > .w-tooltip__bubble');
      if (!bubble || placement === 'right') return;
      const rect = node.getBoundingClientRect();
      const width = bubble.offsetWidth;
      const viewport = document.documentElement.clientWidth;
      const left = rect.left + rect.width / 2 - width / 2;
      const shift = Math.max(EDGE - left, Math.min(0, viewport - EDGE - (left + width)));
      bubble.style.setProperty('--_tooltip-shift', `${Math.round(shift)}px`);
    };
    if (strategy === 'fixed' && visible) place();
    if (strategy === 'absolute') {
      fit();
      node.addEventListener('pointerenter', fit);
      node.addEventListener('focusin', fit);
      window.addEventListener('resize', fit, { passive: true });
    }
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
      node.removeEventListener('pointerenter', fit);
      node.removeEventListener('focusin', fit);
      window.removeEventListener('resize', fit);
      window.removeEventListener('scroll', place, { capture: true });
    };
  }, [placement, strategy, visible]);

  const trigger =
    describes && id === undefined
      ? cloneElement(children, {
          'aria-describedby': describedBy(children.props['aria-describedby'], bubbleId),
        })
      : children;

  const bubble = (
    <span
      aria-hidden={describes ? undefined : true}
      className={cn(
        'w-tooltip__bubble',
        `w-tooltip__bubble--${placement}`,
        strategy === 'fixed' && 'w-tooltip__bubble--portal',
      )}
      data-visible={((active || visible) && !dismissed) || undefined}
      id={bubbleId}
      role={describes ? 'tooltip' : undefined}
      onMouseEnter={() => setActive(true)}
      onMouseLeave={() => setActive(false)}
      style={
        strategy === 'fixed'
          ? {
              left: position.x,
              top: position.y,
              transform:
                position.placement === 'right'
                  ? 'translate(8px, -50%)'
                  : position.placement === 'top'
                    ? 'translate(-50%, calc(-100% - 8px))'
                    : 'translate(-50%, 8px)',
            }
          : undefined
      }
    >
      {content}
    </span>
  );
  return (
    <span
      className={cn('w-tooltip', strategy === 'fixed' && 'w-tooltip--fixed', className)}
      data-dismissed={dismissed || undefined}
      data-tooltip-kind={kind}
      data-visible={visible || undefined}
      ref={root}
      onMouseEnter={() => setActive(true)}
      onMouseLeave={() => setActive(false)}
      onFocus={() => setActive(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setActive(false);
      }}
    >
      {trigger}
      {strategy === 'fixed' && typeof document !== 'undefined'
        ? createPortal(bubble, document.body)
        : bubble}
    </span>
  );
}

export interface DisabledReasonProps {
  /** Bubble id, set only while the control is disabled with a reason. */
  id: string | undefined;
  reason: string | undefined;
  /** Full-width wrapper for fields (inputs, selects, sliders). */
  block?: boolean;
  /** Keep the reason visible when a native disabled control cannot receive focus. */
  persistent?: boolean;
  strategy?: TooltipProps['strategy'];
  children: TooltipProps['children'];
}

/** Wraps a disabled control in a tooltip that says why it is disabled. */
export function DisabledReason({
  id,
  reason,
  block,
  persistent,
  strategy,
  children,
}: DisabledReasonProps) {
  if (!id || !reason) return children;
  if (persistent) {
    return (
      <Tooltip
        className={cn(block && 'w-tooltip--block')}
        content={reason}
        id={id}
        strategy={strategy}
      >
        {/* A disabled native control cannot receive focus; its wrapper exposes the reason. */}
        <span
          tabIndex={0}
          aria-describedby={id}
          className={cn(block && 'w-disabled-trigger--block')}
        >
          {children}
        </span>
      </Tooltip>
    );
  }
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
