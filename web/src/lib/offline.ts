import { useSyncExternalStore } from 'react';
import type { AuthState } from '@/types/api';
import { loadOutboxFor } from '@/lib/outbox';

/**
 * Offline copy of what the signed-in person last read, so an installed app still opens
 * and shows data without a connection. Copies live in Cache Storage, one cache per user,
 * and are purged when the session ends or another person signs in on the device.
 */

export const SESSION_PATH = '/api/v1/auth/me/';

const CACHE_PREFIX = 'lumina-os-data:';
const USER_KEY = 'luminaw_os_offline_user';
const SAVED_AT_HEADER = 'x-lumina-saved-at';

// Never kept on the device: money, security findings, credential metadata, the audit
// trail, other sessions and the auth endpoints (the session snapshot is saved on its own).
const PRIVATE_PREFIXES = [
  '/api/v1/auth/',
  '/api/v1/finance/',
  '/api/v1/security/',
  '/api/v1/audit/',
  '/api/v1/platform/credentials/',
  '/api/v1/profile/sessions/',
  // Answers with the key of a new authenticator: a secret that must never stay on the device.
  '/api/v1/profile/authenticator/',
];

function storageAvailable(): boolean {
  return typeof caches !== 'undefined';
}

function readUser(): string | null {
  try {
    return window.localStorage.getItem(USER_KEY);
  } catch {
    return null;
  }
}

let currentUser: string | null = readUser();
loadOutboxFor(currentUser);

export function offlineUser(): string | null {
  return currentUser;
}

export function isStorable(path: string): boolean {
  return path.startsWith('/api/v1/') && !PRIVATE_PREFIXES.some((prefix) => path.startsWith(prefix));
}

async function dropCaches(keep: string | null): Promise<void> {
  if (!storageAvailable()) return;
  const names = await caches.keys();
  await Promise.all(
    names
      .filter((name) => name.startsWith(CACHE_PREFIX) && name !== keep)
      .map((name) => caches.delete(name)),
  );
}

/** Binds the offline copy to one person; anything another person left on the device is deleted. */
export async function setOfflineUser(userId: string): Promise<void> {
  if (currentUser === userId) return;
  currentUser = userId;
  window.localStorage.setItem(USER_KEY, userId);
  loadOutboxFor(userId);
  await dropCaches(CACHE_PREFIX + userId);
}

export async function clearOfflineData(): Promise<void> {
  currentUser = null;
  window.localStorage.removeItem(USER_KEY);
  setState({ online: state.online, savedAt: null });
  await dropCaches(null);
}

export async function saveOffline(path: string, data: unknown): Promise<void> {
  const user = currentUser;
  if (!user || !storageAvailable()) return;
  const cache = await caches.open(CACHE_PREFIX + user);
  await cache.put(
    new Request(new URL(path, window.location.origin)),
    new Response(JSON.stringify(data), {
      headers: { 'Content-Type': 'application/json', [SAVED_AT_HEADER]: String(Date.now()) },
    }),
  );
}

export async function readOffline<T>(path: string): Promise<{ data: T; savedAt: number } | null> {
  const user = currentUser;
  if (!user || !storageAvailable()) return null;
  const cache = await caches.open(CACHE_PREFIX + user);
  const response = await cache.match(new Request(new URL(path, window.location.origin)));
  if (!response) return null;
  return {
    data: (await response.json()) as T,
    savedAt: Number(response.headers.get(SAVED_AT_HEADER)) || Date.now(),
  };
}

/** Keeps the session of a verified person so the app can open without a connection. */
export async function rememberSession(auth: AuthState): Promise<void> {
  if (!auth.authenticated || !auth.mfa_verified || !auth.user) return;
  await setOfflineUser(String(auth.user.id));
  // A session read back from the device must not refresh its own saved time.
  if (state.online) await saveOffline(SESSION_PATH, auth);
}

export interface Connectivity {
  online: boolean;
  /** Oldest saved copy shown since the connection dropped, as epoch milliseconds. */
  savedAt: number | null;
}

let state: Connectivity = {
  online: typeof navigator === 'undefined' ? true : navigator.onLine,
  savedAt: null,
};
const listeners = new Set<() => void>();

function setState(next: Connectivity) {
  if (next.online === state.online && next.savedAt === state.savedAt) return;
  state = next;
  listeners.forEach((listener) => listener());
}

export function connectivity(): Connectivity {
  return state;
}

export function markOnline(): void {
  setState({ online: true, savedAt: null });
}

export function markOffline(savedAt?: number): void {
  const oldest =
    savedAt === undefined
      ? state.savedAt
      : state.savedAt === null
        ? savedAt
        : Math.min(state.savedAt, savedAt);
  setState({ online: false, savedAt: oldest });
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', markOnline);
  window.addEventListener('offline', () => markOffline());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useConnectivity(): Connectivity {
  return useSyncExternalStore(subscribe, connectivity, connectivity);
}

const messages = {
  read: 'You are offline and this page has not been saved on this device yet.',
  write: 'You are offline. Changes are available again when the connection returns.',
  queued: 'Saved on this device. It is sent when the connection returns.',
};

/** The API layer has no language of its own; the language provider hands it the current copy. */
export function setOfflineMessages(next: typeof messages): void {
  Object.assign(messages, next);
}

export function offlineMessages(): Readonly<typeof messages> {
  return messages;
}
