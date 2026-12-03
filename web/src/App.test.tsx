import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from './App';
import { AuthProvider } from './contexts/AuthContext';
import { LanguageProvider } from './contexts/LanguageContext';
import { ThemeProvider } from './contexts/ThemeContext';

function renderApp(initialEntries: string[] = ['/']) {
  return render(
    <ThemeProvider>
      <LanguageProvider>
        <AuthProvider>
          <MemoryRouter initialEntries={initialEntries}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </LanguageProvider>
    </ThemeProvider>,
  );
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

    expect(await screen.findByText('Sign in to Lúmina W OS')).toBeInTheDocument();

    // Switch EN -> ES and back ES -> EN
    await user.click(screen.getByRole('button', { name: /switch to spanish/i }));
    expect(await screen.findByText('Inicia sesión en Lúmina W OS')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /cambiar a inglés/i }));
    expect(await screen.findByText('Sign in to Lúmina W OS')).toBeInTheDocument();

    // Toggle theme light -> dark
    await user.click(screen.getByRole('button', { name: /toggle theme/i }));
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
  });

  it('renders authenticated shell with fixed sidebar, avatar dropdown, and no Component Catalog', async () => {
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
                  role: 'admin',
                  is_staff: true,
                  is_superuser: false,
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
        return { ok: true, status: 200, text: async () => '{}' };
      }),
    );

    const user = userEvent.setup();
    renderApp(['/']);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Home' })).toBeInTheDocument();
    });

    expect(screen.queryByText(/component catalog/i)).not.toBeInTheDocument();
    expect(screen.getByText('Integrations')).toBeInTheDocument();

    // Avatar menu opens Profile + Sign out
    await user.click(screen.getByRole('button', { name: /account menu/i }));
    expect(screen.getByRole('link', { name: 'Profile' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeInTheDocument();
  });
});
