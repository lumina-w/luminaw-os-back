import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { IconButton } from '@/components/atoms/button/button';
import { Text } from '@/components/atoms/text/text';

export type ToastTone = 'info' | 'success' | 'warning' | 'danger';

export interface ToastData {
  id: string;
  tone?: ToastTone;
  /** Names the state ("Link copied", "Post published", "Not sent"). */
  title: ReactNode;
  /** Description of the notification. */
  children: ReactNode;
  /** Milliseconds on screen; 0 keeps it until closed. Danger toasts stay by default. */
  duration?: number;
}

export interface ToastProps extends Omit<ToastData, 'id'> {
  onClose: () => void;
  closeLabel?: string;
  className?: string;
}

const exitMs = 200;

/**
 * Short message about something that just happened, in a corner of the screen: saved, copied,
 * published, failed. It slides in, pauses while hovered or focused (WCAG 2.2.1) and slides out.
 */
export function Toast({
  tone = 'success',
  title,
  children,
  duration = tone === 'danger' ? 0 : 5000,
  onClose,
  closeLabel = 'Close',
  className,
}: ToastProps) {
  const [leaving, setLeaving] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  const dismiss = useCallback(() => {
    setLeaving(true);
    window.setTimeout(onClose, exitMs);
  }, [onClose]);

  useEffect(() => {
    if (!duration) return;
    const node = root.current!;
    let timer = window.setTimeout(dismiss, duration);
    const pause = () => window.clearTimeout(timer);
    const resume = () => {
      window.clearTimeout(timer);
      if (node.matches(':hover') || node.contains(document.activeElement)) return;
      timer = window.setTimeout(dismiss, duration);
    };
    node.addEventListener('mouseenter', pause);
    node.addEventListener('focusin', pause);
    node.addEventListener('mouseleave', resume);
    node.addEventListener('focusout', resume);
    return () => {
      window.clearTimeout(timer);
      node.removeEventListener('mouseenter', pause);
      node.removeEventListener('focusin', pause);
      node.removeEventListener('mouseleave', resume);
      node.removeEventListener('focusout', resume);
    };
  }, [duration, dismiss]);

  return (
    <div
      className={cn('w-toast', `w-toast--${tone}`, className)}
      data-leaving={leaving || undefined}
      ref={root}
      role={tone === 'danger' ? 'alert' : undefined}
    >
      <div className="w-toast__text">
        <Text variant="label-md" className="w-toast__title">
          {title}
        </Text>
        <div className="w-toast__body">{children}</div>
      </div>
      <IconButton className="w-toast__close" icon="x" label={closeLabel} onClick={dismiss} />
    </div>
  );
}

export interface ToastRegionProps {
  toasts: ToastData[];
  onDismiss: (id: string) => void;
  /** Landmark name ("Notifications", "Notificaciones"). */
  label?: string;
  closeLabel?: string;
}

/** Fixed stack in the bottom right corner; render it once per app. Polite announcements. */
export function ToastRegion({
  toasts,
  onDismiss,
  label = 'Notifications',
  closeLabel,
}: ToastRegionProps) {
  return (
    <section aria-label={label} aria-live="polite" className="w-toast-region">
      {toasts.map(({ id, ...toast }) => (
        <Toast closeLabel={closeLabel} key={id} onClose={() => onDismiss(id)} {...toast} />
      ))}
    </section>
  );
}

/** Keeps the list of toasts: `show` adds one and returns its id, `dismiss` removes it. */
export function useToasts() {
  const [toasts, setToasts] = useState<ToastData[]>([]);
  const count = useRef(0);
  const show = useCallback((toast: Omit<ToastData, 'id'>) => {
    count.current += 1;
    const id = `toast-${count.current}`;
    setToasts((list) => [...list, { ...toast, id }]);
    return id;
  }, []);
  const dismiss = useCallback((id: string) => {
    setToasts((list) => list.filter((toast) => toast.id !== id));
  }, []);
  return { toasts, show, dismiss };
}
