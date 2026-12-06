import { useSyncExternalStore } from 'react';

/**
 * Changes made without a connection, kept on this device and sent in order when it returns.
 * Every write can wait except the few that carry secrets or change how the person signs in:
 * those must reach the server at once and are never stored on the device.
 *
 * Each change keeps the idempotency key it was first tried with, so the server applies it once
 * however many times the device retries, and the time the person acted. Records created offline
 * get a negative temporary id until the server answers with the real one.
 */

export type FormEntry = [name: string, value: string | Blob, filename?: string];

export interface OutboxItem {
  /** Also the Idempotency-Key the server sees. */
  id: string;
  method: string;
  path: string;
  /** JSON text, or the entries of a multipart form (files included). */
  body?: string | { form: FormEntry[] };
  occurredAt: string;
  /** `updated_at` of the record the person edited, when the device had it. */
  baseVersion?: string;
  /** Temporary id given to the record this change creates. */
  tempId?: number;
  attempts: number;
  /** Epoch ms before which a server error is not retried. */
  retryAt?: number;
}

export interface FailedItem extends OutboxItem {
  status: number;
  error: string;
}

export interface SyncState {
  pending: readonly OutboxItem[];
  failed: readonly FailedItem[];
  syncing: boolean;
  /** Epoch ms of the last sync that left nothing pending. */
  syncedAt: number | null;
  /** Bumped after every change applied on the server, so screens read again. */
  revision: number;
}

const ONLINE_ONLY = [
  '/api/v1/auth/',
  '/api/v1/profile/password/',
  '/api/v1/profile/authenticator/',
  '/api/v1/platform/credentials/',
  '/api/v1/security/rotations/',
];

/** Whether a write must reach the server now: sign-in, passwords, MFA and secret values. */
export function isOnlineOnly(path: string): boolean {
  return ONLINE_ONLY.some((prefix) => path.startsWith(prefix));
}

/** The record a write touches, read from its path: `/api/v1/tasks/12/complete/` is task 12. */
export function describe(item: Pick<OutboxItem, 'method' | 'path'>): {
  resource: string;
  id: number | null;
  action: string;
} {
  const { base, id, action } = parsePath(item.path);
  const resource = base.replace(/\/$/, '').split('/').pop() ?? '';
  return {
    resource,
    id,
    action:
      action ?? (item.method === 'POST' ? 'create' : item.method === 'DELETE' ? 'delete' : 'edit'),
  };
}

/** `/api/v1/support/tickets/9/messages/?x=1` is base `/api/v1/support/tickets/`, id 9, `messages`. */
export function parsePath(path: string): {
  base: string;
  id: number | null;
  action: string | null;
} {
  const clean = path.split('?')[0];
  const match = clean.match(/^(.*?\/)(-?\d+)\/(?:([a-z][a-z-]*)\/)?$/);
  if (!match) return { base: clean, id: null, action: null };
  return { base: match[1], id: Number(match[2]), action: match[3] ?? null };
}

// ---------------------------------------------------------------------------------------------
// Storage: one IndexedDB record per person.

const DB_NAME = 'lumina-os-outbox';
const STORE = 'queues';

function openDb(): Promise<IDBDatabase> | null {
  if (typeof indexedDB === 'undefined') return null;
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function withStore<T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T | undefined> {
  const opening = openDb();
  if (!opening) return undefined;
  const db = await opening;
  try {
    return await new Promise<T>((resolve, reject) => {
      const request = run(db.transaction(STORE, mode).objectStore(STORE));
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  } finally {
    db.close();
  }
}

interface Saved {
  pending: OutboxItem[];
  failed: FailedItem[];
  nextTempId: number;
}

let user: string | null = null;
let state: SyncState = { pending: [], failed: [], syncing: false, syncedAt: null, revision: 0 };
let nextTempId = -1;
// Temporary id -> id the server gave, for screens still holding the temporary one.
const createdIds = new Map<number, number>();
let writing: Promise<unknown> = Promise.resolve();
let loading: Promise<void> = Promise.resolve();
const listeners = new Set<() => void>();

function emit(next: Partial<SyncState>) {
  state = { ...state, ...next };
  listeners.forEach((listener) => listener());
}

function persist() {
  const owner = user;
  if (!owner) return;
  const saved: Saved = {
    pending: [...state.pending],
    failed: [...state.failed],
    nextTempId,
  };
  writing = writing
    .then(() => withStore('readwrite', (store) => store.put(saved, owner)))
    .catch(() => {});
}

/**
 * Loads the person's own queue. Queues another person left on the device are deleted; the
 * person's own survives an ended session, so nothing they did is lost before they sign in again.
 */
export function loadOutboxFor(userId: string | null): Promise<void> {
  if (user === userId) return loading;
  user = userId;
  emit({ pending: [], failed: [], syncedAt: null });
  nextTempId = -1;
  loading = (async () => {
    if (userId === null) return;
    try {
      const keys = (await withStore('readonly', (store) => store.getAllKeys())) ?? [];
      await Promise.all(
        keys
          .filter((key) => key !== userId)
          .map((key) => withStore('readwrite', (store) => store.delete(key))),
      );
      const saved = await withStore<Saved | undefined>('readonly', (store) => store.get(userId));
      if (user !== userId || !saved) return;
      nextTempId = saved.nextTempId;
      emit({ pending: saved.pending, failed: saved.failed });
    } catch {
      // Without IndexedDB the queue lives in memory for this visit.
    }
  })();
  return loading;
}

/** Resolves once every change so far is written to the device. */
export function outboxSaved(): Promise<unknown> {
  return writing;
}

export function outboxReady(): Promise<void> {
  return loading;
}

/** Signing out deletes what was waiting: the device keeps nothing of the person. */
export function clearOutbox(): void {
  const owner = user;
  emit({ pending: [], failed: [], syncedAt: null });
  if (owner) {
    writing = writing
      .then(() => withStore('readwrite', (store) => store.delete(owner)))
      .catch(() => {});
  }
}

export function outboxUser(): string | null {
  return user;
}

export function enqueue(
  item: Omit<OutboxItem, 'occurredAt' | 'attempts' | 'tempId'> & { creates?: boolean },
): OutboxItem {
  const { creates, ...rest } = item;
  const queued: OutboxItem = {
    ...rest,
    occurredAt: new Date().toISOString(),
    attempts: 0,
    ...(creates && { tempId: nextTempId-- }),
  };
  emit({ pending: [...state.pending, queued] });
  persist();
  return queued;
}

export function pendingItems(): readonly OutboxItem[] {
  return state.pending;
}

/** The server applied the change. A record it created replaces its temporary id everywhere. */
export function settle(id: string, createdId?: number): void {
  const done = state.pending.find((item) => item.id === id);
  let pending = state.pending.filter((item) => item.id !== id);
  if (done?.tempId !== undefined && createdId !== undefined) {
    createdIds.set(done.tempId, createdId);
    pending = pending.map((item) => replaceId(item, done.tempId as number, createdId));
  }
  emit({ pending, revision: state.revision + 1 });
  persist();
}

export function realIdFor(tempId: number): number | undefined {
  return createdIds.get(tempId);
}

export function postpone(id: string, retryAt: number): void {
  emit({
    pending: state.pending.map((item) =>
      item.id === id ? { ...item, attempts: item.attempts + 1, retryAt } : item,
    ),
  });
  persist();
}

export function reject(id: string, status: number, error: string): void {
  const item = state.pending.find((entry) => entry.id === id);
  if (!item) return;
  // What depended on a record that was never created cannot be applied either.
  const orphans =
    item.tempId === undefined
      ? []
      : state.pending.filter((entry) => entry.id !== id && mentions(entry, item.tempId as number));
  const dropped = new Set([id, ...orphans.map((entry) => entry.id)]);
  emit({
    pending: state.pending.filter((entry) => !dropped.has(entry.id)),
    failed: [
      ...state.failed,
      { ...item, status, error },
      ...orphans.map((entry) => ({ ...entry, status, error })),
    ],
    revision: state.revision + 1,
  });
  persist();
}

export function discardFailed(id?: string): void {
  emit({ failed: id ? state.failed.filter((item) => item.id !== id) : [] });
  persist();
}

export function setSyncing(syncing: boolean): void {
  emit({
    syncing,
    ...(!syncing && state.pending.length === 0 && { syncedAt: Date.now() }),
  });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const current = () => state;

export function useSyncState(): SyncState {
  return useSyncExternalStore(subscribe, current, current);
}

// ---------------------------------------------------------------------------------------------
// Temporary ids.

function replaceInValue(value: unknown, from: number, to: number): unknown {
  if (value === from) return to;
  if (Array.isArray(value)) return value.map((entry) => replaceInValue(entry, from, to));
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, entry]) => [key, replaceInValue(entry, from, to)]),
    );
  }
  return value;
}

function replaceId(item: OutboxItem, from: number, to: number): OutboxItem {
  const path = item.path.replace(`/${from}/`, `/${to}/`);
  let body = item.body;
  if (typeof body === 'string') {
    try {
      body = JSON.stringify(replaceInValue(JSON.parse(body), from, to));
    } catch {
      // Not JSON: nothing to replace.
    }
  } else if (body) {
    body = {
      form: body.form.map(([name, value, filename]) =>
        value === String(from) ? [name, String(to), filename] : [name, value, filename],
      ),
    };
  }
  return { ...item, path, body };
}

function mentions(item: OutboxItem, tempId: number): boolean {
  return JSON.stringify(replaceId(item, tempId, 0)) !== JSON.stringify(item);
}

// ---------------------------------------------------------------------------------------------
// What screens see: the server's copy with the changes still waiting applied on top.

type Row = Record<string, unknown> & { id?: unknown };

export function bodyObject(body: OutboxItem['body']): Row {
  if (typeof body === 'string') {
    try {
      const parsed: unknown = JSON.parse(body);
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as Row) : {};
    } catch {
      return {};
    }
  }
  if (body) {
    return Object.fromEntries(
      body.form
        .filter(([, value]) => typeof value === 'string')
        .map(([name, value]) => [name, value]),
    );
  }
  return {};
}

function applyToRow(row: Row, item: OutboxItem): Row | null {
  const { id, action } = parsePath(item.path);
  if (id === null || row.id !== id) return row;
  if (item.method === 'DELETE') return action ? { ...row, _pending: true } : null;
  if (action) return { ...row, _pending: true };
  return { ...row, ...bodyObject(item.body), _pending: true };
}

function applyToList(rows: Row[], base: string, items: readonly OutboxItem[]): Row[] {
  let next = rows;
  for (const item of items) {
    const target = parsePath(item.path);
    if (target.base !== base) continue;
    if (item.method === 'POST' && target.id === null && item.tempId !== undefined) {
      next = [...next, { ...bodyObject(item.body), id: item.tempId, _pending: true }];
    } else {
      next = next.flatMap((row) => {
        const applied = applyToRow(row, item);
        return applied ? [applied] : [];
      });
    }
  }
  return next;
}

/** Shows a read with the person's waiting changes applied, so the screen matches what they did. */
export function overlay<T>(path: string, data: T | null): T | null {
  const items = state.pending;
  if (items.length === 0) return data;
  const { base, id, action } = parsePath(path);

  if (id !== null && action === null) {
    let row: Row | null = (data as Row | null) ?? null;
    for (const item of items) {
      const target = parsePath(item.path);
      if (target.base !== base) continue;
      if (item.method === 'POST' && target.id === null && item.tempId === id) {
        row = { ...bodyObject(item.body), id, _pending: true };
      } else if (row) {
        row = applyToRow(row, item);
      }
    }
    return row as T | null;
  }

  if (Array.isArray(data)) return applyToList(data as Row[], base, items) as T;
  if (data && typeof data === 'object' && Array.isArray((data as { results?: unknown }).results)) {
    const page = data as unknown as { results: Row[] };
    return { ...page, results: applyToList(page.results, base, items) } as T;
  }
  return data;
}

/** Whether a record or answer stands for a change not yet applied on the server. */
export function isPending(value: unknown): boolean {
  return Boolean(value && typeof value === 'object' && (value as Row)._pending);
}
