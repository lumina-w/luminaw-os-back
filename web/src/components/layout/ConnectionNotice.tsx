import { Button, Notice } from '@lumina-w/w-ui';
import { useEffect } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { syncOutbox } from '../../lib/api';
import { useConnectivity } from '../../lib/offline';
import { describe, discardFailed, useOutbox } from '../../lib/outbox';
import { dateFormatter } from '../profile/useProfileData';

const RETRY_MS = 30_000;

/**
 * Tells the person when they read saved data without a connection, what is waiting to be sent,
 * what the server refused, and when a new version is ready. It also sends what is waiting.
 */
export function ConnectionNotice() {
  const { t, locale } = useLanguage();
  const { auth } = useAuth();
  const { online, savedAt } = useConnectivity();
  const { pending, failed } = useOutbox();
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW();
  const copy = t.offline;
  const waiting = pending.length > 0;

  useEffect(() => {
    if (!waiting) return;
    const send = () => void syncOutbox().catch(() => {});
    send();
    window.addEventListener('online', send);
    const timer = window.setInterval(send, RETRY_MS);
    return () => {
      window.removeEventListener('online', send);
      window.clearInterval(timer);
    };
  }, [waiting]);

  const dates = dateFormatter(locale, auth.user?.timezone);
  const notices = [];

  if (!online) {
    const saved =
      savedAt === null
        ? copy.nothingSaved
        : copy.savedAt.replace('{date}', dates.format(new Date(savedAt)));
    notices.push(
      <Notice key="offline" tone="warning" title={copy.title}>
        {saved} {copy.changesPaused}
      </Notice>,
    );
  }

  if (waiting) {
    notices.push(
      <Notice key="pending" tone="info" title={copy.queuedTitle}>
        {pending.length === 1
          ? copy.pendingOne
          : copy.pending.replace('{count}', String(pending.length))}
      </Notice>,
    );
  }

  if (failed.length > 0) {
    notices.push(
      <Notice key="failed" tone="danger" title={copy.failedTitle}>
        <div className="grid gap-(--w-space-2)">
          <span>{copy.failedBody}</span>
          <ul className="grid gap-(--w-space-2)">
            {failed.map((item) => {
              const { resource, id, action } = describe(item);
              const what = [
                copy.resources[resource] ?? resource,
                id === null ? null : `#${id}`,
                copy.actions[action] ?? action,
              ]
                .filter(Boolean)
                .join(' ');
              return (
                <li key={item.id} className="flex flex-wrap items-center gap-(--w-space-3)">
                  <span>
                    {what} ({dates.format(new Date(item.occurredAt))}): {item.error}
                  </span>
                  <Button
                    type="button"
                    variant="tertiary"
                    size="compact"
                    onClick={() => discardFailed(item.id)}
                  >
                    {copy.discard}
                  </Button>
                </li>
              );
            })}
          </ul>
        </div>
      </Notice>,
    );
  }

  if (online && needRefresh) {
    notices.push(
      <Notice key="update" tone="info" title={copy.updateTitle}>
        <div className="flex flex-wrap items-center gap-(--w-space-3)">
          <span>{copy.updateBody}</span>
          <Button
            type="button"
            variant="tertiary"
            size="compact"
            onClick={() => void updateServiceWorker(true)}
          >
            {copy.reload}
          </Button>
        </div>
      </Notice>,
    );
  }

  if (notices.length === 0) return null;
  return <div className="grid gap-(--w-space-3)">{notices}</div>;
}
