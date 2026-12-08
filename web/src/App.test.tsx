import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '@/App';
import { AuthProvider } from '@/contexts/AuthContext';
import { LanguageProvider } from '@/contexts/LanguageContext';
import { ToastProvider } from '@/contexts/ToastContext';
import { ThemeProvider } from '@/contexts/ThemeContext';

function renderApp(initialEntries: string[] = ['/']) {
  return render(
    <ThemeProvider>
      <LanguageProvider>
        <ToastProvider>
          <AuthProvider>
            <MemoryRouter initialEntries={initialEntries}>
              <AppRoutes />
            </MemoryRouter>
          </AuthProvider>
        </ToastProvider>
      </LanguageProvider>
    </ThemeProvider>,
  );
}

function stubSignedInFetch() {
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
                username: 'valen',
                email: 'valen@luminaw.co',
                first_name: 'Valentina',
                last_name: 'Ramirez',
                full_name: 'Valentina Ramirez',
                initials: 'VR',
                role: 'owner',
                photo_url: '/api/v1/users/1/photo/?v=1',
                is_staff: true,
                is_superuser: false,
                sections: ['catalog', 'commercial', 'technical'],
                product_ids: null,
                permissions: {
                  can_view: true,
                  can_edit_crm: true,
                  can_edit_catalog: true,
                  can_view_integrations: true,
                },
              },
            }),
        };
      }
      if (url === '/api/v1/dashboard/') {
        return {
          ok: true,
          status: 200,
          text: async () =>
            JSON.stringify({
              kpis: {
                active_products: 2,
                active_services: 2,
                total_clients: 4,
                open_opportunities: 3,
                today_followups: 0,
                overdue_followups: 0,
                public_products: 2,
                public_services: 2,
              },
              active_products: [],
              active_services: [],
              today_followups: [],
              overdue_followups: [],
            }),
        };
      }
      if (url === '/api/v1/auth/csrf/') {
        return { ok: true, status: 200, json: async () => ({ csrfToken: 'test-csrf' }) };
      }
      if (url === '/api/v1/office/executive/') {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            products: { active: 1, total: 1 },
            work: { objectives_running: 0, tasks_open: 0, tasks_failed: 0, runs_active: 0 },
            alerts: { security: {}, operations: {} },
            decisions: { approvals: 0, plans: 0 },
          }),
        };
      }
      if (
        url.startsWith('/api/v1/handbook/') ||
        url.startsWith('/api/v1/hub/') ||
        url === '/api/v1/products/'
      ) {
        return { ok: true, status: 200, text: async () => '[]' };
      }
      return { ok: true, status: 200, text: async () => '{}' };
    }),
  );
}

function mockViewport(wide: boolean) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn((query: string) => ({ matches: wide && query.startsWith('(min-width') })),
  });
}

describe('Lúmina W OS frontend', () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.className = '';
    document.documentElement.removeAttribute('data-theme');
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockReturnValue({ matches: false }),
    });
  });

  it('redirects unauthenticated users to login and supports EN/ES + theme toggles', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        text: async () =>
          JSON.stringify({
            authenticated: false,
            mfa_verified: false,
            mfa_enrolled: false,
            user: null,
          }),
      }),
    );

    const user = userEvent.setup();
    renderApp(['/']);

    expect(
      await screen.findByRole('heading', { name: 'Sign in to Lúmina W OS' }),
    ).toBeInTheDocument();

    // Switch EN -> ES and back ES -> EN
    await user.click(screen.getByRole('button', { name: /español/i }));
    expect(await screen.findByText('Cargando...')).toBeInTheDocument();
    expect(
      await screen.findByRole('heading', { name: 'Inicia sesión en Lúmina W OS' }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /english/i }));
    expect(
      await screen.findByRole('heading', { name: 'Sign in to Lúmina W OS' }),
    ).toBeInTheDocument();

    // Toggle theme light -> dark
    await user.click(screen.getByRole('button', { name: /toggle theme/i }));
    expect(await screen.findByText('Loading...')).toBeInTheDocument();
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
  });

  it('sends a two-factor page without a session back to sign in', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        text: async () =>
          JSON.stringify({
            authenticated: false,
            mfa_verified: false,
            mfa_enrolled: false,
            user: null,
          }),
      }),
    );

    renderApp(['/mfa/verify']);

    expect(
      await screen.findByRole('heading', { name: 'Sign in to Lúmina W OS' }),
    ).toBeInTheDocument();
  });

  it('renders localized WUI navigation without duplicate navbar links', async () => {
    stubSignedInFetch();
    mockViewport(true);

    const user = userEvent.setup();
    renderApp(['/']);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Home' })).toBeInTheDocument();
    });

    expect(screen.queryByText(/component catalog/i)).not.toBeInTheDocument();
    const topbar = screen.getByRole('navigation', { name: 'Main navigation' });
    expect(within(topbar).queryByRole('link', { name: 'Products' })).toBeNull();
    expect(within(topbar).getByRole('link', { name: 'Handbook' })).toHaveAttribute(
      'href',
      '/handbook',
    );
    const sidebar = screen.getByRole('navigation', { name: 'Sidebar' });
    expect(within(sidebar).getByRole('link', { name: 'Integrations' })).toBeInTheDocument();
    expect(within(sidebar).getByRole('link', { name: 'Executive dashboard' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(
      screen.getAllByRole('button', { name: 'Valentina Ramirez Owner' }).length,
    ).toBeGreaterThan(0);
    expect(screen.getAllByRole('button', { name: 'Search the OS' }).length).toBe(1);
    await user.click(within(sidebar).getByRole('button', { name: 'Collapse sidebar' }));
    expect(within(sidebar).getByRole('link', { name: 'Products' })).toHaveAttribute(
      'href',
      '/products',
    );

    const [languageToggle] = screen.getAllByRole('button', { name: /español/i });
    await user.click(languageToggle);
    const localizedSidebar = screen.getByRole('navigation', { name: 'Barra lateral' });
    expect(within(localizedSidebar).getByRole('link', { name: 'Productos' })).toHaveAttribute(
      'href',
      '/products',
    );

    const [themeToggle] = screen.getAllByRole('button', { name: 'Cambiar tema' });
    await user.click(themeToggle);
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');

    expect(
      screen.getAllByRole('button', { name: 'Valentina Ramirez Propietaria' }).length,
    ).toBeGreaterThan(0);
    expect(screen.getAllByRole('button', { name: 'Buscar en el OS' }).length).toBe(1);
  });

  it('lists the app routes in the navbar menu when the sidebar is hidden', async () => {
    stubSignedInFetch();
    mockViewport(false);
    renderApp(['/']);

    const topbar = await screen.findByRole('navigation', { name: 'Main navigation' });
    expect(within(topbar).getByRole('link', { name: 'Products' })).toHaveAttribute(
      'href',
      '/products',
    );
    expect(within(topbar).getByRole('link', { name: 'Integrations' })).toBeInTheDocument();
    expect(within(topbar).getByRole('link', { name: 'Executive dashboard' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  it('opens the account menu with profile and sign out', async () => {
    stubSignedInFetch();
    mockViewport(true);
    const user = userEvent.setup();
    renderApp(['/']);

    await screen.findByRole('heading', { name: 'Home' });
    const [account] = screen.getAllByRole('button', { name: 'Valentina Ramirez Owner' });
    expect(account).toHaveClass('w-menu__identity');
    expect(account.querySelector('img')).toHaveAttribute('src', '/api/v1/users/1/photo/?v=1');
    await user.click(account);
    const [menu] = screen.getAllByRole('menu', { name: 'Valentina Ramirez Owner' });
    expect(within(menu).getByRole('menuitem', { name: 'Sign out' })).toHaveClass(
      'w-menu__item--danger',
    );
    await user.click(within(menu).getByRole('menuitem', { name: 'Profile' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Profile' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('searches the modules the person can open and goes to the result', async () => {
    stubSignedInFetch();
    mockViewport(true);
    const user = userEvent.setup();
    renderApp(['/']);

    await screen.findByRole('heading', { name: 'Home' });
    await user.click(screen.getByRole('button', { name: 'Search the OS' }));
    const field = screen.getByRole('combobox');
    await user.type(field, 'integrat');
    const [result] = screen.getAllByRole('option');
    expect(result).toHaveTextContent('Integrations');
    await user.keyboard('{Enter}');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Integrations' }),
    ).toBeInTheDocument();
  });

  it('signs out from the account menu', async () => {
    stubSignedInFetch();
    mockViewport(true);
    const user = userEvent.setup();
    renderApp(['/']);

    await screen.findByRole('heading', { name: 'Home' });
    const [account] = screen.getAllByRole('button', { name: 'Valentina Ramirez Owner' });
    await user.click(account);
    const [menu] = screen.getAllByRole('menu', { name: 'Valentina Ramirez Owner' });
    await user.click(within(menu).getByRole('menuitem', { name: 'Sign out' }));
    await waitFor(() =>
      expect(vi.mocked(fetch)).toHaveBeenCalledWith(
        '/api/v1/auth/logout/',
        expect.objectContaining({ method: 'POST' }),
      ),
    );
  });
});
