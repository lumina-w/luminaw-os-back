import { installFakeCaches, setNavigatorOnline } from '../test/fakeCaches';
import { apiRequest, clearCsrfToken, isQueued, syncOutbox } from './api';
import { clearOfflineData, markOnline, saveOffline, setOfflineUser } from './offline';
import {
  clearOutbox,
  describe as describeItem,
  isQueueable,
  pendingItems,
  useOutbox,
} from './outbox';
import { renderHook } from '@testing-library/react';

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('what may wait for the connection', () => {
  it.each([
    ['POST', '/api/v1/tasks/12/complete/', '{}'],
    ['PATCH', '/api/v1/tasks/12/', '{"title":"x"}'],
    ['POST', '/api/v1/tasks/', '{"title":"Call","assignee":3}'],
    ['POST', '/api/v1/project-stories/4/move/', '{"sprint":2}'],
    ['POST', '/api/v1/project-sprints/4/close/', '{}'],
    ['POST', '/api/v1/support/tickets/', '{}'],
    ['POST', '/api/v1/support/tickets/9/messages/', '{"body":"Hola"}'],
    ['POST', '/api/v1/support/onboardings/2/step/', '{"step":1,"done":true}'],
  ])('keeps %s %s', (method, path, body) => {
    expect(isQueueable(method, path, body)).toBe(true);
  });

  it.each([
    ['POST', '/api/v1/tasks/', '{"title":"Run","action":"agents.triage"}'],
    ['POST', '/api/v1/tasks/12/retry/', '{}'],
    ['POST', '/api/v1/tasks/12/dispatch/', '{}'],
    ['POST', '/api/v1/approvals/3/approve/', '{}'],
    ['POST', '/api/v1/finance/expenses/', '{}'],
    ['POST', '/api/v1/projects/2/write-stories/', '{}'],
    ['POST', '/api/v1/support/tickets/9/triage/', '{}'],
    ['POST', '/api/v1/agents/1/pause/', '{}'],
    ['PATCH', '/api/v1/profile/', '{}'],
  ])('refuses %s %s', (method, path, body) => {
    expect(isQueueable(method, path, body)).toBe(false);
  });

  it('refuses uploads', () => {
    expect(isQueueable('POST', '/api/v1/support/tickets/', new FormData())).toBe(false);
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

describe('changes made offline', () => {
  beforeEach(async () => {
    installFakeCaches();
    setNavigatorOnline(true);
    clearOutbox();
    clearCsrfToken();
    await clearOfflineData();
    markOnline();
    await setOfflineUser('7');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  async function holdOffline(path: string, init: RequestInit) {
    setNavigatorOnline(false);
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const outcome = await apiRequest(path, init).catch((error: unknown) => error);
    expect(fetchMock).not.toHaveBeenCalled();
    return outcome;
  }

  it('keeps an internal change on the device with the version it was made against', async () => {
    await saveOffline('/api/v1/tasks/12/', { id: 12, updated_at: '2026-12-06T10:00:00.123456Z' });

    const outcome = await holdOffline('/api/v1/tasks/12/', {
      method: 'PATCH',
      body: '{"title":"New"}',
    });

    expect(isQueued(outcome)).toBe(true);
    expect(pendingItems()).toEqual([
      expect.objectContaining({
        method: 'PATCH',
        path: '/api/v1/tasks/12/',
        body: '{"title":"New"}',
        baseVersion: '2026-12-06T10:00:00.123456Z',
      }),
    ]);
  });

  it('still refuses a change that needs the server now', async () => {
    const outcome = await holdOffline('/api/v1/approvals/3/approve/', {
      method: 'POST',
      body: '{}',
    });
    expect(outcome).toMatchObject({ code: 'offline' });
    expect(pendingItems()).toHaveLength(0);
  });

  it('keeps a change whose request lost the connection on the way', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((path: string) =>
        path.endsWith('/csrf/')
          ? Promise.resolve(json({ csrfToken: 't' }))
          : Promise.reject(new TypeError('Failed to fetch')),
      ),
    );
    const outcome = await apiRequest('/api/v1/tasks/5/start/', {
      method: 'POST',
      body: '{}',
    }).catch((error: unknown) => error);
    expect(isQueued(outcome)).toBe(true);
    expect(pendingItems()).toHaveLength(1);
  });

  it('sends what was kept, in order, once each, at the time it was done', async () => {
    await holdOffline('/api/v1/tasks/5/start/', { method: 'POST', body: '{}' });
    await holdOffline('/api/v1/tasks/5/complete/', { method: 'POST', body: '{"evidence":[]}' });
    const [first, second] = pendingItems();

    setNavigatorOnline(true);
    const sent: { path: string; headers: Headers; body?: BodyInit | null }[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn((path: string, init: RequestInit) => {
        if (path.endsWith('/csrf/')) return Promise.resolve(json({ csrfToken: 'token-1' }));
        sent.push({ path, headers: new Headers(init.headers), body: init.body });
        return Promise.resolve(json({ ok: true }));
      }),
    );

    await syncOutbox();

    expect(sent.map((request) => request.path)).toEqual([
      '/api/v1/tasks/5/start/',
      '/api/v1/tasks/5/complete/',
    ]);
    expect(sent[0].headers.get('Idempotency-Key')).toBe(first.id);
    expect(sent[1].headers.get('Idempotency-Key')).toBe(second.id);
    expect(sent[1].headers.get('X-Occurred-At')).toBe(second.occurredAt);
    expect(sent[1].headers.get('X-CSRFToken')).toBe('token-1');
    expect(sent[1].body).toBe('{"evidence":[]}');
    expect(pendingItems()).toHaveLength(0);
  });

  it('sets aside a change the server refuses and keeps going', async () => {
    await holdOffline('/api/v1/tasks/5/', { method: 'PATCH', body: '{"title":"Mine"}' });
    await holdOffline('/api/v1/tasks/6/start/', { method: 'POST', body: '{}' });

    setNavigatorOnline(true);
    vi.stubGlobal(
      'fetch',
      vi.fn((path: string) => {
        if (path.endsWith('/csrf/')) return Promise.resolve(json({ csrfToken: 't' }));
        if (path === '/api/v1/tasks/5/')
          return Promise.resolve(
            json({ detail: 'This record changed.', code: 'stale_version' }, 409),
          );
        return Promise.resolve(json({}));
      }),
    );

    await syncOutbox();

    const { result } = renderHook(() => useOutbox());
    expect(result.current.pending).toHaveLength(0);
    expect(result.current.failed).toEqual([
      expect.objectContaining({
        path: '/api/v1/tasks/5/',
        status: 409,
        error: 'This record changed.',
      }),
    ]);
  });

  it('keeps everything for later when the server fails or the connection drops', async () => {
    await holdOffline('/api/v1/tasks/5/start/', { method: 'POST', body: '{}' });
    await holdOffline('/api/v1/tasks/6/start/', { method: 'POST', body: '{}' });

    setNavigatorOnline(true);
    const fetchMock = vi.fn((path: string) =>
      path.endsWith('/csrf/')
        ? Promise.resolve(json({ csrfToken: 't' }))
        : Promise.resolve(json({ detail: 'Server error' }, 502)),
    );
    vi.stubGlobal('fetch', fetchMock);
    await syncOutbox();
    expect(pendingItems()).toHaveLength(2);
    // It stops at the first change instead of trying the next one out of order.
    expect(fetchMock.mock.calls.filter(([path]) => !path.endsWith('/csrf/'))).toHaveLength(1);

    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new TypeError('Failed to fetch'))),
    );
    await syncOutbox();
    expect(pendingItems()).toHaveLength(2);
  });

  it('keeps a person’s changes across an ended session and drops another person’s', async () => {
    await holdOffline('/api/v1/tasks/5/start/', { method: 'POST', body: '{}' });

    await clearOfflineData();
    await setOfflineUser('7');
    expect(pendingItems()).toHaveLength(1);

    await clearOfflineData();
    await setOfflineUser('8');
    expect(pendingItems()).toHaveLength(0);
    expect(window.localStorage.getItem('luminaw_os_outbox:7')).toBeNull();
  });
});
