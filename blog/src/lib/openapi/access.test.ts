import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { CurrentUser } from '@/lib/session';

const getCurrentUser = vi.fn<() => Promise<CurrentUser | null>>();
vi.mock('@/lib/session', () => ({ getCurrentUser: () => getCurrentUser() }));

const { GET: getDocument } = await import('@/app/api/openapi.json/route');
const { GET: getPage } = await import('@/app/api/docs/route');
const { GET: getAsset } = await import('@/app/api/docs/assets/[file]/route');

const user = (isAdmin: boolean): CurrentUser => ({
  id: 'u1',
  email: isAdmin ? 'admin@example.com' : 'reader@example.com',
  username: 'u1',
  name: 'U1',
  avatar: null,
  isAdmin,
});

const asset = (file: string) => getAsset(new Request(`http://localhost/api/docs/assets/${file}`), { params: Promise.resolve({ file }) });

const everyEndpoint = () => [getDocument(), getPage(), asset('swagger-ui.css'), asset('swagger-ui-bundle.js'), asset('init.js')];

describe('API reference access', () => {
  beforeEach(() => getCurrentUser.mockReset());

  it('answers 404 to anonymous requests on the document, the page and the assets', async () => {
    getCurrentUser.mockResolvedValue(null);
    for (const res of await Promise.all(everyEndpoint())) expect(res.status).toBe(404);
  });

  it('answers 404 to a signed-in account that is not the admin', async () => {
    getCurrentUser.mockResolvedValue(user(false));
    for (const res of await Promise.all(everyEndpoint())) expect(res.status).toBe(404);
  });

  it('serves the OpenAPI document to the admin', async () => {
    getCurrentUser.mockResolvedValue(user(true));
    const res = await getDocument();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.openapi).toBe('3.1.0');
    expect(body.paths['/api/posts'].get.operationId).toBe('listPosts');
  });

  it('serves the Swagger UI page with its own CSP and self-hosted assets to the admin', async () => {
    getCurrentUser.mockResolvedValue(user(true));
    const res = await getPage();
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('text/html');
    expect(res.headers.get('content-security-policy')).toContain("script-src 'self'");
    const html = await res.text();
    expect(html).toContain('/api/docs/assets/swagger-ui-bundle.js');
    expect(html).not.toMatch(/https?:\/\//);

    const bundle = await asset('swagger-ui-bundle.js');
    expect(bundle.status).toBe(200);
    expect(bundle.headers.get('content-type')).toContain('javascript');
    expect((await bundle.text()).length).toBeGreaterThan(100_000);
    expect(await (await asset('init.js')).text()).toContain("url: '/api/openapi.json'");
  });

  it('serves only allow-listed asset names, even to the admin', async () => {
    getCurrentUser.mockResolvedValue(user(true));
    for (const file of ['package.json', '../../package.json', 'index.html', 'toString', '__proto__']) {  // allow-parent-path: test input
      expect((await asset(file)).status).toBe(404);
    }
  });
});
