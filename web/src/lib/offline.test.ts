import { installFakeCaches, setNavigatorOnline } from '@/test/fakeCaches';
import { ApiError, apiRequest } from '@/lib/api';
import {
  clearOfflineData,
  connectivity,
  markOnline,
  offlineUser,
  readOffline,
  setOfflineUser,
} from '@/lib/offline';

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const networkDown = () => Promise.reject(new TypeError('Failed to fetch'));

describe('offline data', () => {
  let stores: Map<string, Map<string, Response>>;

  beforeEach(async () => {
    stores = installFakeCaches();
    setNavigatorOnline(true);
    await clearOfflineData();
    markOnline();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('answers a read from the saved copy when the network is down', async () => {
    await setOfflineUser('7');
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(json([{ id: 1, name: 'Mi Kairo' }]))),
    );
    await apiRequest('/api/v1/products/');
    await vi.waitFor(async () => expect(await readOffline('/api/v1/products/')).not.toBeNull());

    vi.stubGlobal('fetch', vi.fn(networkDown));
    await expect(apiRequest('/api/v1/products/')).resolves.toEqual([{ id: 1, name: 'Mi Kairo' }]);
    expect(connectivity().online).toBe(false);
    expect(connectivity().savedAt).toEqual(expect.any(Number));
  });

  it('never keeps finance, security, audit or credentials on the device', async () => {
    await setOfflineUser('7');
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(json({ total: 10 }))),
    );
    for (const path of [
      '/api/v1/finance/overview/',
      '/api/v1/security/overview/',
      '/api/v1/audit/?limit=200',
      '/api/v1/platform/credentials/',
      '/api/v1/profile/sessions/',
      '/api/v1/auth/csrf/',
    ]) {
      await apiRequest(path);
      expect(await readOffline(path)).toBeNull();
    }

    vi.stubGlobal('fetch', vi.fn(networkDown));
    await expect(apiRequest('/api/v1/finance/overview/')).rejects.toMatchObject({
      status: 0,
      code: 'offline',
    });
  });

  it('saves nothing before a person is bound to the device', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(json([]))),
    );
    await apiRequest('/api/v1/products/');
    expect(offlineUser()).toBeNull();
    expect(stores.size).toBe(0);
  });

  it('refuses a change offline without reaching the network', async () => {
    setNavigatorOnline(false);
    const fetchMock = vi.fn(() => Promise.resolve(json({})));
    vi.stubGlobal('fetch', fetchMock);

    const failure = apiRequest('/api/v1/tasks/1/complete/', { method: 'POST', body: '{}' });
    await expect(failure).rejects.toBeInstanceOf(ApiError);
    await expect(failure).rejects.toMatchObject({ code: 'offline' });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(connectivity().online).toBe(false);
  });

  it('reports a change that loses the connection as offline', async () => {
    vi.stubGlobal('fetch', vi.fn(networkDown));
    await expect(
      apiRequest('/api/v1/tasks/1/complete/', { method: 'POST', body: '{}' }),
    ).rejects.toMatchObject({ code: 'offline' });
  });

  it('deletes what another person left when someone else signs in', async () => {
    await setOfflineUser('7');
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(json([{ id: 1 }]))),
    );
    await apiRequest('/api/v1/products/');
    await vi.waitFor(() => expect(stores.has('lumina-os-data:7')).toBe(true));

    await setOfflineUser('8');
    expect(stores.has('lumina-os-data:7')).toBe(false);
    expect(await readOffline('/api/v1/products/')).toBeNull();
  });

  it('forgets everything on clear', async () => {
    await setOfflineUser('7');
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(json([{ id: 1 }]))),
    );
    await apiRequest('/api/v1/products/');
    await vi.waitFor(() => expect(stores.size).toBe(1));

    await clearOfflineData();
    expect(stores.size).toBe(0);
    expect(offlineUser()).toBeNull();
    expect(window.localStorage.getItem('luminaw_os_offline_user')).toBeNull();
  });
});
