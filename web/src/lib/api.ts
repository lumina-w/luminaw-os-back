import {
  isStorable,
  markOffline,
  markOnline,
  offlineMessages,
  readOffline,
  saveOffline,
} from './offline';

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
    markOffline();
    throw offlineError(offlineMessages().write);
  }

  let response: Response;
  try {
    if (mutating) headers.set('X-CSRFToken', await ensureCsrfToken());
    response = await fetch(path, { ...options, method, headers, credentials: 'include' });
  } catch (error) {
    if (!isNetworkFailure(error, options.signal)) throw error;
    if (mutating) {
      markOffline();
      throw offlineError(offlineMessages().write);
    }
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
