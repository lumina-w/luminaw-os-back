import { act, render, screen, waitFor } from '@testing-library/react';
import { AuthProvider, useAuth } from '../../contexts/AuthContext';
import { LanguageProvider } from '../../contexts/LanguageContext';
import { clearOfflineData, markOnline, offlineUser, readOffline } from '../../lib/offline';
import { installFakeCaches, setNavigatorOnline } from '../../test/fakeCaches';
import type { AuthState } from '../../types/api';
import { ConnectionNotice } from './ConnectionNotice';

const needRefresh = { value: false };
const updateServiceWorker = vi.fn();
vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({
    needRefresh: [needRefresh.value, vi.fn()],
    offlineReady: [false, vi.fn()],
    updateServiceWorker,
  }),
}));

const SESSION: AuthState = {
  authenticated: true,
  mfa_verified: true,
  mfa_enrolled: true,
  user: {
    id: 7,
    username: 'ana',
    email: 'ana@luminaw.co',
    first_name: 'Ana',
    last_name: 'R',
    full_name: 'Ana R',
    initials: 'AR',
    role: 'owner',
    account_status: 'active',
    is_staff: false,
    is_superuser: false,
  } as AuthState['user'],
};

function json(body: unknown) {
  return new Response(JSON.stringify(body), {
    headers: { 'Content-Type': 'application/json' },
  });
}

function Probe() {
  const { auth, loading } = useAuth();
  if (loading) return <p>loading</p>;
  return <p>{auth.authenticated ? `signed in as ${auth.user?.username}` : 'signed out'}</p>;
}

function renderApp() {
  return render(
    <LanguageProvider>
      <AuthProvider>
        <ConnectionNotice />
        <Probe />
      </AuthProvider>
    </LanguageProvider>,
  );
}

describe('working offline', () => {
  beforeEach(async () => {
    installFakeCaches();
    window.localStorage.setItem('luminaw_os_lang', 'en');
    setNavigatorOnline(true);
    needRefresh.value = false;
    await clearOfflineData();
    markOnline();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('opens the saved session without a connection and says the data is saved', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(json(SESSION))),
    );
    const online = renderApp();
    await screen.findByText('signed in as ana');
    await waitFor(async () => expect(await readOffline('/api/v1/auth/me/')).not.toBeNull());
    online.unmount();

    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new TypeError('Failed to fetch'))),
    );
    renderApp();
    expect(await screen.findByText('signed in as ana')).toBeInTheDocument();
    expect(screen.getByText('You are offline')).toBeInTheDocument();
    expect(screen.getByText(/saved on this device on/)).toBeInTheDocument();
  });

  it('shows the sign-in when nothing was saved and the network is down', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new TypeError('Failed to fetch'))),
    );
    renderApp();
    expect(await screen.findByText('signed out')).toBeInTheDocument();
  });

  it('deletes the device copy when the server says the session ended', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(json(SESSION))),
    );
    const first = renderApp();
    await screen.findByText('signed in as ana');
    await waitFor(() => expect(offlineUser()).toBe('7'));
    first.unmount();

    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(json({ ...SESSION, authenticated: false, user: null }))),
    );
    renderApp();
    await screen.findByText('signed out');
    await waitFor(() => expect(offlineUser()).toBeNull());
  });

  it('signs out and deletes the device copy', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((path: string) =>
        Promise.resolve(
          path.endsWith('/csrf/')
            ? json({ csrfToken: 't' })
            : path.endsWith('/logout/')
              ? new Response(null, { status: 204 })
              : json(SESSION),
        ),
      ),
    );
    function SignOut() {
      const { logout } = useAuth();
      return (
        <button type="button" onClick={() => void logout()}>
          sign out
        </button>
      );
    }
    render(
      <LanguageProvider>
        <AuthProvider>
          <SignOut />
          <Probe />
        </AuthProvider>
      </LanguageProvider>,
    );
    await screen.findByText('signed in as ana');
    await waitFor(() => expect(offlineUser()).toBe('7'));

    act(() => screen.getByRole('button', { name: 'sign out' }).click());
    await screen.findByText('signed out');
    expect(offlineUser()).toBeNull();
    expect(await readOffline('/api/v1/auth/me/')).toBeNull();
  });

  it('offers to reload when a new version is ready', async () => {
    needRefresh.value = true;
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(json(SESSION))),
    );
    renderApp();
    expect(await screen.findByText('New version available')).toBeInTheDocument();
    screen.getByRole('button', { name: 'Reload' }).click();
    expect(updateServiceWorker).toHaveBeenCalledWith(true);
  });
});
