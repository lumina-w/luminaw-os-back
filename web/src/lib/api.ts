import {
  isStorable,
  markOffline,
  markOnline,
  offlineMessages,
  offlineUser,
  readOffline,
  saveOffline,
} from './offline';
import { enqueue, isQueueable, pendingItems, reject, settle } from './outbox';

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

/** True when a write was kept on the device to be sent later rather than applied now. */
export function isQueued(error: unknown): boolean {
  return error instanceof ApiError && error.code === 'queued';
}

/** A write that cannot reach the server: kept for later when it may wait, refused otherwise. */
async function holdOrRefuse(method: string, path: string, body: unknown): Promise<never> {
  markOffline();
  if (!offlineUser() || !isQueueable(method, path, body)) {
    throw offlineError(offlineMessages().write);
  }
  let baseVersion: string | undefined;
  if (method !== 'POST') {
    const saved = await readOffline<{ updated_at?: string }>(path);
    baseVersion = saved?.data.updated_at;
  }
  enqueue({ method, path, body: body as string | undefined, baseVersion });
  const message = offlineMessages().queued;
  throw new ApiError(message, 202, 'queued', { detail: message });
}

export async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const method = (options.method || 'GET').toUpperCase();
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

  let csrfRetry = false;
  const mutating = MUTATING_METHODS.has(method);
  if (mutating && !navigator.onLine) {
    return holdOrRefuse(method, path, options.body);
  }

  let response: Response;
  try {
    if (mutating) headers.set('X-CSRFToken', await ensureCsrfToken());
    response = await fetch(path, { ...options, method, headers, credentials: 'include' });
  } catch (error) {
    if (!isNetworkFailure(error, options.signal)) throw error;
    if (mutating) return holdOrRefuse(method, path, options.body);
    const saved = await readOffline<T>(path);
    markOffline(saved?.savedAt);
    if (saved) return saved.data;
    throw offlineError(offlineMessages().read);
  }
  markOnline();

  if (response.status === 204) {
    return undefined as T;
  }

  const parseResponse = async (result: Response): Promise<unknown> => {
    const text = await result.text();
    if (!text) return null;
    try {
      return JSON.parse(text);
    } catch {
      return { detail: text };
    }
  };

  let parsed = await parseResponse(response);
  let body = parsed as { detail?: string; code?: string } | null;
  // A precise CSRF rejection happens before the view runs, so retrying once
  // with the refreshed cookie/token cannot duplicate a successful mutation.
  if (
    response.status === 403 &&
    MUTATING_METHODS.has(method) &&
    body?.detail?.startsWith('CSRF Failed:')
  ) {
    csrfTokenCache = null;
    headers.set('X-CSRFToken', await ensureCsrfToken());
    csrfRetry = true;
    response = await fetch(path, { ...options, method, headers, credentials: 'include' });
    if (response.status === 204) return undefined as T;
    parsed = await parseResponse(response);
    body = parsed as { detail?: string; code?: string } | null;
  }

  if (!response.ok) {
    const message =
      body?.detail ||
      (parsed && typeof parsed === 'object' ? Object.values(parsed).flat().join(' ') : '') ||
      `Request failed (${response.status})`;
    if (response.status === 403 && MUTATING_METHODS.has(method) && !csrfRetry) {
      csrfTokenCache = null;
    }
    throw new ApiError(message, response.status, body?.code, parsed);
  }

  if (method === 'GET' && isStorable(path)) {
    void saveOffline(path, parsed).catch(() => {});
  }
  return parsed as T;
}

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
 * the server cannot take now, and keeps it for the next try; a change the server refuses is set
 * aside with its reason for the person to see.
 */
export function syncOutbox(): Promise<void> {
  if (syncing) return syncing;
  syncing = sendPending().finally(() => {
    syncing = null;
  });
  return syncing;
}

async function sendPending(): Promise<void> {
  for (const item of [...pendingItems()]) {
    if (!navigator.onLine) return;
    const send = async () => {
      const headers = new Headers({
        Accept: 'application/json',
        'Content-Type': 'application/json',
        'Idempotency-Key': item.id,
        'X-Occurred-At': item.occurredAt,
        'X-CSRFToken': await ensureCsrfToken(),
      });
      if (item.baseVersion) headers.set('X-Base-Version', item.baseVersion);
      return fetch(item.path, {
        method: item.method,
        headers,
        body: item.body,
        credentials: 'include',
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
      if (error instanceof TypeError) {
        markOffline();
        return;
      }
      throw error;
    }
    markOnline();
    if (response.ok) {
      settle(item.id);
      continue;
    }
    const text = await response.text();
    let body: unknown;
    try {
      body = text ? JSON.parse(text) : null;
    } catch {
      body = { detail: text };
    }
    const detail = errorText(body, response.status);
    // Without a session the change waits for the person to sign in again; a server error
    // is retried later. Anything else is the server's answer about this change.
    if (
      response.status === 401 ||
      response.status >= 500 ||
      /authentication|credentials/i.test(detail)
    ) {
      return;
    }
    reject(item.id, response.status, detail);
  }
}
