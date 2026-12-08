import {
  isStorable,
  markOffline,
  markOnline,
  offlineMessages,
  offlineUser,
  readOffline,
  saveOffline,
} from '@/lib/offline';
import {
  bodyObject,
  enqueue,
  isOnlineOnly,
  outboxReady,
  overlay,
  parsePath,
  pendingItems,
  postpone,
  realIdFor,
  reject,
  setSyncing,
  settle,
  type OutboxItem,
} from '@/lib/outbox';

export class ApiError extends Error {
  status: number;
  code?: string;
  payload?: unknown;

  constructor(message: string, status: number, code?: string, payload?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.payload = payload;
  }
}

let csrfTokenCache: string | null = null;

export function clearCsrfToken(): void {
  csrfTokenCache = null;
}

async function ensureCsrfToken(): Promise<string> {
  if (csrfTokenCache) return csrfTokenCache;
  const response = await fetch('/api/v1/auth/csrf/', {
    credentials: 'include',
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) {
    throw new ApiError('Unable to initialize CSRF token.', response.status);
  }
  const data = (await response.json()) as { csrfToken: string };
  csrfTokenCache = data.csrfToken;
  return csrfTokenCache;
}

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function offlineError(message: string): ApiError {
  return new ApiError(message, 0, 'offline', { detail: message });
}

function isNetworkFailure(error: unknown, signal?: AbortSignal | null): boolean {
  return error instanceof TypeError && !signal?.aborted;
}

/** The stored form of a body, or `null` when it cannot be kept on the device (a raw stream). */
function storableBody(body: RequestInit['body']): OutboxItem['body'] | null {
  if (body === undefined || body === null) return undefined;
  if (typeof body === 'string') return body;
  if (body instanceof FormData) {
    return {
      form: [...body.entries()].map(([name, value]) =>
        typeof value === 'string' ? [name, value] : [name, value, value.name],
      ),
    };
  }
  return null;
}

function requestBody(body: OutboxItem['body']): BodyInit | undefined {
  if (body === undefined || typeof body === 'string') return body;
  const form = new FormData();
  for (const [name, value, filename] of body.form) {
    if (typeof value === 'string') form.append(name, value);
    else form.append(name, value, filename);
  }
  return form;
}

/** A path whose temporary ids already have a real one on the server points at the real one. */
function resolvePath(path: string): string {
  return path.replace(/\/(-\d+)\//g, (whole, id: string) => {
    const real = realIdFor(Number(id));
    return real === undefined ? whole : `/${real}/`;
  });
}

type Row = Record<string, unknown>;

/**
 * Keeps a write on the device and answers as the server would once it applies it, so the screen
 * moves on: the created record with its temporary id, the edited record, or nothing for a delete.
 */
async function hold<T>(
  method: string,
  path: string,
  body: OutboxItem['body'],
  id: string,
): Promise<T> {
  const target = parsePath(path);
  const detailPath = target.id === null ? null : `${target.base}${target.id}/`;
  const saved = detailPath ? await readOffline<Row>(detailPath) : null;
  const baseVersion =
    target.action === null && method !== 'POST' && typeof saved?.data.updated_at === 'string'
      ? saved.data.updated_at
      : undefined;
  const creates = method === 'POST' && target.id === null;
  const item = enqueue({ id, method, path, body, baseVersion, creates });
  if (navigator.onLine) void syncOutbox().catch(() => {});

  if (creates) return { ...bodyObject(body), id: item.tempId, _pending: true } as T;
  if (method === 'DELETE' && target.action === null) return undefined as T;
  const current = detailPath ? overlay<Row>(detailPath, saved?.data ?? null) : null;
  return { ...(current ?? {}), _pending: true } as T;
}

function requestHeaders(options: RequestInit): Headers {
  const headers = new Headers(options.headers);
  headers.set('Accept', 'application/json');
  // FormData sets its own multipart boundary.
  if (
    options.body !== undefined &&
    !(options.body instanceof FormData) &&
    !headers.has('Content-Type')
  ) {
    headers.set('Content-Type', 'application/json');
  }
  return headers;
}

async function parseResponse(result: Response): Promise<unknown> {
  const text = await result.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return { detail: text };
  }
}

/** One round trip to the server, with the CSRF token. Network failures are thrown as they come. */
async function send(
  path: string,
  method: string,
  options: RequestInit,
  headers: Headers,
): Promise<unknown> {
  const mutating = MUTATING_METHODS.has(method);
  if (mutating) headers.set('X-CSRFToken', await ensureCsrfToken());
  let response = await fetch(path, { ...options, method, headers, credentials: 'include' });
  markOnline();
  if (response.status === 204) return undefined;

  let parsed = await parseResponse(response);
  let body = parsed as { detail?: string; code?: string } | null;
  let csrfRetry = false;
  // A precise CSRF rejection happens before the view runs, so retrying once
  // with the refreshed cookie/token cannot duplicate a successful mutation.
  if (response.status === 403 && mutating && body?.detail?.startsWith('CSRF Failed:')) {
    csrfTokenCache = null;
    headers.set('X-CSRFToken', await ensureCsrfToken());
    csrfRetry = true;
    response = await fetch(path, { ...options, method, headers, credentials: 'include' });
    if (response.status === 204) return undefined;
    parsed = await parseResponse(response);
    body = parsed as { detail?: string; code?: string } | null;
  }

  if (!response.ok) {
    const message =
      body?.detail ||
      (parsed && typeof parsed === 'object' ? Object.values(parsed).flat().join(' ') : '') ||
      `Request failed (${response.status})`;
    if (response.status === 403 && mutating && !csrfRetry) {
      csrfTokenCache = null;
    }
    throw new ApiError(message, response.status, body?.code, parsed);
  }
  return parsed;
}

/**
 * A write that only the server can take now, such as signing in: it never touches the queue or
 * the device copy, so what it sends (a password) cannot end up stored.
 */
export async function requestNow<T>(rawPath: string, options: RequestInit = {}): Promise<T> {
  const method = (options.method || 'GET').toUpperCase();
  if (!navigator.onLine) {
    markOffline();
    throw offlineError(offlineMessages().write);
  }
  try {
    return (await send(resolvePath(rawPath), method, options, requestHeaders(options))) as T;
  } catch (error) {
    if (!isNetworkFailure(error, options.signal)) throw error;
    markOffline();
    throw offlineError(offlineMessages().write);
  }
}

export async function apiRequest<T>(rawPath: string, options: RequestInit = {}): Promise<T> {
  const method = (options.method || 'GET').toUpperCase();
  const path = resolvePath(rawPath);
  const headers = requestHeaders(options);
  const mutating = MUTATING_METHODS.has(method);
  const stored = mutating ? storableBody(options.body) : undefined;
  const queueable = mutating && stored !== null && !isOnlineOnly(path) && offlineUser() !== null;
  const key = crypto.randomUUID();

  if (queueable) {
    await outboxReady();
    // Earlier changes still waiting go first, so this one waits behind them.
    if (!navigator.onLine || pendingItems().length > 0) {
      if (!navigator.onLine) markOffline();
      return hold<T>(method, path, stored ?? undefined, key);
    }
    headers.set('Idempotency-Key', key);
  } else if (mutating && !navigator.onLine) {
    markOffline();
    throw offlineError(offlineMessages().write);
  } else if (method === 'GET' && (parsePath(path).id ?? 0) < 0) {
    // A record created on this device that the server does not have yet.
    const local = overlay<T>(path, null);
    if (local !== null) return local;
    throw offlineError(offlineMessages().read);
  }

  let parsed: unknown;
  try {
    parsed = await send(path, method, options, headers);
  } catch (error) {
    if (!isNetworkFailure(error, options.signal)) throw error;
    markOffline();
    // The request may have reached the server: the same key makes the retry apply it once.
    if (queueable) return hold<T>(method, path, stored ?? undefined, key);
    if (mutating) throw offlineError(offlineMessages().write);
    const saved = await readOffline<T>(path);
    markOffline(saved?.savedAt);
    const shown = overlay<T>(path, saved?.data ?? null);
    if (shown !== null) return shown;
    throw offlineError(offlineMessages().read);
  }

  if (parsed === undefined) return undefined as T;
  if (method === 'GET') {
    if (isStorable(path)) void saveOffline(path, parsed).catch(() => {});
    return overlay(path, parsed as T) as T;
  }
  return parsed as T;
}

const MAX_SERVER_ATTEMPTS = 6;
// A request that never answers would hold the queue forever; the idempotency key makes the
// retry safe even if the server did apply it.
const SYNC_TIMEOUT_MS = 30_000;
const MAX_BACKOFF_MS = 10 * 60_000;
// The server accepts an action time up to 14 days back; older changes take the sync time.
const MAX_OCCURRED_AGE_MS = 13 * 24 * 60 * 60_000;

let syncing: Promise<void> | null = null;

function errorText(body: unknown, status: number): string {
  if (body && typeof body === 'object') {
    const payload = body as Record<string, unknown>;
    if (typeof payload.detail === 'string') return payload.detail;
    const first = Object.values(payload).flat()[0];
    if (typeof first === 'string') return first;
  }
  return `Request failed (${status})`;
}

/**
 * Sends the changes kept on this device, oldest first. It stops at the first one the network or
 * the server cannot take now and keeps it for the next try (server errors back off up to ten
 * minutes, six tries). A change the server refuses is set aside with its reason.
 */
export function syncOutbox(): Promise<void> {
  if (syncing) return syncing;
  setSyncing(true);
  syncing = sendPending().finally(() => {
    syncing = null;
    setSyncing(false);
  });
  return syncing;
}

async function sendPending(): Promise<void> {
  await outboxReady();
  while (pendingItems().length > 0) {
    const item = pendingItems()[0];
    if (!navigator.onLine) return;
    if (item.retryAt && item.retryAt > Date.now()) return;
    const send = async () => {
      const headers = new Headers({
        Accept: 'application/json',
        'Idempotency-Key': item.id,
        'X-CSRFToken': await ensureCsrfToken(),
      });
      if (typeof item.body === 'string') headers.set('Content-Type', 'application/json');
      if (Date.now() - Date.parse(item.occurredAt) < MAX_OCCURRED_AGE_MS) {
        headers.set('X-Occurred-At', item.occurredAt);
      }
      if (item.baseVersion) headers.set('X-Base-Version', item.baseVersion);
      return fetch(item.path, {
        method: item.method,
        headers,
        body: requestBody(item.body),
        credentials: 'include',
        signal: AbortSignal.timeout(SYNC_TIMEOUT_MS),
      });
    };
    let response: Response;
    try {
      response = await send();
      if (response.status === 403) {
        const text = await response.clone().text();
        if (text.includes('CSRF Failed')) {
          csrfTokenCache = null;
          response = await send();
        }
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'TimeoutError') return;
      if (error instanceof TypeError) {
        markOffline();
        return;
      }
      throw error;
    }
    markOnline();
    const text = await response.text();
    let body: unknown;
    try {
      body = text ? JSON.parse(text) : null;
    } catch {
      body = { detail: text };
    }
    if (response.ok) {
      const created = (body as { id?: unknown } | null)?.id;
      settle(item.id, typeof created === 'number' ? created : undefined);
      continue;
    }
    const detail = errorText(body, response.status);
    // Without a session the changes wait for the person to sign in again.
    if (response.status === 401 || /authentication credentials|not authenticated/i.test(detail)) {
      return;
    }
    if (response.status >= 500 || response.status === 429 || response.status === 408) {
      if (item.attempts + 1 >= MAX_SERVER_ATTEMPTS) {
        reject(item.id, response.status, detail);
        continue;
      }
      postpone(item.id, Date.now() + Math.min(5_000 * 2 ** item.attempts, MAX_BACKOFF_MS));
      return;
    }
    reject(item.id, response.status, detail);
  }
}
