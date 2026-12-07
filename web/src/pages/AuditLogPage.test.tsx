import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '@/contexts/LanguageContext';
import { ThemeProvider } from '@/contexts/ThemeContext';
import type { ChangeRecord } from '@/types/api';
import { AuditLogPage } from '@/pages/AuditLogPage';

const entry: ChangeRecord = {
  id: 1,
  created_at: '2026-12-04T15:00:00Z',
  actor: 1,
  actor_label: 'owner@example.com',
  actor_kind: 'human',
  action: 'approve',
  object_type: 'tools',
  object_id: 3,
  object_label: 'Sentry',
  product: 2,
  product_name: 'TerraCore',
  changes: { purpose: { before: 'Errors', after: 'Tracing' } },
  approval: 7,
  note: 'ok',
};

describe('AuditLogPage', () => {
  beforeEach(() => {
    window.localStorage.clear();
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockReturnValue({ matches: false }),
    });
  });

  it('lists each change with its actor and before/after diff', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => JSON.stringify([entry]),
    });
    vi.stubGlobal('fetch', fetchMock);
    render(
      <ThemeProvider>
        <LanguageProvider>
          <AuditLogPage />
        </LanguageProvider>
      </ThemeProvider>,
    );
    expect(await screen.findByRole('heading', { name: 'Approved: tool' })).toBeInTheDocument();
    expect(screen.getByText('Errors → Tracing')).toBeInTheDocument();
    expect(screen.getByText(/owner@example.com/)).toBeInTheDocument();
    expect(screen.getByText('Note: ok')).toBeInTheDocument();
    await waitFor(() => expect(fetchMock.mock.calls[0][0]).toBe('/api/v1/audit/?limit=200'));
  });
});
