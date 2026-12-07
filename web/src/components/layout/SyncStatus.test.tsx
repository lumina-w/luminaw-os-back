import 'fake-indexeddb/auto';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LanguageProvider } from '../../contexts/LanguageContext';
import { ToastProvider } from '../../contexts/ToastContext';
import { apiRequest, clearCsrfToken } from '../../lib/api';
import { clearOfflineData, markOffline, markOnline, setOfflineUser } from '../../lib/offline';
import { clearOutbox, outboxReady } from '../../lib/outbox';
import { installFakeCaches, setNavigatorOnline } from '../../test/fakeCaches';
import { SyncStatus } from './SyncStatus';

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

// The session itself is covered elsewhere; the indicator only reads the time zone from it.
vi.mock('../../contexts/AuthContext', () => ({ useAuth: () => ({ auth: { user: null } }) }));

function renderStatus() {
  return render(
    <LanguageProvider>
      <ToastProvider>
        <SyncStatus />
      </ToastProvider>
    </LanguageProvider>,
  );
}

describe('sync indicator', () => {
  beforeEach(async () => {
    installFakeCaches();
    window.localStorage.setItem('luminaw_os_lang', 'en');
    setNavigatorOnline(true);
    clearOutbox();
    clearCsrfToken();
    await clearOfflineData();
    markOnline();
    await setOfflineUser('7');
    await outboxReady();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  async function keepOffline(path: string) {
    setNavigatorOnline(false);
    markOffline();
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new TypeError('Failed to fetch'))),
    );
    await act(() => apiRequest(path, { method: 'POST', body: '{}' }));
  }

  it('says everything is synced when nothing waits', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(json({ authenticated: false }))),
    );
    renderStatus();
    expect(await screen.findByRole('button', { name: 'Synced' })).toBeInTheDocument();
  });

  it('explains every state and when it syncs in the detail', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(json({ authenticated: false }))),
    );
    renderStatus();
    await userEvent.click(await screen.findByRole('button', { name: 'Synced' }));
    const states = await screen.findByRole('list', { name: 'States' });
    expect(states.querySelectorAll('li')).toHaveLength(5);
    expect(screen.getByText('Waiting to sync')).toBeInTheDocument();
    expect(screen.getByText('Every 30 seconds while a change waits.')).toBeInTheDocument();
  });

  it('counts what waits offline and confirms the first kept change once', async () => {
    renderStatus();
    await keepOffline('/api/v1/tasks/5/start/');
    await keepOffline('/api/v1/tasks/6/start/');

    expect(
      await screen.findByRole('button', { name: /^Offline · 2 changes waiting/ }),
    ).toBeInTheDocument();
    expect(screen.getAllByText('Saved on this device')).toHaveLength(1);
  });

  it('reports what synced and what the server refused, and lists the refusal', async () => {
    renderStatus();
    await keepOffline('/api/v1/tasks/5/start/');
    await keepOffline('/api/v1/tasks/6/start/');

    vi.stubGlobal(
      'fetch',
      vi.fn((path: string) => {
        if (path.endsWith('/csrf/')) return Promise.resolve(json({ csrfToken: 't' }));
        if (path === '/api/v1/tasks/6/start/') {
          return Promise.resolve(json({ detail: 'This task is already done.' }, 409));
        }
        return Promise.resolve(json({ id: 5 }));
      }),
    );
    setNavigatorOnline(true);
    act(() => {
      markOnline();
      window.dispatchEvent(new Event('online'));
    });

    expect(await screen.findByText('1 change synced')).toBeInTheDocument();
    const refused = await screen.findByRole('button', { name: /^1 change was not applied/ });
    expect(screen.getAllByText('1 change was not applied').length).toBeGreaterThan(0);

    await userEvent.click(refused);
    await waitFor(() =>
      expect(screen.getByText(/Task #6 start .*This task is already done\./)).toBeInTheDocument(),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Discard' }));
    expect(await screen.findByRole('button', { name: 'Synced' })).toBeInTheDocument();
  });
});
