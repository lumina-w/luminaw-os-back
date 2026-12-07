import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '@/contexts/LanguageContext';
import { ThemeProvider } from '@/contexts/ThemeContext';
import type {
  ExecutiveDashboard,
  ExecutiveDecision,
  KnowledgeAnswer,
  ProductIntelligence,
} from '@/types/api';
import { DecisionsPage, ExecutiveDashboardPage } from '@/pages/ExecutivePages';
import { ProductIntelligencePage } from '@/pages/IntelligencePages';
import { KnowledgeAskPage } from '@/pages/KnowledgeBasePages';

const role = { current: 'owner' };
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ auth: { user: { id: 1, role: role.current } } }),
}));

type Call = { url: string; method: string; body: unknown };

const intel: ProductIntelligence = {
  product: 3,
  name: 'OKRoot',
  source: 'okroot',
  plans: 2,
  features: 3,
  roadmap: { planned: 1 },
  versions: { releases: {}, environments: [] },
  users: {
    date: '2026-12-04',
    registered: 200,
    active_30d: 120,
    inactive_30d: 80,
    dau: 30,
    wau: 60,
    mau: 120,
    new: 5,
    stickiness: 0.25,
    active_share: 0.6,
  },
  accounts: { total: 5, active: 4, inactive: 1, canceled_subscriptions: 1, by_plan: { pro: 3 } },
  feature_adoption: [{ key: 'finance', active_accounts_30d: 25, events_1d: 90, adoption: 0.5 }],
  retention: [{ month: '2026-12-01', accounts: 4, retained: 2, rate: 0.5 }],
  trend: [],
};

const board: ExecutiveDashboard = {
  month: '2026-12-01',
  kpis: [
    {
      id: 1,
      key: 'income',
      name: 'Income',
      unit: 'cop',
      direction: 'higher',
      product: null,
      target: '4000000',
      value: '4000000',
      status: 'on_track',
      history: [],
    },
    {
      id: 2,
      key: 'win',
      name: 'Win rate',
      unit: 'percent',
      direction: 'higher',
      product: null,
      target: '50',
      value: '33.33',
      status: 'off_track',
      history: [],
    },
  ],
  finance: {
    income_cop: '4000000',
    costs_cop: '820000',
    net_cop: '3180000',
    receivable_cop: '0',
    overdue_cop: '0',
  },
  profitability: [],
  products: [],
  alerts: { backup: { high: 2 } },
  decisions: { to_decide: 1, to_review: 0, approvals: 0, plans: 0 },
};

const decision: ExecutiveDecision = {
  id: 4,
  title: 'Raise the Pro price',
  context: 'Costs rose',
  decision: '',
  status: 'proposed',
  objective: null,
  objective_title: null,
  product: null,
  product_name: null,
  kpi: null,
  kpi_name: null,
  review_on: null,
  decided_by_name: null,
  decided_at: null,
  created_at: '2026-12-04T10:00:00Z',
};

const answer: KnowledgeAnswer = {
  id: 1,
  question: 'How do deploys work?',
  answer: 'They need the owner approval [1].',
  citations: [{ n: 1, entry: 2, title: 'Deploy', url: 'https://github.com/x', chunk: 5 }],
  answered: true,
  created_at: '2026-12-04T10:00:00Z',
};

function stubApi(routes: Record<string, unknown>, posts: Record<string, unknown> = {}) {
  const calls: Call[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn().mockImplementation(async (url: string, init: RequestInit = {}) => {
      const method = (init.method ?? 'GET').toUpperCase();
      calls.push({ url, method, body: init.body ? JSON.parse(String(init.body)) : null });
      const payload =
        url === '/api/v1/auth/csrf/'
          ? { csrfToken: 'token' }
          : method === 'GET'
            ? (routes[url] ?? [])
            : (posts[url] ?? {});
      return {
        ok: true,
        status: 200,
        json: async () => payload,
        text: async () => JSON.stringify(payload),
      };
    }),
  );
  return calls;
}

function renderWith(node: React.ReactNode) {
  render(
    <ThemeProvider>
      <LanguageProvider>{node}</LanguageProvider>
    </ThemeProvider>,
  );
}

describe('Phase 4 screens', () => {
  beforeEach(() => {
    window.localStorage.clear();
    role.current = 'owner';
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockReturnValue({ matches: false }),
    });
  });

  it('shows users, adoption and retention of the first product', async () => {
    stubApi({
      '/api/v1/product-intel/': [{ product: 3, name: 'OKRoot' }],
      '/api/v1/product-intel/3/': intel,
    });
    renderWith(<ProductIntelligencePage />);
    expect(await screen.findByText('120 (60%)')).toBeInTheDocument();
    expect(screen.getByText('25%')).toBeInTheDocument();
    expect(screen.getByText('50%')).toBeInTheDocument();
    expect(screen.getByText('2 of 4 (50%)')).toBeInTheDocument();
  });

  it('marks each KPI on or off track and lists open alerts', async () => {
    stubApi({ '/api/v1/executive/dashboard/': board });
    renderWith(<ExecutiveDashboardPage />);
    expect(await screen.findByText('On track')).toBeInTheDocument();
    expect(screen.getByText('Off track')).toBeInTheDocument();
    expect(screen.getByText('33.33%')).toBeInTheDocument();
    expect(screen.getByText('2 high')).toBeInTheDocument();
  });

  it('records what was decided', async () => {
    const calls = stubApi({ '/api/v1/executive/decisions/': [decision] });
    const user = userEvent.setup();
    renderWith(<DecisionsPage />);
    await user.click(await screen.findByRole('button', { name: 'Decide' }));
    await user.type(
      await screen.findByRole('textbox', { name: /What was decided/ }),
      'Raise it 10%',
    );
    const buttons = screen.getAllByRole('button', { name: 'Decide' });
    await user.click(buttons[buttons.length - 1]);
    await waitFor(() => {
      const call = calls.find((item) => item.url === '/api/v1/executive/decisions/4/decide/');
      expect(call?.body).toEqual({ text: 'Raise it 10%' });
    });
  });

  it('shows the agent answer with its cited sources', async () => {
    stubApi({}, { '/api/v1/knowledge/ask/': answer });
    const user = userEvent.setup();
    renderWith(<KnowledgeAskPage />);
    await user.type(screen.getByRole('textbox', { name: /Question/ }), 'How do deploys work?');
    await user.click(screen.getByRole('button', { name: 'Ask' }));
    expect(await screen.findByText('They need the owner approval [1].')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '[1] Deploy' })).toHaveAttribute(
      'href',
      'https://github.com/x',
    );
  });
});
