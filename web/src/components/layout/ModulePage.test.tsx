import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../../App';
import { AuthProvider } from '../../contexts/AuthContext';
import { LanguageProvider } from '../../contexts/LanguageContext';
import { ThemeProvider } from '../../contexts/ThemeContext';
import { activeTab, moduleByKey, moduleForPath } from '../../navigation';

const emptyDashboard = {
  kpis: {
    active_products: 0,
    active_services: 0,
    total_clients: 0,
    open_opportunities: 0,
    today_followups: 0,
    overdue_followups: 0,
    public_products: 0,
    public_services: 0,
  },
  active_products: [],
  active_services: [],
  today_followups: [],
  overdue_followups: [],
};

function mockSession(
  role: 'owner' | 'read_only',
  sections: string[] = ['catalog'],
  accountStatus = role === 'owner' ? 'owner' : 'active',
) {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockImplementation(async (url: string) => {
      if (url === '/api/v1/auth/me/') {
        return {
          ok: true,
          status: 200,
          text: async () =>
            JSON.stringify({
              authenticated: true,
              mfa_verified: true,
              mfa_enrolled: true,
              user: {
                id: 1,
                username: 'tester',
                email: 'tester@example.test',
                first_name: 'Test',
                last_name: 'User',
                full_name: 'Test User',
                initials: 'TU',
                role,
                account_status: accountStatus,
                is_staff: role === 'owner',
                sections: role === 'owner' ? ['catalog', 'commercial', 'technical'] : sections,
                product_ids: role === 'owner' ? null : [],
                is_superuser: false,
                permissions: {
                  can_view: true,
                  can_edit_crm: role === 'owner',
                  can_edit_catalog: role === 'owner',
                  can_view_integrations: role === 'owner',
                },
              },
            }),
        };
      }
      if (url === '/api/v1/dashboard/') {
        return { ok: true, status: 200, text: async () => JSON.stringify(emptyDashboard) };
      }
      return { ok: true, status: 200, text: async () => '[]' };
    }),
  );
}

function renderAt(path: string) {
  return render(
    <ThemeProvider>
      <LanguageProvider>
        <AuthProvider>
          <MemoryRouter initialEntries={[path]}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </LanguageProvider>
    </ThemeProvider>,
  );
}

describe('Phase 1 module navigation', () => {
  beforeEach(() => {
    window.localStorage.clear();
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockReturnValue({ matches: false }),
    });
  });

  it('resolves the owning module and tab of a location', () => {
    expect(moduleForPath('/')?.key).toBe('dashboard');
    expect(moduleForPath('/services/web-apps')?.key).toBe('products');
    expect(moduleForPath('/products/mikairo')?.key).toBe('products');
    expect(moduleForPath('/admin/users/invitations')?.key).toBe('users');
    expect(activeTab(moduleByKey('users').tabs ?? [], '/admin/users/invitations').value).toBe(
      'invitations',
    );
    expect(activeTab(moduleByKey('users').tabs ?? [], '/admin/users').value).toBe('users');
  });

  it('groups the sidebar by area and shows administration to admins', async () => {
    mockSession('owner');
    renderAt('/office');
    const sidebar = await screen.findByRole('navigation', { name: 'Sidebar' });
    for (const group of ['Direction', 'Technology', 'Business', 'Operations', 'Administration']) {
      expect(within(sidebar).getByText(group)).toBeInTheDocument();
    }
    expect(within(sidebar).getByRole('link', { name: 'Virtual office' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  it('hides admin modules from other roles and sends them home', async () => {
    mockSession('read_only');
    renderAt('/admin/audit');
    const sidebar = await screen.findByRole('navigation', { name: 'Sidebar' });
    expect(within(sidebar).queryByText('Administration')).not.toBeInTheDocument();
    expect(within(sidebar).queryByRole('link', { name: 'Integrations' })).not.toBeInTheDocument();
    expect(within(sidebar).queryByRole('link', { name: 'CRM' })).not.toBeInTheDocument();
    await waitFor(() =>
      expect(within(sidebar).getByRole('link', { name: 'Executive dashboard' })).toHaveAttribute(
        'aria-current',
        'page',
      ),
    );
  });

  it('shows a pending panel with its stage and switches tabs through the URL', async () => {
    mockSession('owner');
    const user = userEvent.setup();
    renderAt('/security');
    expect(await screen.findByText('Alerts: Not connected yet')).toBeInTheDocument();
    expect(screen.getByText('Stage 1.5')).toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: 'Incidents' }));
    expect(await screen.findByText('Incidents: Not connected yet')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Incidents' })).toHaveAttribute('aria-selected', 'true');
  });

  it('marks planned modules with their phase', async () => {
    mockSession('owner');
    renderAt('/marketing');
    expect(await screen.findByText('Planned module: Marketing')).toBeInTheDocument();
    expect(screen.getByText('Phase 5')).toBeInTheDocument();
  });

  it('shows planned modules in the sidebar as disabled with their phase', async () => {
    mockSession('owner');
    renderAt('/');
    const sidebar = await screen.findByRole('navigation', { name: 'Sidebar' });
    const marketing = within(sidebar).getByRole('link', { name: /Marketing/ });
    expect(marketing).toHaveAttribute('aria-disabled', 'true');
    expect(marketing).not.toHaveAttribute('href');
    expect(marketing).toHaveTextContent('Planned');
    expect(marketing).toHaveAccessibleDescription('Arrives in Phase 5');
    expect(within(sidebar).getByRole('link', { name: 'CRM' })).toHaveAttribute('href', '/crm');
  });

  it('redirects legacy paths into their module tab', async () => {
    mockSession('owner');
    renderAt('/opportunities');
    expect(await screen.findByRole('tab', { name: 'Opportunities' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    const sidebar = screen.getByRole('navigation', { name: 'Sidebar' });
    expect(within(sidebar).getByRole('link', { name: 'Sales' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  it('keeps a pending account out of the app until the owner approves it', async () => {
    mockSession('read_only', ['catalog'], 'pending');
    renderAt('/');
    expect((await screen.findAllByText('Waiting for approval')).length).toBeGreaterThan(0);
    expect(screen.queryByRole('navigation', { name: 'Sidebar' })).not.toBeInTheDocument();
  });
});
