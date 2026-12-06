import { useCallback } from 'react';
import { useLanguage } from '../contexts/LanguageContext';
import { useOptionalToast } from '../contexts/ToastContext';
import { isQueued } from '../lib/api';

/**
 * Handles a write that was kept on the device instead of applied: it tells the person and returns
 * true, so the caller closes its form as after a save. Any other error returns false.
 */
export function useQueuedNotice(): (error: unknown) => boolean {
  const { t } = useLanguage();
  const toast = useOptionalToast();
  return useCallback(
    (error: unknown) => {
      if (!isQueued(error)) return false;
      toast?.notify('info', t.offline.queuedTitle, t.offline.requestQueued);
      return true;
    },
    [toast, t],
  );
}
