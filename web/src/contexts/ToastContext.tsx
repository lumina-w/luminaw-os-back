import { createContext, useCallback, useContext, useMemo, type ReactNode } from 'react';
import { ToastRegion, useToasts, type ToastTone } from '@lumina-w/w-ui';
import { useLanguage } from './LanguageContext';

interface ToastContextValue {
  /** The one way the app reports the outcome of a change: a toast in the top right corner. */
  notify: (tone: ToastTone, title: string, message?: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const { t } = useLanguage();
  const { toasts, show, dismiss } = useToasts();
  const notify = useCallback(
    (tone: ToastTone, title: string, message = '') => {
      show({ tone, title, children: message });
    },
    [show],
  );
  const value = useMemo(() => ({ notify }), [notify]);
  return (
    <ToastContext.Provider value={value}>
      {children}
      <ToastRegion
        toasts={toasts}
        onDismiss={dismiss}
        placement="top-end"
        label={t.common.notifications}
        closeLabel={t.common.close}
      />
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
}

/** For shared building blocks that also render outside the app shell, as in isolated tests. */
export function useOptionalToast(): ToastContextValue | null {
  return useContext(ToastContext);
}
