import {
  Button,
  Dialog,
  Icon,
  IconButton,
  List,
  Text,
  Tooltip,
  type IconName,
} from '@lumina-w/w-ui';
import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { useToast } from '../../contexts/ToastContext';
import { syncOutbox } from '../../lib/api';
import { useConnectivity } from '../../lib/offline';
import { describe, discardFailed, useSyncState, type OutboxItem } from '../../lib/outbox';
import { dateFormatter } from '../profile/useProfileData';

const RETRY_MS = 30_000;

const STATES: { key: 'synced' | 'syncing' | 'pending' | 'offline' | 'failed'; icon: IconName }[] = [
  { key: 'synced', icon: 'cloud-check' },
  { key: 'syncing', icon: 'arrows-clockwise' },
  { key: 'pending', icon: 'cloud-arrow-up' },
  { key: 'offline', icon: 'cloud-slash' },
  { key: 'failed', icon: 'cloud-warning' },
];

/**
 * Sync indicator for the navbar: synced, changes waiting, sending, offline or refused. It sends
 * what waits when the connection returns and every 30 seconds, and opens the detail on click.
 */
export function SyncStatus() {
  const { t, locale } = useLanguage();
  const { auth } = useAuth();
  const { notify } = useToast();
  const { online } = useConnectivity();
  const { pending, failed, syncing, syncedAt } = useSyncState();
  const [open, setOpen] = useState(false);
  const copy = t.offline;
  const waiting = pending.length > 0;
  const count = (template: string, one: string, n: number) =>
    n === 1 ? one : template.replace('{count}', String(n));
  const seen = useRef(pending.length);
  const told = useRef(false);
  const wasOnline = useRef(online);
  const run = useRef<{ pending: number; failed: number } | null>(null);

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

  // The first change kept on the device while offline is confirmed once, not every change.
  useEffect(() => {
    if (online) told.current = false;
    else if (pending.length > seen.current && !told.current) {
      notify('info', copy.queuedTitle, copy.requestQueued);
      told.current = true;
    }
    seen.current = pending.length;
  }, [pending.length, online, notify, copy]);

  // Back online with changes waiting: say they are on their way.
  useEffect(() => {
    if (online && !wasOnline.current && pending.length > 0) {
      notify('info', copy.toast.back, copy.toast.backBody);
    }
    wasOnline.current = online;
    // Only the change of connection matters here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [online]);

  // The outcome of each sync: what was applied, what the server refused, what will be retried.
  useEffect(() => {
    if (syncing) {
      run.current = { pending: pending.length, failed: failed.length };
      return;
    }
    const start = run.current;
    if (!start) return;
    run.current = null;
    const refused = failed.length - start.failed;
    const applied = start.pending - pending.length - refused;
    if (refused > 0) {
      notify(
        'danger',
        count(copy.status.failed, copy.status.failedOne, refused),
        copy.toast.refusedBody,
      );
    }
    if (applied > 0) {
      notify(
        'success',
        count(copy.toast.synced, copy.toast.syncedOne, applied),
        pending.length > 0 ? copy.toast.syncedPartial : copy.toast.syncedBody,
      );
    }
    if (pending.length > 0 && navigator.onLine && pending[0].retryAt) {
      notify('warning', copy.toast.retryTitle, copy.toast.retryBody);
    }
    // Runs once per sync, when it ends.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [syncing]);

  let icon: IconName;
  let label: string;
  let badge: number | undefined;
  if (failed.length > 0) {
    icon = 'cloud-warning';
    label = count(copy.status.failed, copy.status.failedOne, failed.length);
    badge = failed.length;
  } else if (!online) {
    icon = 'cloud-slash';
    label = waiting
      ? count(copy.status.offlinePending, copy.status.offlinePendingOne, pending.length)
      : copy.status.offline;
    badge = waiting ? pending.length : undefined;
  } else if (syncing) {
    icon = 'arrows-clockwise';
    label = copy.status.syncing;
  } else if (waiting) {
    icon = 'cloud-arrow-up';
    label = count(copy.status.pending, copy.status.pendingOne, pending.length);
    badge = pending.length;
  } else {
    icon = 'cloud-check';
    label = copy.status.synced;
  }

  const dates = dateFormatter(locale, auth.user?.timezone);
  const stateName = {
    synced: copy.status.synced,
    syncing: copy.status.syncing,
    pending: copy.status.pendingName,
    offline: copy.status.offline,
    failed: copy.status.failedName,
  };
  const what = (item: OutboxItem) => {
    const { resource, id, action } = describe(item);
    return [
      copy.resources[resource] ?? resource,
      id === null || id < 0 ? null : `#${id}`,
      copy.actions[action] ?? action,
    ]
      .filter(Boolean)
      .join(' ');
  };

  return (
    <>
      <Tooltip content={label} kind="label" placement="bottom">
        <IconButton
          icon={icon}
          label={label}
          count={badge}
          loading={online && syncing}
          onClick={() => setOpen(true)}
        />
      </Tooltip>
      <Dialog
        className="m-auto"
        open={open}
        onClose={() => setOpen(false)}
        title={
          <Text as="span" variant="heading-sm">
            {copy.status.title}
          </Text>
        }
      >
        <div className="mt-(--w-space-4) grid gap-(--w-space-4)">
          <Text>
            {label}
            {syncedAt !== null && !waiting && failed.length === 0
              ? ` · ${copy.status.lastSync.replace('{date}', dates.format(new Date(syncedAt)))}`
              : ''}
          </Text>

          {waiting && (
            <List marker="dash">
              {pending.map((item) => (
                <li key={item.id}>
                  {what(item)} · {dates.format(new Date(item.occurredAt))}
                </li>
              ))}
            </List>
          )}

          {failed.length > 0 && (
            <div className="grid gap-(--w-space-2)">
              <Text as="strong" variant="heading-xs" tone="danger">
                {copy.failedTitle}
              </Text>
              <Text variant="body-sm" tone="secondary">
                {copy.failedBody}
              </Text>
              <List marker="dash">
                {failed.map((item) => (
                  <li key={item.id} className="flex flex-wrap items-center gap-(--w-space-3)">
                    <span>
                      {what(item)} ({dates.format(new Date(item.occurredAt))}): {item.error}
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
                ))}
              </List>
            </div>
          )}

          <div className="grid gap-(--w-space-2)">
            <Text as="strong" variant="heading-xs">
              {copy.status.statesTitle}
            </Text>
            <List marker="dot" aria-label={copy.status.statesTitle}>
              {STATES.map(({ key, icon: stateIcon }) => (
                <li key={key}>
                  <span className="inline-flex items-center gap-(--w-space-2) align-middle">
                    <Icon name={stateIcon} />
                    <strong>{stateName[key]}</strong>
                  </span>
                  : {copy.status.states[key]}
                </li>
              ))}
            </List>
          </div>

          <div className="grid gap-(--w-space-2)">
            <Text as="strong" variant="heading-xs">
              {copy.status.whenTitle}
            </Text>
            <List marker="check">
              {copy.status.when.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </List>
          </div>

          <div>
            <Button
              type="button"
              size="compact"
              icon="arrows-clockwise"
              loading={online && syncing}
              loadingLabel={copy.status.syncing}
              disabled={!online || !waiting}
              disabledReason={!online ? copy.disabledReason : copy.status.nothingToSync}
              onClick={() => void syncOutbox().catch(() => {})}
            >
              {copy.status.syncNow}
            </Button>
          </div>
        </div>
      </Dialog>
    </>
  );
}
