import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '@/contexts/LanguageContext';
import { ThemeProvider } from '@/contexts/ThemeContext';
import { ToastProvider } from '@/contexts/ToastContext';
import type { AttentionInbox } from '@/types/api';
import { AttentionPanel } from '@/components/attention/AttentionPanel';

const inbox: AttentionInbox = {
  generated_at: '2026-12-06T20:00:00Z',
  total: 3,
  by_severity: { critical: 0, high: 2, medium: 1, low: 0 },
  by_area: { engineering: 2, security: 0, operations: 0, approvals: 1, work: 0 },
  by_product: [
    { id: 1, name: 'Mi Kairo', count: 2 },
    { id: null, name: '', count: 1 },
  ],
  items: [
    {
      key: 'pr:lumina-w/mikairo-back#62:promotion_to_main',
      area: 'engineering',
      kind: 'pull_request',
      severity: 'high',
      action: 'merge',
      title: 'chore(deploy): promote stg to main',
      url: 'https://github.com/lumina-w/mikairo-back/pull/62',
      since: '2026-12-05T10:00:00Z',
      product_id: 1,
      product_name: 'Mi Kairo',
      repository: 'lumina-w/mikairo-back',
      number: 62,
      reasons: [
        { severity: 'high', action: 'merge', code: 'promotion_to_main', params: {} },
        { severity: 'high', action: 'fix', code: 'checks_failing', params: {} },
      ],
      snoozed_until: null,
    },
    {
      key: 'pr:lumina-w/engineering-standards#100:review_required',
      area: 'engineering',
      kind: 'pull_request',
      severity: 'high',
      action: 'approve',
      title: 'feat(ci): add security testing standard',
      url: 'https://github.com/lumina-w/engineering-standards/pull/100',
      since: '2026-12-06T18:00:00Z',
      product_id: 1,
      product_name: 'Mi Kairo',
      repository: 'lumina-w/engineering-standards',
      number: 100,
      reasons: [
        {
          severity: 'high',
          action: 'review',
          code: 'review_requested',
          params: { reviewers: ['wavival', 'owners'] },
        },
      ],
      snoozed_until: null,
    },
    {
      key: 'approval:4',
      area: 'approvals',
      kind: 'approval',
      severity: 'medium',
      action: 'approve',
      title: 'Finca Norte',
      url: '',
      since: '2026-12-06T12:00:00Z',
      product_id: null,
      product_name: '',
      repository: '',
      number: 4,
      reasons: [
        {
          severity: 'medium',
          action: 'approve',
          code: 'change_request',
          params: { requested_by: 'ana', change: 'update', resource: 'clients' },
        },
      ],
      snoozed_until: null,
    },
  ],
};

describe('AttentionPanel', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    window.localStorage.clear();
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockReturnValue({ matches: false }),
    });
    fetchMock.mockReset();
    fetchMock.mockImplementation(async (url: string) => {
      const payload = url.startsWith('/api/v1/auth/csrf/')
        ? { csrfToken: 'token' }
        : url.startsWith('/api/v1/attention/snooze/')
          ? { key: 'x', snoozed_until: '2026-12-07T20:00:00Z' }
          : inbox;
      return {
        ok: true,
        status: 200,
        json: async () => payload,
        text: async () => JSON.stringify(payload),
      };
    });
    vi.stubGlobal('fetch', fetchMock);
  });

  function renderPanel(props: { product?: number; limit?: number } = {}) {
    render(
      <ThemeProvider>
        <LanguageProvider>
          <ToastProvider>
            <AttentionPanel {...props} />
          </ToastProvider>
        </LanguageProvider>
      </ThemeProvider>,
    );
  }

  it('lists what waits with its reasons, counts and the way to resolve it', async () => {
    renderPanel();
    expect(await screen.findByText('Needs your attention')).toBeInTheDocument();
    expect(screen.getByText('High 2')).toBeInTheDocument();
    expect(screen.getByText('Mi Kairo 2')).toBeInTheDocument();
    expect(screen.getByText('General 1')).toBeInTheDocument();
    expect(
      screen.getByText('Promotion to main: only you merge it · Checks failing'),
    ).toBeInTheDocument();
    expect(screen.getByText('Review requested from wavival, owners')).toBeInTheDocument();
    expect(screen.getByText('ana asks to update clients')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Merge/ })).toHaveAttribute(
      'href',
      'https://github.com/lumina-w/mikairo-back/pull/62',
    );
    const approve = screen.getAllByRole('link', { name: /Approve/ });
    expect(approve.map((link) => link.getAttribute('href'))).toEqual([
      'https://github.com/lumina-w/engineering-standards/pull/100',
      '/approvals',
    ]);
  });

  it('asks only for its product and snoozes an item for a day', async () => {
    renderPanel({ product: 1 });
    await screen.findByText('Needs your attention');
    expect(fetchMock.mock.calls[0][0]).toBe('/api/v1/attention/?product=1');
    fireEvent.click(screen.getAllByRole('button', { name: /Snooze 1 day/ })[0]);
    await waitFor(() =>
      expect(fetchMock.mock.calls.some(([url]) => url === '/api/v1/attention/snooze/')).toBe(true),
    );
    const call = fetchMock.mock.calls.find(([url]) => url === '/api/v1/attention/snooze/');
    expect(JSON.parse(call?.[1].body)).toEqual({
      key: 'pr:lumina-w/mikairo-back#62:promotion_to_main',
      hours: 24,
    });
  });

  it('shows the first items and expands to all', async () => {
    renderPanel({ limit: 1 });
    expect(await screen.findByText('Show all (3)')).toBeInTheDocument();
    expect(screen.queryByText('ana asks to update clients')).not.toBeInTheDocument();
    fireEvent.click(screen.getByText('Show all (3)'));
    expect(screen.getByText('ana asks to update clients')).toBeInTheDocument();
  });
});
