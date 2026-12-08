import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiRequest, clearCsrfToken } from '@/lib/api';

describe('apiRequest CSRF recovery', () => {
  afterEach(() => {
    clearCsrfToken();
    vi.unstubAllGlobals();
  });

  it('refreshes the CSRF token and retries once after a CSRF rejection', async () => {
    const sentTokens: string[] = [];
    let csrfRequests = 0;
    let mutationRequests = 0;
    const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
      if (String(input).endsWith('/auth/csrf/')) {
        csrfRequests += 1;
        return Response.json({ csrfToken: csrfRequests === 1 ? 'stale-token' : 'fresh-token' });
      }
      sentTokens.push(new Headers(init?.headers).get('X-CSRFToken') ?? '');
      mutationRequests += 1;
      if (mutationRequests === 1) {
        return Response.json(
          { detail: "CSRF Failed: CSRF token from the 'X-Csrftoken' header incorrect." },
          { status: 403 },
        );
      }
      return Response.json({ ok: true });
    });
    vi.stubGlobal('fetch', fetchMock);

    await expect(
      apiRequest('/api/v1/auth/logout/', { method: 'POST', body: '{}' }),
    ).resolves.toEqual({
      ok: true,
    });
    expect(fetchMock).toHaveBeenCalledTimes(4);
    expect(sentTokens).toEqual(['stale-token', 'fresh-token']);
  });

  it('does not retry a non-CSRF 403', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json({ csrfToken: 'token' }))
      .mockResolvedValueOnce(Response.json({ detail: 'Forbidden.' }, { status: 403 }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(
      apiRequest('/api/v1/auth/logout/', { method: 'POST', body: '{}' }),
    ).rejects.toMatchObject({
      status: 403,
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
