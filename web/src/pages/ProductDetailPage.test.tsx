import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '@/contexts/LanguageContext';
import { ThemeProvider } from '@/contexts/ThemeContext';
import { ToastProvider } from '@/contexts/ToastContext';
import type { ProductCatalog, ProductDetail, ProductProfile } from '@/types/api';
import { ProductDetailPage } from '@/pages/ProductDetailPage';

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ auth: { user: { role: 'owner', permissions: { can_edit_crm: true } } } }),
}));

function mockViewport(wide: boolean) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn((query: string) => ({ matches: wide && query.startsWith('(min-width') })),
  });
}

const profile: ProductProfile = {
  display_name: 'Example',
  summary: 'Example summary.',
  value_proposition: 'Example value proposition.',
  commercial_status: 'beta',
  in_production: false,
  launched_on: null,
  environments: [
    {
      name: 'prod',
      app_url: 'https://app.example.test',
      docs_url: null,
      api_url: 'https://api.example.test',
    },
    {
      name: 'stg',
      app_url: 'https://stg.example.test',
      docs_url: 'https://stg.example.test/api/v1/docs/',
      api_url: null,
    },
  ],
  clients: [{ name: 'Client A', url: null, segment: 'pilot' }],
  links: [{ kind: 'repository', label: 'API repository', url: 'https://git.example.test/api' }],
  generated_at: '2026-12-04T00:00:00Z',
  synced_at: '2026-12-04T00:00:00Z',
};

const l = (es: string, en: string) => ({ es, en });

const catalog: ProductCatalog = {
  product: {
    slug: 'example',
    name: 'Example API name',
    availability: 'beta',
    waitlist_url: null,
    app_url: 'https://app.example.test',
    docs_url: 'https://docs.example.test',
    support_email: 'help@example.test',
    contact_whatsapp: '573001112233',
    supported_locales: ['es', 'en'],
    tagline: l('Eslogan API', 'API tagline'),
    summary: l('Resumen API', 'API summary'),
    value_proposition: {
      headline: l('Titular', 'API headline'),
      subheadline: l('Subtitulo', 'API subheadline'),
      differentiators: [
        { code: 'offline', title: l('Sin red', 'Offline'), description: l('d', 'Works offline') },
      ],
      audiences: [],
    },
    announcement: {
      is_active: true,
      text: l('Lanzamiento', 'Launch week'),
      cta_label: null,
      cta_url: null,
    },
    updated_at: '2026-12-04T00:00:00Z',
  },
  features: [
    {
      code: 'streaks',
      category: 'habits',
      status: 'coming_soon',
      is_highlighted: true,
      sort_order: 0,
      name: l('Rachas', 'Streaks'),
      summary: l('Rachas', 'Keep your streak'),
      description: l('Rachas', 'Streaks'),
      docs_path: null,
      updated_at: '2026-12-04T00:00:00Z',
    },
  ],
  plans: [
    {
      code: 'pro',
      status: 'active',
      is_featured: true,
      sort_order: 0,
      name: l('Pro', 'Pro plan'),
      description: l('Pro', 'For daily use'),
      badge: null,
      pricing_mode: 'paid',
      prices: [{ currency: 'USD', interval: 'month', amount: '4.00', launch_amount: null }],
      limits: [
        { key: 'habits', value: null, value_type: 'integer', label: l('Habitos', 'Habits') },
      ],
      feature_codes: ['streaks'],
      cta_label: l('Empezar', 'Start'),
      updated_at: '2026-12-04T00:00:00Z',
    },
  ],
  faqs: [
    {
      code: 'offline',
      category: 'offline',
      surfaces: ['landing'],
      is_published: false,
      sort_order: 0,
      question: l('Sin red?', 'Does it work offline?'),
      answer: l('Si', 'Yes, fully.'),
      updated_at: '2026-12-04T00:00:00Z',
    },
  ],
  updated_at: '2026-12-04T00:00:00Z',
  synced_at: '2026-12-04T00:00:00Z',
};

function product(
  withProfile: ProductProfile | null,
  withCatalog: ProductCatalog | null = null,
): ProductDetail {
  return {
    id: 7,
    name: 'Example product',
    slug: 'example-product',
    product_type: 'web_application',
    description: 'Description',
    state: 'active',
    commercial_status: 'beta',
    is_public: false,
    is_featured: false,
    display_order: 0,
    public_tagline_es: '',
    public_tagline_en: '',
    public_description_es: '',
    public_description_en: '',
    public_status_label_es: '',
    public_status_label_en: '',
    public_features_heading_es: '',
    public_features_heading_en: '',
    public_features_es: '',
    public_features_en: '',
    public_chips_es: '',
    public_chips_en: '',
    public_note_es: '',
    public_note_en: '',
    public_image: '',
    public_cta_label_es: '',
    public_cta_label_en: '',
    public_url: '',
    docs_url: '',
    client_count: 0,
    external_links: [],
    clients: [],
    snapshot: {
      source: 'example',
      health: {
        state: 'healthy',
        data_as_of: null,
        lag_seconds: null,
        stale: false,
        contract_version: '1.1.0',
        capabilities: ['profile'],
      },
      accounts: null,
      activity: null,
      profile: withProfile,
      catalog: withCatalog,
      unsupported: [],
    },
  };
}

function renderDetail(body: ProductDetail) {
  const respond = (payload: unknown) => ({
    ok: true,
    status: 200,
    text: async () => JSON.stringify(payload),
  });
  vi.stubGlobal(
    'fetch',
    vi.fn().mockImplementation(async (url: string) => {
      if (url === '/api/v1/products/') return respond([body]);
      if (url.endsWith('/refresh/')) return respond({ refreshed: false });
      return respond(body);
    }),
  );
  return render(
    <ThemeProvider>
      <LanguageProvider>
        <ToastProvider>
          <MemoryRouter initialEntries={['/products/example-product']}>
            <Routes>
              <Route path="/products/:slug" element={<ProductDetailPage />} />
            </Routes>
          </MemoryRouter>
        </ToastProvider>
      </LanguageProvider>
    </ThemeProvider>,
  );
}

describe('ProductDetailPage fed by the product API', () => {
  beforeEach(() => {
    window.localStorage.clear();
    mockViewport(true);
  });

  it('shows the overview from the API, never the local record', async () => {
    renderDetail(product(profile, catalog));
    const panel = await screen.findByRole('tabpanel');
    expect(within(panel).getByText('Example API name')).toBeInTheDocument();
    expect(within(panel).getByText('API tagline')).toBeInTheDocument();
    expect(within(panel).getByText('Example value proposition.')).toBeInTheDocument();
    expect(within(panel).getByText('Launch week')).toBeInTheDocument();
    expect(within(panel).getByRole('link', { name: 'help@example.test' })).toHaveAttribute(
      'href',
      'mailto:help@example.test',
    );
    expect(within(panel).queryByText('Description')).toBeNull();
    expect(screen.queryByRole('tab', { name: /commercial profile/i })).toBeNull();
  });

  it('shows plans with prices, limits and feature names', async () => {
    const user = userEvent.setup();
    renderDetail(product(profile, catalog));
    await user.click(await screen.findByRole('tab', { name: /plans and pricing/i }));
    const panel = screen.getByRole('tabpanel');
    expect(within(panel).getByText('Pro plan')).toBeInTheDocument();
    expect(within(panel).getByText(/\$4\.00 per month/)).toBeInTheDocument();
    expect(within(panel).getByText('Unlimited')).toBeInTheDocument();
    expect(within(panel).getByText(/Included features: Streaks/)).toBeInTheDocument();
  });

  it('shows features and FAQs with their status', async () => {
    const user = userEvent.setup();
    renderDetail(product(profile, catalog));
    await user.click(await screen.findByRole('tab', { name: /^features$/i }));
    expect(within(screen.getByRole('tabpanel')).getByText('Coming soon')).toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: /faqs/i }));
    const panel = screen.getByRole('tabpanel');
    expect(within(panel).getByText('Does it work offline?')).toBeInTheDocument();
    expect(within(panel).getByText('Not published')).toBeInTheDocument();
  });

  it('takes clients, environments and links from the profile', async () => {
    const user = userEvent.setup();
    renderDetail(product(profile, catalog));
    await user.click(await screen.findByRole('tab', { name: /clients/i }));
    expect(within(screen.getByRole('tabpanel')).getByText('Client A')).toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: /links and docs/i }));
    const panel = screen.getByRole('tabpanel');
    expect(within(panel).getByRole('link', { name: 'App Production' })).toHaveAttribute(
      'href',
      'https://app.example.test',
    );
    expect(within(panel).getByRole('link', { name: 'API documentation Staging' })).toHaveAttribute(
      'href',
      'https://stg.example.test/api/v1/docs/',
    );
    expect(within(panel).getByText('Repository')).toBeInTheDocument();
    expect(within(panel).queryByRole('button', { name: /edit/i })).toBeNull();
  });

  it('shows the public copy in both languages from the catalog', async () => {
    const user = userEvent.setup();
    renderDetail(product(profile, catalog));
    await user.click(await screen.findByRole('tab', { name: /public landing/i }));
    const panel = screen.getByRole('tabpanel');
    expect(within(panel).getByText('Eslogan API')).toBeInTheDocument();
    expect(within(panel).getByText('API headline')).toBeInTheDocument();
    expect(within(panel).getByText('Works offline')).toBeInTheDocument();
  });

  it('offers the technical profile tab from the catalog replica', async () => {
    const user = userEvent.setup();
    renderDetail(
      product(profile, {
        ...catalog,
        technical: {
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
              service: null,
              internal_port: null,
              health_url: null,
              repository: null,
            },
          ],
          repositories: [],
          stack: [],
          updated_at: '2026-12-05T10:00:00Z',
        },
      }),
    );
    await user.click(await screen.findByRole('tab', { name: /technical profile/i }));
    expect(screen.getByText('Production app')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /add surface/i })).toBeInTheDocument();
  });

  it('says so when the product has not published its catalog', async () => {
    const user = userEvent.setup();
    renderDetail(product(null, null));
    await user.click(await screen.findByRole('tab', { name: /plans and pricing/i }));
    expect(
      within(screen.getByRole('tabpanel')).getByText(
        'The product has not published its catalog to Lúmina OS yet.',
      ),
    ).toBeInTheDocument();
  });
});

describe('ProductDetailPage links', () => {
  const link = {
    id: 11,
    name: 'Runbook',
    url: 'https://docs.example.test',
    description: 'Ops',
    product: 7,
    service: null,
  };
  type Call = { url: string; method: string; body?: string };

  function renderLinks() {
    const calls: Call[] = [];
    const body = { ...product(null), snapshot: null, external_links: [link] };
    const respond = (status: number, payload: unknown) => ({
      ok: status < 400,
      status,
      json: async () => payload,
      text: async () => (payload === undefined ? '' : JSON.stringify(payload)),
    });
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (url: string, init: RequestInit = {}) => {
        const method = (init.method ?? 'GET').toUpperCase();
        calls.push({ url, method, body: init.body as string | undefined });
        if (url === '/api/v1/auth/csrf/') return respond(200, { csrfToken: 'token' });
        if (url === '/api/v1/products/') return respond(200, [body]);
        if (url.endsWith('/refresh/')) return respond(200, { refreshed: false });
        if (method === 'PATCH') return respond(200, { ...link, name: 'Ops runbook' });
        if (method === 'DELETE') return respond(204, undefined);
        return respond(200, body);
      }),
    );
    render(
      <ThemeProvider>
        <LanguageProvider>
          <ToastProvider>
            <MemoryRouter initialEntries={['/products/example-product']}>
              <Routes>
                <Route path="/products/:slug" element={<ProductDetailPage />} />
              </Routes>
            </MemoryRouter>
          </ToastProvider>
        </LanguageProvider>
      </ThemeProvider>,
    );
    return calls;
  }

  beforeEach(() => {
    window.localStorage.clear();
    mockViewport(true);
  });

  it('edits a link with a PATCH and shows the saved name', async () => {
    const user = userEvent.setup();
    const calls = renderLinks();
    await user.click(await screen.findByRole('tab', { name: /links and docs/i }));
    await user.click(screen.getByRole('button', { name: 'Edit Runbook' }));
    const name = screen.getByDisplayValue('Runbook');
    await user.clear(name);
    await user.type(name, 'Ops runbook');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(calls.some((call) => call.method === 'PATCH')).toBe(true));
    const patch = calls.find((call) => call.method === 'PATCH');
    expect(patch?.url).toBe('/api/v1/links/11/');
    expect(JSON.parse(patch?.body ?? '{}')).toMatchObject({ name: 'Ops runbook' });
    expect(await screen.findByRole('button', { name: 'Edit Ops runbook' })).toBeInTheDocument();
  });

  it('deletes a link after confirmation', async () => {
    const user = userEvent.setup();
    const calls = renderLinks();
    await user.click(await screen.findByRole('tab', { name: /links and docs/i }));
    await user.click(screen.getByRole('button', { name: 'Delete Runbook' }));
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    await waitFor(() =>
      expect(
        calls.some((call) => call.method === 'DELETE' && call.url === '/api/v1/links/11/'),
      ).toBe(true),
    );
    await waitFor(() => expect(screen.queryByText('Runbook')).toBeNull());
  });

  it('picks the section from a select instead of tabs on narrow screens', async () => {
    mockViewport(false);
    const user = userEvent.setup();
    renderLinks();
    const picker = await screen.findByRole('combobox', { name: /product details/i });
    expect(screen.queryByRole('tablist')).toBeNull();
    await user.click(picker);
    await user.click(screen.getByRole('option', { name: /links and docs/i }));
    expect(await screen.findByRole('button', { name: 'Edit Runbook' })).toBeInTheDocument();
  });
});
