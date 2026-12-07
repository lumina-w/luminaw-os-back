import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '@/contexts/LanguageContext';
import { ThemeProvider } from '@/contexts/ThemeContext';
import { clearCsrfToken } from '@/lib/api';
import type { CatalogTechnical } from '@/types/api';
import { TechnicalProfilePanel } from '@/components/products/TechnicalProfilePanel';

const technical: CatalogTechnical = {
  commercial_status: 'beta',
  in_production: true,
  launched_on: null,
  surfaces: [
    {
      code: 'app_prod',
      environment: 'prod',
      kind: 'app',
      label: 'Production app',
      url: 'https://app.example.test',
      provider: 'vps',
      service: 'web',
      internal_port: 8000,
      health_url: null,
      repository: 'back',
    },
    {
      code: 'app_stg',
      environment: 'stg',
      kind: 'app',
      label: 'Staging app',
      url: 'https://stg.example.test',
      provider: null,
      service: null,
      internal_port: null,
      health_url: null,
      repository: null,
    },
  ],
  repositories: [
    {
      code: 'back',
      name: 'example-back',
      role: 'backend',
      url: 'https://github.com/example/example-back',
      default_branch: 'dev',
      description: null,
    },
  ],
  stack: [
    {
      code: 'django',
      layer: 'backend',
      category: 'framework',
      name: 'Django',
      version: '5.2',
      url: null,
      repository: 'back',
    },
  ],
  updated_at: '2026-12-05T10:00:00Z',
};

type Reply = { status: number; body: unknown };

function stubFetch(reply: (body: Record<string, unknown>) => Reply) {
  const calls: { url: string; method: string; body: Record<string, unknown> }[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn().mockImplementation(async (url: string, init: RequestInit = {}) => {
      if (url === '/api/v1/auth/csrf/') {
        return { ok: true, status: 200, json: async () => ({ csrfToken: 'token' }) };
      }
      const body = JSON.parse(String(init.body ?? '{}')) as Record<string, unknown>;
      calls.push({ url, method: init.method ?? 'GET', body });
      const { status, body: payload } = reply(body);
      return {
        ok: status < 400,
        status,
        text: async () => JSON.stringify(payload),
        json: async () => payload,
      };
    }),
  );
  return calls;
}

function renderPanel(canEdit = true, value: CatalogTechnical | null = technical) {
  return render(
    <ThemeProvider>
      <LanguageProvider>
        <TechnicalProfilePanel productId={7} technical={value} canEdit={canEdit} />
      </LanguageProvider>
    </ThemeProvider>,
  );
}

describe('TechnicalProfilePanel', () => {
  beforeEach(() => {
    localStorage.setItem('luminaw-language', 'en');
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn((query: string) => ({ matches: query.startsWith('(min-width') })),
    });
    clearCsrfToken();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('shows the surfaces grouped by environment', () => {
    renderPanel();

    expect(screen.getByRole('heading', { name: 'Production' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Staging' })).toBeInTheDocument();
    expect(screen.getByText('Production app')).toBeInTheDocument();
    expect(screen.getByText('web:8000')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Local' })).not.toBeInTheDocument();
  });

  it('lists repositories and stack in their own tabs', async () => {
    const user = userEvent.setup();
    renderPanel();

    await user.click(screen.getByRole('tab', { name: /Repositories/ }));
    const repositories = screen.getByRole('tabpanel', { name: /Repositories/ });
    expect(within(repositories).getByText('example-back')).toBeInTheDocument();
    expect(within(repositories).getByText('Backend')).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /Stack/ }));
    const stack = screen.getByRole('tabpanel', { name: /Stack/ });
    expect(within(stack).getByText('Django 5.2')).toBeInTheDocument();
    expect(within(stack).getByText('Framework')).toBeInTheDocument();
  });

  it('hides edit controls from everyone but the owner', () => {
    renderPanel(false);

    expect(screen.queryByRole('button', { name: /Add surface/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Edit Production app/ })).not.toBeInTheDocument();
    expect(screen.getByText(/Only the owner edits the technical profile/)).toBeInTheDocument();
  });

  it('sends the whole list when the owner adds a repository and shows the answer', async () => {
    const user = userEvent.setup();
    const calls = stubFetch((body) => ({ status: 200, body: { ...technical, ...body } }));
    renderPanel();

    await user.click(screen.getByRole('tab', { name: /Repositories/ }));
    await user.click(screen.getByRole('button', { name: /Add repository/ }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByRole('textbox', { name: /Code/ }), 'front');
    await user.type(within(dialog).getByRole('textbox', { name: /^Name/ }), 'example-front');
    await user.click(within(dialog).getByRole('combobox', { name: /Role/ }));
    await user.click(await screen.findByRole('option', { name: 'Frontend' }));
    await user.type(
      within(dialog).getByRole('textbox', { name: /URL/ }),
      'https://github.com/example/example-front',
    );
    await user.click(within(dialog).getByRole('button', { name: /Save/ }));

    await waitFor(() => expect(calls).toHaveLength(1));
    expect(calls[0].url).toBe('/api/v1/products/7/technical/');
    expect(calls[0].method).toBe('PATCH');
    expect(calls[0].body).toEqual({
      repositories: [
        technical.repositories[0],
        {
          code: 'front',
          name: 'example-front',
          role: 'frontend',
          url: 'https://github.com/example/example-front',
          default_branch: null,
          description: null,
        },
      ],
    });
    expect(await screen.findByText('example-front')).toBeInTheDocument();
    expect(screen.getByText('Saved in the product.')).toBeInTheDocument();
  });

  it('refuses a code already used in the list without calling the API', async () => {
    const user = userEvent.setup();
    const calls = stubFetch(() => ({ status: 200, body: technical }));
    renderPanel();

    await user.click(screen.getByRole('tab', { name: /Stack/ }));
    await user.click(screen.getByRole('button', { name: /Add stack entry/ }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByRole('textbox', { name: /Code/ }), 'django');
    await user.type(within(dialog).getByRole('textbox', { name: /^Name/ }), 'Django again');
    await user.click(within(dialog).getByRole('combobox', { name: /Layer/ }));
    await user.click(await screen.findByRole('option', { name: 'Backend' }));
    await user.click(within(dialog).getByRole('combobox', { name: /Category/ }));
    await user.click(await screen.findByRole('option', { name: 'Framework' }));
    await user.click(within(dialog).getByRole('button', { name: /Save/ }));

    expect(
      await within(dialog).findByText('Another entry already uses this code.'),
    ).toBeInTheDocument();
    expect(calls).toHaveLength(0);
  });

  it('explains a concurrent change when the product answers 409', async () => {
    const user = userEvent.setup();
    stubFetch(() => ({ status: 409, body: { detail: 'changed' } }));
    renderPanel();

    await user.click(screen.getByRole('button', { name: /Delete Staging app/ }));
    await user.click(await screen.findByRole('button', { name: /^Delete$/ }));

    expect(
      await screen.findByText('The profile changed meanwhile. Reload the page and try again.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Staging app')).toBeInTheDocument();
  });

  it('shows the field errors the product reported', async () => {
    const user = userEvent.setup();
    stubFetch(() => ({
      status: 400,
      body: {
        detail: 'The product rejected the change.',
        errors: { 'surfaces[0].url': ['Not allowed.'] },
      },
    }));
    renderPanel();

    await user.click(screen.getByRole('button', { name: /Edit Production app/ }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: /Save/ }));

    expect(
      await within(dialog).findByText(
        'The product rejected the change. surfaces[0].url: Not allowed.',
      ),
    ).toBeInTheDocument();
  });

  it('says so when the product has no technical profile yet', () => {
    renderPanel(true, null);

    expect(
      screen.getByText('The product has not published a technical profile yet.'),
    ).toBeInTheDocument();
  });
});
