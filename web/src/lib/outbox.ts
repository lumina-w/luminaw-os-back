import { useSyncExternalStore } from 'react';

/**
 * Internal changes made without a connection, kept on the device and sent in order once it
 * returns. Only writes that touch nothing but Lúmina OS's own data qualify (tasks, client projects
 * and support); approvals, agents, integrations and anything sensitive still need a connection.
 * Each change carries an idempotency key, so the server applies it once however many times the
 * device retries, and the moment the person acted.
 */

export interface OutboxItem {
  /** Also the Idempotency-Key the server sees. */
  id: string;
  method: string;
  path: string;
  body?: string;
  occurredAt: string;
  /** `updated_at` of the record the person edited, when the device had it. */
  baseVersion?: string;
}

export interface FailedItem extends OutboxItem {
  status: number;
  error: string;
}

const PENDING_PREFIX = 'luminaw_os_outbox:';
const FAILED_PREFIX = 'luminaw_os_outbox_failed:';

const DETAIL = String.raw`\d+/`;
const RULES: [RegExp, RegExp][] = [
  [/^(POST)$/, /^\/api\/v1\/(tasks|objectives|schedules|triggers|projects)\/$/],
  [
    /^(PUT|PATCH|DELETE)$/,
    new RegExp(`^/api/v1/(tasks|objectives|schedules|triggers|projects)/${DETAIL}$`),
  ],
  [/^POST$/, new RegExp(`^/api/v1/tasks/${DETAIL}(start|block|complete|cancel)/$`)],
  [/^(POST)$/, /^\/api\/v1\/project-(members|deliverables|milestones|stories|sprints)\/$/],
  [
    /^(PUT|PATCH|DELETE)$/,
    new RegExp(`^/api/v1/project-(members|deliverables|milestones|stories|sprints)/${DETAIL}$`),
  ],
  [/^POST$/, new RegExp(`^/api/v1/project-stories/${DETAIL}move/$`)],
  [/^POST$/, new RegExp(`^/api/v1/project-sprints/${DETAIL}(start|review|close)/$`)],
  [/^(PUT|PATCH)$/, new RegExp(`^/api/v1/sprint-reports/${DETAIL}$`)],
  [/^POST$/, new RegExp(`^/api/v1/sprint-reports/${DETAIL}mark-sent/$`)],
  [/^POST$/, /^\/api\/v1\/support\/(tickets|onboardings|satisfaction)\/$/],
  [/^PATCH$/, new RegExp(`^/api/v1/support/(tickets|cancellations)/${DETAIL}$`)],
  [
    /^POST$/,
    new RegExp(
      `^/api/v1/support/tickets/${DETAIL}(messages|resolve|close|reopen|escalate|link-incident)/$`,
    ),
  ],
  [/^(PUT|PATCH|DELETE)$/, new RegExp(`^/api/v1/support/onboardings/${DETAIL}$`)],
  [/^POST$/, new RegExp(`^/api/v1/support/onboardings/${DETAIL}step/$`)],
  [/^DELETE$/, new RegExp(`^/api/v1/support/satisfaction/${DETAIL}$`)],
  [/^POST$/, new RegExp(`^/api/v1/support/cancellations/${DETAIL}close/$`)],
];

/** Whether a write can wait for the connection; anything else needs the server now. */
export function isQueueable(method: string, path: string, body: unknown): boolean {
  if (body !== undefined && typeof body !== 'string') return false;
  if (!RULES.some(([methods, pattern]) => methods.test(method) && pattern.test(path))) return false;
  // A task with an action runs an agent or an integration as soon as it exists.
  if (method === 'POST' && path === '/api/v1/tasks/' && typeof body === 'string') {
    try {
      return !(JSON.parse(body) as { action?: string }).action;
    } catch {
      return false;
    }
  }
  return true;
}

/** The record a write edits, read from its path: `/api/v1/tasks/12/complete/` is task 12. */
export function describe(item: Pick<OutboxItem, 'method' | 'path'>): {
  resource: string;
  id: number | null;
  action: string;
} {
  const [, resource = '', id, action] =
    item.path.match(/^\/api\/v1\/(?:support\/)?([a-z-]+)\/(?:(\d+)\/)?([a-z-]+\/)?$/) ?? [];
  return {
    resource,
    id: id ? Number(id) : null,
    action: action
      ? action.slice(0, -1)
      : item.method === 'POST'
        ? 'create'
        : item.method === 'DELETE'
          ? 'delete'
          : 'edit',
  };
}

let user: string | null = null;
let pending: OutboxItem[] = [];
let failed: FailedItem[] = [];
const listeners = new Set<() => void>();
let snapshot = { pending, failed };

function read<T>(key: string): T[] {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T[]) : [];
  } catch {
    return [];
  }
}

function persist() {
  if (!user) return;
  window.localStorage.setItem(PENDING_PREFIX + user, JSON.stringify(pending));
  window.localStorage.setItem(FAILED_PREFIX + user, JSON.stringify(failed));
  snapshot = { pending, failed };
  listeners.forEach((listener) => listener());
}

/**
 * Loads the person's own queue. A queue another person left on the device is deleted; the
 * person's own survives an expired session so nothing they did is lost before they sign in again.
 */
export function loadOutboxFor(userId: string | null): void {
  if (user === userId) return;
  user = userId;
  for (let index = window.localStorage.length - 1; index >= 0; index -= 1) {
    const key = window.localStorage.key(index) ?? '';
    const owner = key.startsWith(PENDING_PREFIX)
      ? key.slice(PENDING_PREFIX.length)
      : key.startsWith(FAILED_PREFIX)
        ? key.slice(FAILED_PREFIX.length)
        : null;
    if (owner !== null && userId !== null && owner !== userId) window.localStorage.removeItem(key);
  }
  pending = userId ? read<OutboxItem>(PENDING_PREFIX + userId) : [];
  failed = userId ? read<FailedItem>(FAILED_PREFIX + userId) : [];
  snapshot = { pending, failed };
  listeners.forEach((listener) => listener());
}

/** Signing out deletes what was waiting: the device should keep nothing of the person. */
export function clearOutbox(): void {
  if (user) {
    window.localStorage.removeItem(PENDING_PREFIX + user);
    window.localStorage.removeItem(FAILED_PREFIX + user);
  }
  pending = [];
  failed = [];
  snapshot = { pending, failed };
  listeners.forEach((listener) => listener());
}

export function outboxUser(): string | null {
  return user;
}

export function enqueue(item: Omit<OutboxItem, 'id' | 'occurredAt'>): OutboxItem {
  const queued: OutboxItem = {
    ...item,
    id: crypto.randomUUID(),
    occurredAt: new Date().toISOString(),
  };
  pending = [...pending, queued];
  persist();
  return queued;
}

export function pendingItems(): readonly OutboxItem[] {
  return pending;
}

export function settle(id: string): void {
  pending = pending.filter((item) => item.id !== id);
  persist();
}

export function reject(id: string, status: number, error: string): void {
  const item = pending.find((entry) => entry.id === id);
  if (!item) return;
  pending = pending.filter((entry) => entry.id !== id);
  failed = [...failed, { ...item, status, error }];
  persist();
}

export function discardFailed(id: string): void {
  failed = failed.filter((item) => item.id !== id);
  persist();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const current = () => snapshot;

export function useOutbox(): { pending: readonly OutboxItem[]; failed: readonly FailedItem[] } {
  return useSyncExternalStore(subscribe, current, current);
}
