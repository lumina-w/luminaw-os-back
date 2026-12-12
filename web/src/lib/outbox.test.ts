import 'fake-indexeddb/auto';
import { installFakeCaches, setNavigatorOnline } from '@/test/fakeCaches';
import { apiRequest, clearCsrfToken, requestNow, syncOutbox } from '@/lib/api';
import {
  clearOfflineData,
  isStorable,
  markOnline,
  saveOffline,
  setOfflineUser,
} from '@/lib/offline';
import {
  clearOutbox,
  describe as describeItem,
  isOnlineOnly,
  isPending,
  loadOutboxFor,
  outboxReady,
  outboxSaved,
  pendingItems,
  useSyncState,
} from '@/lib/outbox';
import { renderHook } from '@testing-library/react';

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

type Sent = { method: string; path: string; headers: Headers; body?: BodyInit | null };

/** A server that answers each write with `answer` and records what it received. */
function server(answer: (request: Sent) => Response | Promise<Response>) {
  const sent: Sent[] = [];
  const fetchMock = vi.fn(async (path: string, init: RequestInit = {}) => {
    if (path.endsWith('/csrf/')) return json({ csrfToken: 'token-1' });
    const request = {
      method: init.method ?? 'GET',
      path,
      headers: new Headers(init.headers),
      body: init.body,
    };
    sent.push(request);
    return answer(request);
  });
  vi.stubGlobal('fetch', fetchMock);
  return sent;
}

function offline() {
  setNavigatorOnline(false);
  const fetchMock = vi.fn(() => Promise.reject(new TypeError('Failed to fetch')));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

describe('what never waits for the connection', () => {
  it.each([
    '/api/v1/auth/login/',
    '/api/v1/profile/password/',
    '/api/v1/profile/authenticator/',
    '/api/v1/platform/credentials/4/',
    '/api/v1/security/rotations/',
  ])('%s', (path) => {
    expect(isOnlineOnly(path)).toBe(true);
  });

  it.each([
    '/api/v1/tasks/12/complete/',
    '/api/v1/approvals/3/approve/',
    '/api/v1/finance/expenses/',
    '/api/v1/profile/',
    '/api/v1/agents/1/pause/',
  ])('lets %s wait', (path) => {
    expect(isOnlineOnly(path)).toBe(false);
  });

  it.each([
    '/api/v1/auth/me/',
    '/api/v1/profile/authenticator/',
    '/api/v1/platform/credentials/',
    '/api/v1/finance/invoices/',
  ])('never keeps the answer of %s on the device', (path) => {
    expect(isStorable(path)).toBe(false);
  });

  it('names the record and the action of a change', () => {
    expect(describeItem({ method: 'POST', path: '/api/v1/tasks/12/complete/' })).toEqual({
      resource: 'tasks',
      id: 12,
      action: 'complete',
    });
    expect(describeItem({ method: 'PATCH', path: '/api/v1/support/tickets/9/' })).toEqual({
      resource: 'tickets',
      id: 9,
      action: 'edit',
    });
    expect(describeItem({ method: 'POST', path: '/api/v1/project-stories/' })).toEqual({
      resource: 'project-stories',
      id: null,
      action: 'create',
    });
  });
});

describe('working offline', () => {
  beforeEach(async () => {
    installFakeCaches();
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

  it('keeps an edit and shows it at once, with the version it was made against', async () => {
    await saveOffline('/api/v1/tasks/12/', {
      id: 12,
      title: 'Old',
      updated_at: '2026-12-06T10:00:00.123456Z',
    });
    await saveOffline('/api/v1/tasks/?status=open', [{ id: 12, title: 'Old' }]);
    const network = offline();

    const answer = await apiRequest<{ title: string }>('/api/v1/tasks/12/', {
      method: 'PATCH',
      body: '{"title":"New"}',
    });

    expect(network).not.toHaveBeenCalled();
    expect(answer).toMatchObject({ id: 12, title: 'New' });
    expect(isPending(answer)).toBe(true);
    expect(pendingItems()).toEqual([
      expect.objectContaining({
        method: 'PATCH',
        path: '/api/v1/tasks/12/',
        baseVersion: '2026-12-06T10:00:00.123456Z',
      }),
    ]);
    const list = await apiRequest<{ id: number; title: string }[]>('/api/v1/tasks/?status=open');
    expect(list).toEqual([expect.objectContaining({ id: 12, title: 'New', _pending: true })]);
  });

  it('creates a record with a temporary id that lists and its own page show', async () => {
    await saveOffline('/api/v1/support/tickets/', { count: 0, results: [] });
    offline();

    const created = await apiRequest<{ id: number }>('/api/v1/support/tickets/', {
      method: 'POST',
      body: '{"subject":"No carga"}',
    });

    expect(created.id).toBeLessThan(0);
    const page = await apiRequest<{ results: { id: number; subject: string }[] }>(
      '/api/v1/support/tickets/',
    );
    expect(page.results).toEqual([
      expect.objectContaining({ id: created.id, subject: 'No carga' }),
    ]);
    const detail = await apiRequest<{ subject: string }>(`/api/v1/support/tickets/${created.id}/`);
    expect(detail.subject).toBe('No carga');
  });

  it('removes a deleted record from what the screen shows', async () => {
    await saveOffline('/api/v1/schedules/', [{ id: 1 }, { id: 2 }]);
    offline();
    await apiRequest('/api/v1/schedules/1/', { method: 'DELETE' });
    expect(await apiRequest('/api/v1/schedules/')).toEqual([{ id: 2 }]);
  });

  it('still refuses what must reach the server now', async () => {
    offline();
    await expect(
      apiRequest('/api/v1/profile/password/', { method: 'POST', body: '{}' }),
    ).rejects.toMatchObject({ code: 'offline' });
    expect(pendingItems()).toHaveLength(0);
  });

  it('signs in only against the server, never keeping the password', async () => {
    offline();
    await expect(
      requestNow('/api/v1/auth/login/', { method: 'POST', body: '{"password":"secret"}' }),
    ).rejects.toMatchObject({ code: 'offline' });
    setNavigatorOnline(true);
    server(() => Promise.reject(new TypeError('Failed to fetch')));
    await expect(
      requestNow('/api/v1/auth/login/', { method: 'POST', body: '{"password":"secret"}' }),
    ).rejects.toMatchObject({ code: 'offline' });
    expect(pendingItems()).toHaveLength(0);
  });

  it('keeps a write whose request dropped, with the key it was first sent with', async () => {
    const sent = server(() => Promise.reject(new TypeError('Failed to fetch')));
    await apiRequest('/api/v1/tasks/5/start/', { method: 'POST', body: '{}' });
    expect(pendingItems()).toHaveLength(1);
    expect(pendingItems()[0].id).toBe(sent[0].headers.get('Idempotency-Key'));
  });

  it('puts a new write behind the ones still waiting, even online', async () => {
    offline();
    await apiRequest('/api/v1/tasks/5/start/', { method: 'POST', body: '{}' });
    setNavigatorOnline(true);
    let answer: (response: Response) => void = () => {};
    const held = new Promise<Response>((resolve) => (answer = resolve));
    const sent = server((request) => (request.path === '/api/v1/tasks/5/start/' ? held : json({})));
    await apiRequest('/api/v1/tasks/5/complete/', { method: 'POST', body: '{}' });
    expect(pendingItems().map((item) => item.path)).toEqual([
      '/api/v1/tasks/5/start/',
      '/api/v1/tasks/5/complete/',
    ]);
    await vi.waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0].path).toBe('/api/v1/tasks/5/start/');
    answer(json({}));
    await syncOutbox();
    expect(pendingItems()).toHaveLength(0);
  });

  it('sends what waits in order, once each, at the time it was done', async () => {
    offline();
    const task = await apiRequest<{ id: number }>('/api/v1/tasks/', {
      method: 'POST',
      body: '{"title":"Visit"}',
    });
    await apiRequest(`/api/v1/tasks/${task.id}/complete/`, {
      method: 'POST',
      body: JSON.stringify({ task: task.id, evidence: [] }),
    });
    const [first, second] = pendingItems();

    setNavigatorOnline(true);
    const sent = server((request) =>
      request.path === '/api/v1/tasks/' ? json({ id: 40 }, 201) : json({ id: 40 }),
    );
    await syncOutbox();

    expect(sent.map((request) => `${request.method} ${request.path}`)).toEqual([
      'POST /api/v1/tasks/',
      'POST /api/v1/tasks/40/complete/',
    ]);
    expect(sent[0].headers.get('Idempotency-Key')).toBe(first.id);
    expect(sent[1].headers.get('Idempotency-Key')).toBe(second.id);
    expect(sent[1].headers.get('X-Occurred-At')).toBe(second.occurredAt);
    expect(sent[1].headers.get('X-CSRFToken')).toBe('token-1');
    expect(JSON.parse(sent[1].body as string)).toEqual({ task: 40, evidence: [] });
    expect(pendingItems()).toHaveLength(0);
    // A screen still holding the temporary id reads the real record.
    server(() => json({ id: 40, title: 'Visit' }));
    expect(await apiRequest(`/api/v1/tasks/${task.id}/`)).toMatchObject({ id: 40 });
  });

  it('sets aside a refused change, and what depended on a record never created', async () => {
    offline();
    const task = await apiRequest<{ id: number }>('/api/v1/tasks/', {
      method: 'POST',
      body: '{"title":""}',
    });
    await apiRequest(`/api/v1/tasks/${task.id}/start/`, { method: 'POST', body: '{}' });
    await apiRequest('/api/v1/tasks/6/start/', { method: 'POST', body: '{}' });

    setNavigatorOnline(true);
    server((request) =>
      request.path === '/api/v1/tasks/'
        ? json({ title: ['This field may not be blank.'] }, 400)
        : json({ id: 6 }),
    );
    await syncOutbox();

    const { result } = renderHook(() => useSyncState());
    expect(result.current.pending).toHaveLength(0);
    expect(result.current.failed.map((item) => [item.path, item.error])).toEqual([
      ['/api/v1/tasks/', 'This field may not be blank.'],
      [`/api/v1/tasks/${task.id}/start/`, 'This field may not be blank.'],
    ]);
  });

  it('backs off on server errors and gives up after six tries', async () => {
    offline();
    await apiRequest('/api/v1/tasks/5/start/', { method: 'POST', body: '{}' });
    setNavigatorOnline(true);
    vi.useFakeTimers({ toFake: ['Date'] });
    const sent = server(() => json({ detail: 'Bad gateway' }, 502));

    for (let attempt = 1; attempt <= 5; attempt += 1) {
      await syncOutbox();
      expect(pendingItems()[0].attempts).toBe(attempt);
      await syncOutbox();
      expect(sent).toHaveLength(attempt);
      vi.setSystemTime(Date.now() + 11 * 60_000);
    }
    await syncOutbox();
    expect(pendingItems()).toHaveLength(0);
    const { result } = renderHook(() => useSyncState());
    expect(result.current.failed[0]).toMatchObject({ status: 502, error: 'Bad gateway' });
    vi.useRealTimers();
  });

  it('waits for a new session instead of refusing on 401', async () => {
    offline();
    await apiRequest('/api/v1/tasks/5/start/', { method: 'POST', body: '{}' });
    setNavigatorOnline(true);
    server(() => json({ detail: 'Authentication credentials were not provided.' }, 403));
    await syncOutbox();
    expect(pendingItems()).toHaveLength(1);
  });

  it('keeps an upload with its file and sends it as a form', async () => {
    offline();
    const form = new FormData();
    form.append('photo', new File(['abc'], 'me.png', { type: 'image/png' }));
    await apiRequest('/api/v1/profile/photo/', { method: 'POST', body: form });

    setNavigatorOnline(true);
    const sent = server(() => json({ ok: true }));
    await syncOutbox();
    const body = sent[0].body as FormData;
    expect(body).toBeInstanceOf(FormData);
    expect((body.get('photo') as File).name).toBe('me.png');
    expect(sent[0].headers.has('Content-Type')).toBe(false);
  });

  it('keeps a person’s changes across visits and deletes another person’s', async () => {
    offline();
    await apiRequest('/api/v1/tasks/5/start/', { method: 'POST', body: '{}' });
    await outboxSaved();

    await loadOutboxFor(null);
    await loadOutboxFor('7');
    expect(pendingItems()).toHaveLength(1);

    await loadOutboxFor('8');
    expect(pendingItems()).toHaveLength(0);
    await loadOutboxFor('7');
    expect(pendingItems()).toHaveLength(0);
  });
});
